import { describe, expect, it } from 'vitest';

import { createWorkflowEventEmitter } from '../src/ai/shared/runtime/workflow-runner.js';

describe('workflow event runner', () => {
  it('emits strictly monotonic structured events with a stable run identifier', async () => {
    const events = [] as Array<{ runId: string; sequence: number; timestamp: string; stage: string; kind: string }>;
    const emitter = createWorkflowEventEmitter({
      runId: 'run-1',
      now: () => new Date('2026-07-11T00:00:00.000Z'),
      sink: (event) => events.push(event),
    });

    await emitter.emit({ stage: 'created', kind: 'started' });
    await emitter.emit({ stage: 'completed', kind: 'completed' });

    expect(events).toEqual([
      { runId: 'run-1', sequence: 1, timestamp: '2026-07-11T00:00:00.000Z', stage: 'created', kind: 'started' },
      { runId: 'run-1', sequence: 2, timestamp: '2026-07-11T00:00:00.000Z', stage: 'completed', kind: 'completed' },
    ]);
  });

  it('does not permit an event after a terminal event', async () => {
    const emitter = createWorkflowEventEmitter({ runId: 'run-1', sink: () => undefined });
    await emitter.emit({ stage: 'cancelled', kind: 'cancelled' });

    await expect(emitter.emit({ stage: 'rendered', kind: 'started' })).rejects.toThrow('terminal event');
  });
});
