import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { attachChatChildLifecycleHandlers } from '../src/ai/chat/chat-child-lifecycle.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('attachChatChildLifecycleHandlers', () => {
  it('fails the run and emits the generic execution error on child process error', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const harness = createHarness();

    attachChatChildLifecycleHandlers(harness.options);
    harness.child.emit('error', new Error('spawn exploded'));

    expect(harness.clearInactivityWatchdog).toHaveBeenCalledTimes(1);
    expect(harness.revokeToolToken).toHaveBeenCalledWith('child_exit');
    expect(harness.unregisterChatAgentEventSink).toHaveBeenCalledTimes(1);
    expect(harness.send).toHaveBeenCalledWith('error', {
      code: 'AGENT_EXECUTION_FAILED',
      message: 'agent failed',
      retryable: true,
    });
    expect(harness.finish).toHaveBeenCalledWith(harness.run, 'failed', 1, null);
  });

  it('marks close as failed when the ACP session has a fatal error', () => {
    const harness = createHarness({
      acpSession: { hasFatalError: vi.fn(() => true) },
    });

    attachChatChildLifecycleHandlers(harness.options);
    harness.child.emit('close', 0, null);

    expect(harness.finish).toHaveBeenCalledWith(harness.run, 'failed', 0, null);
    expect(harness.send).not.toHaveBeenCalled();
  });

  it('marks close as failed when the stream parser recorded an error', () => {
    const harness = createHarness({
      agentStreamEvents: {
        getAgentStreamError: vi.fn(() => 'stream failed'),
        hasAgentProducedOutput: vi.fn(() => false),
      },
    });

    attachChatChildLifecycleHandlers(harness.options);
    harness.child.emit('close', 0, null);

    expect(harness.finish).toHaveBeenCalledWith(harness.run, 'failed', 0, null);
    expect(harness.send).not.toHaveBeenCalled();
  });

  it('fails clean exits that produced no substantive tracked output', () => {
    const harness = createHarness({
      trackingSubstantiveOutput: true,
      agentStreamEvents: {
        getAgentStreamError: vi.fn(() => null),
        hasAgentProducedOutput: vi.fn(() => false),
      },
    });

    attachChatChildLifecycleHandlers(harness.options);
    harness.child.emit('close', 0, null);

    expect(harness.send).toHaveBeenCalledWith('error', {
      code: 'AGENT_EXECUTION_FAILED',
      message: 'AI \u52a9\u624b\u6ca1\u6709\u8fd4\u56de\u53ef\u5c55\u793a\u7684\u5185\u5bb9\uff0c\u672c\u6b21\u8c03\u7528\u5df2\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u6216\u5207\u6362\u5176\u4ed6\u6a21\u578b\u3002',
      retryable: true,
    });
    expect(harness.finish).toHaveBeenCalledWith(harness.run, 'failed', 0, null);
  });

  it('does not apply the empty-output guard to canceled runs', () => {
    const harness = createHarness({
      run: { cancelRequested: true },
      trackingSubstantiveOutput: true,
      agentStreamEvents: {
        getAgentStreamError: vi.fn(() => null),
        hasAgentProducedOutput: vi.fn(() => false),
      },
    });

    attachChatChildLifecycleHandlers(harness.options);
    harness.child.emit('close', 0, null);

    expect(harness.finish).toHaveBeenCalledWith(harness.run, 'canceled', 0, null);
    expect(harness.send).not.toHaveBeenCalled();
  });

  it('maps ordinary close status and emits generic errors for non-zero exits', () => {
    const succeeded = createHarness();
    attachChatChildLifecycleHandlers(succeeded.options);
    succeeded.child.emit('close', 0, null);
    expect(succeeded.finish).toHaveBeenCalledWith(succeeded.run, 'succeeded', 0, null);
    expect(succeeded.send).not.toHaveBeenCalled();

    const failed = createHarness();
    attachChatChildLifecycleHandlers(failed.options);
    failed.child.emit('close', 7, 'SIGTERM');
    expect(failed.send).toHaveBeenCalledWith('error', {
      code: 'AGENT_EXECUTION_FAILED',
      message: 'agent failed',
      retryable: true,
    });
    expect(failed.finish).toHaveBeenCalledWith(failed.run, 'failed', 7, 'SIGTERM');
  });
});

function createHarness(overrides: {
  acpSession?: { hasFatalError?: () => boolean } | null;
  agentStreamEvents?: {
    getAgentStreamError(): string | null;
    hasAgentProducedOutput(): boolean;
  };
  run?: { cancelRequested?: boolean };
  trackingSubstantiveOutput?: boolean;
} = {}) {
  const child = new EventEmitter();
  const clearInactivityWatchdog = vi.fn();
  const finish = vi.fn();
  const revokeToolToken = vi.fn();
  const run = overrides.run ?? {};
  const send = vi.fn();
  const unregisterChatAgentEventSink = vi.fn();
  const createSseErrorPayload = (
    code: string,
    message: string,
    init?: Record<string, unknown>,
  ) => ({ code, message, ...init });
  const options = {
    DAEMON_AGENT_EXECUTION_FAILED_MESSAGE: 'agent failed',
    acpSession: overrides.acpSession ?? null,
    agentStreamEvents: overrides.agentStreamEvents ?? {
      getAgentStreamError: vi.fn(() => null),
      hasAgentProducedOutput: vi.fn(() => true),
    },
    child,
    clearInactivityWatchdog,
    createSseErrorPayload,
    finish,
    revokeToolToken,
    run,
    runId: 'run_1',
    send,
    trackingSubstantiveOutput: overrides.trackingSubstantiveOutput ?? false,
    unregisterChatAgentEventSink,
  };

  return {
    child,
    clearInactivityWatchdog,
    finish,
    revokeToolToken,
    run,
    send,
    unregisterChatAgentEventSink,
    options,
  };
}
