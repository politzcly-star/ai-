import { describe, expect, it, vi } from 'vitest';

import { createAgentStreamEventForwarder } from '../src/ai/chat/agent-stream-events.js';

function createForwarder() {
  const send = vi.fn();
  const noteAgentActivity = vi.fn();
  const clearInactivityWatchdog = vi.fn();
  const createSseErrorPayload = vi.fn((code, message, init) => ({
    code,
    message,
    ...init,
  }));
  const forwarder = createAgentStreamEventForwarder({
    clearInactivityWatchdog,
    createSseErrorPayload,
    noteAgentActivity,
    send,
  });
  return {
    clearInactivityWatchdog,
    createSseErrorPayload,
    forwarder,
    noteAgentActivity,
    send,
  };
}

describe('createAgentStreamEventForwarder', () => {
  it('forwards normal agent events and records activity', () => {
    const harness = createForwarder();

    harness.forwarder.sendAgentEvent({ type: 'status', label: 'running' });

    expect(harness.noteAgentActivity).toHaveBeenCalledTimes(1);
    expect(harness.send).toHaveBeenCalledWith('agent', {
      type: 'status',
      label: 'running',
    });
    expect(harness.forwarder.hasAgentProducedOutput()).toBe(false);
  });

  it('marks substantive agent events as produced output', () => {
    const harness = createForwarder();

    harness.forwarder.sendAgentEvent({ type: 'text_delta', text: 'hello' });

    expect(harness.forwarder.hasAgentProducedOutput()).toBe(true);
    expect(harness.forwarder.getAgentStreamError()).toBeNull();
  });

  it('does not count usage events as produced output', () => {
    const harness = createForwarder();

    harness.forwarder.sendAgentEvent({ type: 'usage', inputTokens: 1 });

    expect(harness.forwarder.hasAgentProducedOutput()).toBe(false);
  });

  it('turns the first error event into a non-retryable SSE error with raw details', () => {
    const harness = createForwarder();

    harness.forwarder.sendAgentEvent({
      type: 'error',
      message: 'stream exploded',
      raw: { provider: 'x' },
    });
    harness.forwarder.sendAgentEvent({
      type: 'error',
      message: 'second error',
    });

    expect(harness.clearInactivityWatchdog).toHaveBeenCalledTimes(1);
    expect(harness.createSseErrorPayload).toHaveBeenCalledWith(
      'AGENT_EXECUTION_FAILED',
      'stream exploded',
      {
        details: { raw: { provider: 'x' } },
        retryable: false,
      },
    );
    expect(harness.send).toHaveBeenCalledTimes(1);
    expect(harness.send).toHaveBeenCalledWith('error', {
      code: 'AGENT_EXECUTION_FAILED',
      message: 'stream exploded',
      details: { raw: { provider: 'x' } },
      retryable: false,
    });
    expect(harness.forwarder.getAgentStreamError()).toBe('stream exploded');
  });

  it('uses the legacy fallback error message when an error frame has no message', () => {
    const harness = createForwarder();

    harness.forwarder.sendAgentEvent({ type: 'error' });

    expect(harness.forwarder.getAgentStreamError()).toBe('Agent stream error');
    expect(harness.createSseErrorPayload).toHaveBeenCalledWith(
      'AGENT_EXECUTION_FAILED',
      'Agent stream error',
      {
        details: undefined,
        retryable: false,
      },
    );
  });
});
