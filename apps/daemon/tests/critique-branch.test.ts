import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { maybeRunCritiqueBranch } from '../src/ai/chat/critique-branch.js';

function createChild() {
  const child = new EventEmitter() as EventEmitter & {
    stdout: Readable;
    stderr: EventEmitter;
  };
  child.stdout = Readable.from([]);
  child.stderr = new EventEmitter();
  return child;
}

function createHarness(overrides: Record<string, unknown> = {}) {
  const events: Array<{ event: string; data: unknown }> = [];
  const finish = vi.fn();
  const order: string[] = [];
  const registry = {
    register: vi.fn(() => {
      order.push('register');
    }),
    unregister: vi.fn(() => {
      order.push('unregister');
    }),
  };
  const runOrchestrator = vi.fn(async (input) => {
    order.push('orchestrator');
    input.bus.emit({ event: 'critique.ship', data: { status: 'ok' } });
    return { status: 'shipped' };
  });
  const input = {
    agentId: 'codex',
    artifactRoot: path.join('tmp', 'critique-artifacts'),
    child: createChild(),
    conversationId: 'conv_1',
    createSseErrorPayload: (code: string, message: string) => ({ code, message }),
    critiqueCfg: { enabled: true },
    critiqueRunRegistry: registry,
    critiqueShouldRun: true,
    critiqueWarnedAdapters: new Set<string>(),
    db: { label: 'db' },
    def: { streamFormat: 'plain' },
    design: { runs: { finish } },
    noteAgentActivity: vi.fn(),
    path,
    projectId: 'proj_1',
    run: { id: 'run_1', cancelRequested: false },
    runOrchestrator,
    send: vi.fn((event: string, data: unknown) => {
      events.push({ event, data });
    }),
    ...overrides,
  };
  return { input, events, finish, order, registry, runOrchestrator };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('maybeRunCritiqueBranch', () => {
  it('falls through when critique is disabled for the run', async () => {
    const harness = createHarness({ critiqueShouldRun: false });

    await expect(maybeRunCritiqueBranch(harness.input)).resolves.toBe(false);

    expect(harness.runOrchestrator).not.toHaveBeenCalled();
    expect(harness.registry.register).not.toHaveBeenCalled();
  });

  it('warns once and falls through for non-plain stream adapters', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const warned = new Set<string>();
    const harness = createHarness({
      critiqueWarnedAdapters: warned,
      def: { streamFormat: 'claude-stream-json' },
    });

    await expect(maybeRunCritiqueBranch(harness.input)).resolves.toBe(false);
    await expect(maybeRunCritiqueBranch(harness.input)).resolves.toBe(false);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      '[critique] adapter format=claude-stream-json is not plain-stream; skipping orchestrator and falling through to legacy generation',
    );
    expect(harness.runOrchestrator).not.toHaveBeenCalled();
  });

  it('registers before orchestrator, forwards critique events, finishes success, and unregisters', async () => {
    const harness = createHarness();

    await expect(maybeRunCritiqueBranch(harness.input)).resolves.toBe(true);

    expect(harness.order).toEqual(['register', 'orchestrator', 'unregister']);
    expect(harness.registry.register).toHaveBeenCalledWith({
      runId: 'run_1',
      projectId: 'proj_1',
      abort: expect.any(AbortController),
      startedAt: expect.any(Number),
    });
    expect(harness.runOrchestrator).toHaveBeenCalledWith(
      expect.objectContaining({
        runId: 'run_1',
        projectId: 'proj_1',
        conversationId: 'conv_1',
        artifactId: 'run_1',
        artifactDir: path.join('tmp', 'critique-artifacts', 'proj_1', 'run_1'),
        adapter: 'codex',
        child: harness.input.child,
      }),
    );
    expect(harness.events).toEqual([
      { event: 'critique.ship', data: { status: 'ok' } },
    ]);
    expect(harness.finish).toHaveBeenCalledWith(
      harness.input.run,
      'succeeded',
      0,
      null,
    );
    expect(harness.registry.unregister).toHaveBeenCalledWith('proj_1', 'run_1');
  });

  it('maps non-shipped orchestrator statuses to failed unless the run was canceled', async () => {
    const failed = createHarness({
      runOrchestrator: vi.fn(async () => ({ status: 'timed_out' })),
    });
    await expect(maybeRunCritiqueBranch(failed.input)).resolves.toBe(true);
    expect(failed.finish).toHaveBeenCalledWith(failed.input.run, 'failed', 1, null);

    const canceled = createHarness({
      run: { id: 'run_1', cancelRequested: true },
      runOrchestrator: vi.fn(async () => ({ status: 'timed_out' })),
    });
    await expect(maybeRunCritiqueBranch(canceled.input)).resolves.toBe(true);
    expect(canceled.finish).toHaveBeenCalledWith(canceled.input.run, 'canceled', 1, null);
  });

  it('reports orchestrator exceptions and unregisters the live critique run', async () => {
    const harness = createHarness({
      runOrchestrator: vi.fn(async () => {
        throw new Error('orchestrator exploded');
      }),
    });

    await expect(maybeRunCritiqueBranch(harness.input)).resolves.toBe(true);

    expect(harness.input.send).toHaveBeenCalledWith('error', {
      code: 'AGENT_EXECUTION_FAILED',
      message: 'orchestrator exploded',
    });
    expect(harness.finish).toHaveBeenCalledWith(harness.input.run, 'failed', 1, null);
    expect(harness.registry.unregister).toHaveBeenCalledWith('proj_1', 'run_1');
  });
});
