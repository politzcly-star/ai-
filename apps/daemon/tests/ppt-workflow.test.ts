import { describe, expect, it, vi } from 'vitest';

import { PptGenerateWorkflow, type WorkflowCancellationSignal } from '../src/ai/agents/ppt/application/ppt-generate-workflow.js';
import type { PptGenerateBrief, PptRenderedDeck } from '../src/ai/agents/ppt/domain/ppt-generate.js';
import { createPptWorkflowRunner } from '../src/ai/workflows/ppt-workflow.js';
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

const brief: PptGenerateBrief = {
  subject: 'Quarterly review',
  purpose: 'Report',
  audience: 'Leadership',
  slideCount: 4,
  language: 'en-US',
};

const deck: PptRenderedDeck = {
  bytes: new Uint8Array([1, 2, 3]),
  contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  slideCount: 4,
};

function createMvpPorts(signal: WorkflowCancellationSignal, eventSink = vi.fn(async () => undefined)) {
  return {
    planner: { plan: vi.fn(async () => ({ title: brief.subject, slides: [{ id: 'slide-1', title: 'Cover' }] })) },
    renderer: { render: vi.fn(async () => deck) },
    artifactSink: { persist: vi.fn(async () => ({ artifactId: 'artifact-1', revisionId: 'revision-1' })) },
    eventSink,
    cancellation: signal,
  };
}

describe('ppt workflow runner', () => {
  it('delegates to the PPT delivery facade and emits lifecycle events', async () => {
    const delivery = mockDelivery();
    const createDelivery = vi.fn(async () => delivery);
    const events: Array<{ name: string; severity: string; data: unknown }> = [];
    const runner = createPptWorkflowRunner({ createDelivery });

    const result = await runner.run(
      { prompt: 'Create a deck', projectName: 'Taolong AI', planner: null },
      { eventSink: (event) => { events.push(event); } },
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
        severity: 'info',
        data: { promptLength: 13, hasPlanner: false },
      },
      {
        name: 'ppt.workflow.completed',
        severity: 'info',
        data: { slideCount: 4, language: 'en-US', modelEnhanced: false },
      },
    ]);
  });

  it('emits a failed event and preserves the original error', async () => {
    const failure = new Error('planner exploded');
    const createDelivery = vi.fn(async () => { throw failure; });
    const events: Array<{ name: string; severity: string; data: unknown }> = [];
    const runner = createPptWorkflowRunner({ createDelivery });

    await expect(runner.run(
      { prompt: 'Create a deck' },
      { eventSink: (event) => { events.push(event); } },
    )).rejects.toBe(failure);

    expect(events).toEqual([
      {
        name: 'ppt.workflow.started',
        severity: 'info',
        data: { promptLength: 13, hasPlanner: false },
      },
      {
        name: 'ppt.workflow.failed',
        severity: 'error',
        data: { message: 'planner exploded' },
      },
    ]);
  });

  it('reports artifact persistence failure without returning an artifact', async () => {
    const ports = createMvpPorts({ cancelled: false });
    ports.artifactSink.persist.mockRejectedValueOnce(new Error('artifact failed'));

    const result = await new PptGenerateWorkflow(ports).run({ runId: 'artifact-failure', brief });

    expect(result).toMatchObject({ status: 'failed', error: { code: 'PPT_GENERATE_FAILED', message: 'artifact failed' } });
    expect(result).not.toHaveProperty('artifact');
  });

  it('cancels before the first work step without invoking a port', async () => {
    const ports = createMvpPorts({ cancelled: true });

    await expect(new PptGenerateWorkflow(ports).run({ runId: 'cancel-before-start', brief }))
      .resolves.toEqual({ status: 'cancelled' });
    expect(ports.planner.plan).not.toHaveBeenCalled();
    expect(ports.renderer.render).not.toHaveBeenCalled();
    expect(ports.artifactSink.persist).not.toHaveBeenCalled();
  });

  it('propagates an event sink failure before invoking workflow ports', async () => {
    const sinkFailure = new Error('event sink unavailable');
    const ports = createMvpPorts({ cancelled: false }, vi.fn(async () => { throw sinkFailure; }));

    await expect(new PptGenerateWorkflow(ports).run({ runId: 'event-sink-failure', brief }))
      .rejects.toBe(sinkFailure);
    expect(ports.planner.plan).not.toHaveBeenCalled();
    expect(ports.renderer.render).not.toHaveBeenCalled();
    expect(ports.artifactSink.persist).not.toHaveBeenCalled();
  });
});
