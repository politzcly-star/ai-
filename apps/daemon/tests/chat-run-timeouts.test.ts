import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createChatRunInactivityWatchdog,
  DEFAULT_CHAT_RUN_INACTIVITY_TIMEOUT_MS,
  DEFAULT_CHAT_RUN_SHUTDOWN_GRACE_MS,
  MAX_CHAT_RUN_INACTIVITY_TIMEOUT_MS,
  resolveChatRunInactivityTimeoutMs,
  resolveChatRunShutdownGraceMs,
} from '../src/ai/chat/chat-run-timeouts.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('chat run timeout parsing', () => {
  it('uses defaults when timeout env values are absent', () => {
    expect(resolveChatRunInactivityTimeoutMs({})).toBe(DEFAULT_CHAT_RUN_INACTIVITY_TIMEOUT_MS);
    expect(resolveChatRunShutdownGraceMs({})).toBe(DEFAULT_CHAT_RUN_SHUTDOWN_GRACE_MS);
  });

  it('uses process.env by default', () => {
    const previousInactivity = process.env.OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS;
    const previousGrace = process.env.OD_CHAT_RUN_SHUTDOWN_GRACE_MS;
    try {
      process.env.OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS = '42.9';
      process.env.OD_CHAT_RUN_SHUTDOWN_GRACE_MS = '77.8';

      expect(resolveChatRunInactivityTimeoutMs()).toBe(42);
      expect(resolveChatRunShutdownGraceMs()).toBe(77);
    } finally {
      if (previousInactivity == null) {
        delete process.env.OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS;
      } else {
        process.env.OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS = previousInactivity;
      }
      if (previousGrace == null) {
        delete process.env.OD_CHAT_RUN_SHUTDOWN_GRACE_MS;
      } else {
        process.env.OD_CHAT_RUN_SHUTDOWN_GRACE_MS = previousGrace;
      }
    }
  });

  it('uses the inactivity default for non-numeric values', () => {
    expect(resolveChatRunInactivityTimeoutMs({ OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS: 'not-a-number' })).toBe(
      DEFAULT_CHAT_RUN_INACTIVITY_TIMEOUT_MS,
    );
  });

  it('clamps negative inactivity overrides to zero', () => {
    expect(resolveChatRunInactivityTimeoutMs({ OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS: '-1' })).toBe(0);
  });

  it('floors decimal inactivity overrides', () => {
    expect(resolveChatRunInactivityTimeoutMs({ OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS: '1234.9' })).toBe(1234);
  });

  it('caps oversized inactivity overrides', () => {
    expect(resolveChatRunInactivityTimeoutMs({ OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS: '10000000000' })).toBe(
      MAX_CHAT_RUN_INACTIVITY_TIMEOUT_MS,
    );
  });

  it('clamps negative shutdown grace overrides to zero', () => {
    expect(resolveChatRunShutdownGraceMs({ OD_CHAT_RUN_SHUTDOWN_GRACE_MS: '-1' })).toBe(0);
  });

  it('floors decimal shutdown grace overrides', () => {
    expect(resolveChatRunShutdownGraceMs({ OD_CHAT_RUN_SHUTDOWN_GRACE_MS: '123.9' })).toBe(123);
  });
});

describe('chat run inactivity watchdog', () => {
  function createWatchdogHarness(options: { canceled?: boolean; terminal?: boolean } = {}) {
    const child = {
      killed: false,
      kill: vi.fn(),
    };
    const acpSession = {
      abort: vi.fn(),
    };
    const send = vi.fn();
    const finishFailed = vi.fn();
    const createSseErrorPayload = vi.fn((code, message, meta) => ({ code, message, meta }));
    const watchdog = createChatRunInactivityWatchdog({
      inactivityTimeoutMs: 100,
      inactivityKillGraceMs: 50,
      isCanceled: () => options.canceled ?? false,
      isTerminal: () => options.terminal ?? false,
      getChild: () => child,
      getAcpSession: () => acpSession,
      send,
      createSseErrorPayload,
      finishFailed,
    });

    return {
      acpSession,
      child,
      createSseErrorPayload,
      finishFailed,
      send,
      watchdog,
    };
  }

  it('resets the inactivity timer when agent activity is noted again', () => {
    vi.useFakeTimers();
    const harness = createWatchdogHarness();

    harness.watchdog.noteAgentActivity();
    vi.advanceTimersByTime(90);
    harness.watchdog.noteAgentActivity();
    vi.advanceTimersByTime(90);

    expect(harness.finishFailed).not.toHaveBeenCalled();

    vi.advanceTimersByTime(10);

    expect(harness.finishFailed).toHaveBeenCalledTimes(1);
  });

  it('fails the run, aborts the session, and schedules forced child shutdown on inactivity', () => {
    vi.useFakeTimers();
    const harness = createWatchdogHarness();

    harness.watchdog.noteAgentActivity();
    vi.advanceTimersByTime(100);

    expect(harness.createSseErrorPayload).toHaveBeenCalledWith(
      'AGENT_EXECUTION_FAILED',
      'Agent stalled without emitting any new output for 0s. The model or CLI likely hung while generating. Retry the turn or pick a different model.',
      { retryable: true },
    );
    expect(harness.send).toHaveBeenCalledWith('error', {
      code: 'AGENT_EXECUTION_FAILED',
      message:
        'Agent stalled without emitting any new output for 0s. The model or CLI likely hung while generating. Retry the turn or pick a different model.',
      meta: { retryable: true },
    });
    expect(harness.finishFailed).toHaveBeenCalledTimes(1);
    expect(harness.acpSession.abort).toHaveBeenCalledTimes(1);
    expect(harness.child.kill).toHaveBeenCalledWith('SIGTERM');

    vi.advanceTimersByTime(50);
    vi.advanceTimersByTime(50);

    expect(harness.child.kill.mock.calls).toEqual([
      ['SIGTERM'],
      ['SIGTERM'],
      ['SIGKILL'],
    ]);
  });

  it('does nothing when the run is already canceled or terminal', () => {
    vi.useFakeTimers();
    const canceled = createWatchdogHarness({ canceled: true });
    const terminal = createWatchdogHarness({ terminal: true });

    canceled.watchdog.noteAgentActivity();
    terminal.watchdog.noteAgentActivity();
    vi.advanceTimersByTime(100);

    expect(canceled.finishFailed).not.toHaveBeenCalled();
    expect(canceled.child.kill).not.toHaveBeenCalled();
    expect(terminal.finishFailed).not.toHaveBeenCalled();
    expect(terminal.child.kill).not.toHaveBeenCalled();
  });

  it('does not start a timer when inactivity timeout is disabled', () => {
    vi.useFakeTimers();
    const harness = createWatchdogHarness();
    const disabledWatchdog = createChatRunInactivityWatchdog({
      inactivityTimeoutMs: 0,
      isCanceled: () => false,
      isTerminal: () => false,
      getChild: () => harness.child,
      getAcpSession: () => harness.acpSession,
      send: harness.send,
      createSseErrorPayload: harness.createSseErrorPayload,
      finishFailed: harness.finishFailed,
    });

    disabledWatchdog.noteAgentActivity();
    vi.runOnlyPendingTimers();

    expect(harness.finishFailed).not.toHaveBeenCalled();
  });
});
