import { describe, expect, it, vi } from 'vitest';

import { createPptWorkflowRunner } from '../src/ai/workflows/ppt-workflow.js';
import type { WorkflowEvent } from '../src/ai/workflows/workflow-runner.js';
import type { PptAgentDelivery } from '../src/ppt-agent.js';

function mockDelivery(): PptAgentDelivery {
  return {
    baseFileName: 'workflow-deck',
    pptxBuffer: Buffer.from('pptx'),
    previewHtml: '<!doctype html><title>preview</title>',
    message: 'done',
    checks: { slideCount: 4 },
    spec: { language: 'en-US' },
    responseLanguage: 'en-US',
    modelEnhanced: false,
  } as PptAgentDelivery;
}

describe('ppt workflow runner', () => {
  it('delegates to the PPT delivery facade and emits lifecycle events', async () => {
    const delivery = mockDelivery();
    const createDelivery = vi.fn(async () => delivery);
    const events: WorkflowEvent[] = [];
    const runner = createPptWorkflowRunner({ createDelivery });

    const result = await runner.run(
      { prompt: 'Create a deck', projectName: 'Taolong AI', planner: null },
      {
        now: () => new Date('2026-01-01T00:00:00.000Z'),
        eventSink: (event) => {
          events.push(event);
        },
      },
    );

    expect(result).toBe(delivery);
    expect(createDelivery).toHaveBeenCalledWith({
      prompt: 'Create a deck',
      projectName: 'Taolong AI',
      planner: null,
    });
    expect(events).toEqual([
      {
        name: 'ppt.workflow.started',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'info',
        data: { promptLength: 13, hasPlanner: false },
      },
      {
        name: 'ppt.workflow.completed',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'info',
        data: { slideCount: 4, language: 'en-US', modelEnhanced: false },
      },
    ]);
  });

  it('emits a failed event and preserves the original error', async () => {
    const failure = new Error('planner exploded');
    const createDelivery = vi.fn(async () => {
      throw failure;
    });
    const events: WorkflowEvent[] = [];
    const runner = createPptWorkflowRunner({ createDelivery });

    await expect(runner.run(
      { prompt: 'Create a deck' },
      {
        now: () => new Date('2026-01-01T00:00:00.000Z'),
        eventSink: (event) => {
          events.push(event);
        },
      },
    )).rejects.toBe(failure);

    expect(events.map((event) => event.name)).toEqual([
      'ppt.workflow.started',
      'ppt.workflow.failed',
    ]);
    expect(events[1]).toMatchObject({
      at: '2026-01-01T00:00:00.000Z',
      severity: 'error',
      data: { message: 'planner exploded' },
    });
  });
});
