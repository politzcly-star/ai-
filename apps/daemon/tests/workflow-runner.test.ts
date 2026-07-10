import { describe, expect, it, vi } from 'vitest';

import {
  createLifecycleWorkflowRunner,
  type WorkflowEvent,
} from '../src/ai/workflows/workflow-runner.js';

describe('lifecycle workflow runner', () => {
  it('emits started and completed events with mapped metadata and context time', async () => {
    const resultValue = { id: 'result-1' };
    const execute = vi.fn(async () => resultValue);
    const events: WorkflowEvent[] = [];
    const runner = createLifecycleWorkflowRunner({
      execute,
      events: {
        started: (input: { prompt: string }) => ({
          name: 'unit.workflow.started',
          severity: 'info',
          data: { promptLength: input.prompt.length },
        }),
        completed: (input, result) => ({
          name: 'unit.workflow.completed',
          severity: 'debug',
          data: { prompt: input.prompt, resultId: result.id },
        }),
        failed: (_input, error) => ({
          name: 'unit.workflow.failed',
          severity: 'error',
          data: { message: error instanceof Error ? error.message : String(error) },
        }),
      },
    });
    const context = {
      now: () => new Date('2026-01-01T00:00:00.000Z'),
      eventSink: (event: WorkflowEvent) => {
        events.push(event);
      },
    };

    const result = await runner.run({ prompt: 'build' }, context);

    expect(result).toBe(resultValue);
    expect(execute).toHaveBeenCalledWith({ prompt: 'build' }, context);
    expect(events).toEqual([
      {
        name: 'unit.workflow.started',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'info',
        data: { promptLength: 5 },
      },
      {
        name: 'unit.workflow.completed',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'debug',
        data: { prompt: 'build', resultId: 'result-1' },
      },
    ]);
  });

  it('emits failed metadata and preserves the original execution error', async () => {
    const failure = new Error('executor failed');
    const execute = vi.fn(async () => {
      throw failure;
    });
    const events: WorkflowEvent[] = [];
    const runner = createLifecycleWorkflowRunner({
      execute,
      events: {
        started: () => ({ name: 'unit.workflow.started' }),
        completed: () => ({ name: 'unit.workflow.completed' }),
        failed: (_input, error) => ({
          name: 'unit.workflow.failed',
          severity: 'error',
          data: {
            sameError: error === failure,
            message: error instanceof Error ? error.message : String(error),
          },
        }),
      },
    });

    await expect(runner.run(
      { prompt: 'build' },
      {
        now: () => new Date('2026-01-01T00:00:00.000Z'),
        eventSink: (event) => {
          events.push(event);
        },
      },
    )).rejects.toBe(failure);

    expect(events).toEqual([
      {
        name: 'unit.workflow.started',
        at: '2026-01-01T00:00:00.000Z',
      },
      {
        name: 'unit.workflow.failed',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'error',
        data: { sameError: true, message: 'executor failed' },
      },
    ]);
  });

  it('propagates event sink failures with existing lifecycle catch semantics', async () => {
    const sinkFailure = new Error('event sink failed');
    const eventNames: string[] = [];
    const runner = createLifecycleWorkflowRunner({
      execute: async () => ({ ok: true }),
      events: {
        started: () => ({ name: 'unit.workflow.started' }),
        completed: () => ({ name: 'unit.workflow.completed' }),
        failed: (_input, error) => ({
          name: 'unit.workflow.failed',
          severity: 'error',
          data: { message: error instanceof Error ? error.message : String(error) },
        }),
      },
    });

    await expect(runner.run(
      undefined,
      {
        eventSink: (event) => {
          eventNames.push(event.name);
          if (event.name === 'unit.workflow.completed') {
            throw sinkFailure;
          }
        },
      },
    )).rejects.toBe(sinkFailure);

    expect(eventNames).toEqual([
      'unit.workflow.started',
      'unit.workflow.completed',
      'unit.workflow.failed',
    ]);
  });
});
