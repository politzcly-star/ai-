import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';

import { attachChatRunStreamHandlers } from '../src/ai/chat/chat-stream-handlers.js';

class FakeChild extends EventEmitter {
  stdout = new EventEmitter();
}

function createStreamHandler() {
  return {
    feed: vi.fn(),
    flush: vi.fn(),
  };
}

function createHarness(overrides: Record<string, unknown> = {}) {
  const child = new FakeChild();
  const claude = createStreamHandler();
  const copilot = createStreamHandler();
  const json = createStreamHandler();
  const qoder = createStreamHandler();
  const piSession = { hasFatalError: vi.fn(() => false) };
  const acpSession = { abort: vi.fn(), hasFatalError: vi.fn(() => false) };
  const attachPiRpcSession = vi.fn(() => piSession);
  const attachAcpSession = vi.fn(() => acpSession);
  const options = {
    UPLOAD_DIR: '/uploads',
    attachAcpSession,
    attachPiRpcSession,
    child,
    composed: 'prompt',
    createClaudeStreamHandler: vi.fn(() => claude),
    createCopilotStreamHandler: vi.fn(() => copilot),
    createJsonEventStreamHandler: vi.fn(() => json),
    createQoderStreamHandler: vi.fn(() => qoder),
    def: { id: 'agent', streamFormat: 'plain' },
    effectiveCwd: '/project',
    mcpServers: [{ name: 'fs' }],
    noteAgentActivity: vi.fn(),
    safeImages: ['/uploads/a.png'],
    safeModel: 'model',
    send: vi.fn(),
    sendAgentEvent: vi.fn(),
    ...overrides,
  };

  return {
    acpSession,
    child,
    handlers: { claude, copilot, json, qoder },
    options,
    piSession,
  };
}

describe('attachChatRunStreamHandlers', () => {
  it('attaches qoder streams through sendAgentEvent and tracks substantive output', () => {
    const harness = createHarness({
      def: { id: 'qoder', streamFormat: 'qoder-stream-json' },
    });

    const result = attachChatRunStreamHandlers(harness.options as never);
    harness.child.stdout.emit('data', 'line\n');
    harness.child.emit('close');

    expect(result).toEqual({
      acpSession: null,
      trackingSubstantiveOutput: true,
    });
    expect(harness.options.createQoderStreamHandler).toHaveBeenCalledWith(
      harness.options.sendAgentEvent,
    );
    expect(harness.handlers.qoder.feed).toHaveBeenCalledWith('line\n');
    expect(harness.handlers.qoder.flush).toHaveBeenCalledTimes(1);
  });

  it('attaches json event streams with the configured parser key', () => {
    const harness = createHarness({
      def: { id: 'opencode', eventParser: 'codex', streamFormat: 'json-event-stream' },
    });

    const result = attachChatRunStreamHandlers(harness.options as never);
    harness.child.stdout.emit('data', '{"type":"status"}\n');
    harness.child.emit('close');

    expect(result.trackingSubstantiveOutput).toBe(true);
    expect(harness.options.createJsonEventStreamHandler).toHaveBeenCalledWith(
      'codex',
      harness.options.sendAgentEvent,
    );
    expect(harness.handlers.json.feed).toHaveBeenCalledWith('{"type":"status"}\n');
    expect(harness.handlers.json.flush).toHaveBeenCalledTimes(1);
  });

  it('wraps claude stream events with activity notes and agent sends', () => {
    const harness = createHarness({
      def: { id: 'claude', streamFormat: 'claude-stream-json' },
    });

    const result = attachChatRunStreamHandlers(harness.options as never);
    const onEvent = vi.mocked(harness.options.createClaudeStreamHandler).mock.calls[0][0];
    onEvent({ type: 'text_delta', delta: 'hi' });

    expect(result.trackingSubstantiveOutput).toBe(false);
    expect(harness.options.noteAgentActivity).toHaveBeenCalledTimes(1);
    expect(harness.options.send).toHaveBeenCalledWith('agent', {
      type: 'text_delta',
      delta: 'hi',
    });
  });

  it('adapts pi-rpc send channels and forwards image context', () => {
    const harness = createHarness({
      def: { id: 'pi', streamFormat: 'pi-rpc', supportsImagePaths: true },
    });

    const result = attachChatRunStreamHandlers(harness.options as never);
    const piOptions = vi.mocked(harness.options.attachPiRpcSession).mock.calls[0][0] as {
      imagePaths: string[];
      uploadRoot: string;
      send(channel: string, payload: Record<string, unknown>): void;
    };
    piOptions.send('agent', { type: 'status', label: 'running' });
    piOptions.send('error', { message: 'bad session' });
    piOptions.send('custom', { ok: true });

    expect(result).toEqual({
      acpSession: harness.piSession,
      trackingSubstantiveOutput: true,
    });
    expect(piOptions.imagePaths).toEqual(['/uploads/a.png']);
    expect(piOptions.uploadRoot).toBe('/uploads');
    expect(harness.options.sendAgentEvent).toHaveBeenCalledWith({
      type: 'status',
      label: 'running',
    });
    expect(harness.options.sendAgentEvent).toHaveBeenCalledWith({
      type: 'error',
      message: 'bad session',
    });
    expect(harness.options.noteAgentActivity).toHaveBeenCalledTimes(1);
    expect(harness.options.send).toHaveBeenCalledWith('custom', { ok: true });
  });

  it('wraps acp session sends with activity notes', () => {
    const harness = createHarness({
      def: { id: 'hermes', streamFormat: 'acp-json-rpc' },
    });

    const result = attachChatRunStreamHandlers(harness.options as never);
    const acpOptions = vi.mocked(harness.options.attachAcpSession).mock.calls[0][0] as {
      send(event: string, data: unknown): void;
    };
    acpOptions.send('agent', { type: 'status' });

    expect(result).toEqual({
      acpSession: harness.acpSession,
      trackingSubstantiveOutput: false,
    });
    expect(harness.options.noteAgentActivity).toHaveBeenCalledTimes(1);
    expect(harness.options.send).toHaveBeenCalledWith('agent', { type: 'status' });
  });

  it('forwards plain stdout chunks unchanged while recording activity', () => {
    const harness = createHarness();

    const result = attachChatRunStreamHandlers(harness.options as never);
    harness.child.stdout.emit('data', 'raw text');

    expect(result).toEqual({
      acpSession: null,
      trackingSubstantiveOutput: false,
    });
    expect(harness.options.noteAgentActivity).toHaveBeenCalledTimes(1);
    expect(harness.options.send).toHaveBeenCalledWith('stdout', { chunk: 'raw text' });
  });
});
