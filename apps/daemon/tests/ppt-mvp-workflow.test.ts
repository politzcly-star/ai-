import { describe, expect, it, vi } from 'vitest';

import { PptGenerateWorkflow, type WorkflowCancellationSignal } from '../src/ai/agents/ppt/application/ppt-generate-workflow.js';
import type { PptGenerateBrief, PptRenderedDeck } from '../src/ai/agents/ppt/domain/ppt-generate.js';
import { isTerminalWorkflowEvent, type WorkflowEvent } from '../src/ai/shared/events/workflow-event.js';

const brief: PptGenerateBrief = {
  subject: '季度经营复盘',
  purpose: '汇报',
  audience: '管理层',
  slideCount: 8,
  language: 'zh-CN',
};

const deck: PptRenderedDeck = {
  bytes: new Uint8Array([1, 2, 3]),
  contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  slideCount: 8,
};

function createPorts(signal: WorkflowCancellationSignal, events: WorkflowEvent[]) {
  return {
    planner: { plan: vi.fn(async () => ({ title: brief.subject, slides: [{ id: 'slide-1', title: '封面' }] })) },
    renderer: { render: vi.fn(async () => deck) },
    artifactSink: { persist: vi.fn(async () => ({ artifactId: 'artifact-1', revisionId: 'revision-1' })) },
    eventSink: (event: WorkflowEvent) => events.push(event),
    cancellation: signal,
    now: () => new Date('2026-07-11T00:00:00.000Z'),
  };
}

describe('PptGenerateWorkflow', () => {
  it('completes with fake ports and strictly monotonic events', async () => {
    const events: WorkflowEvent[] = [];
    const ports = createPorts({ cancelled: false }, events);
    const result = await new PptGenerateWorkflow(ports).run({ runId: 'run-success', brief });

    expect(result).toMatchObject({ status: 'completed', artifact: { artifactId: 'artifact-1' } });
    expect(ports.planner.plan).toHaveBeenCalledTimes(1);
    expect(ports.renderer.render).toHaveBeenCalledTimes(1);
    expect(ports.artifactSink.persist).toHaveBeenCalledTimes(1);
    expect(events.map(({ sequence, stage, kind }) => ({ sequence, stage, kind }))).toEqual([
      { sequence: 1, stage: 'created', kind: 'started' },
      { sequence: 2, stage: 'outline_planned', kind: 'started' },
      { sequence: 3, stage: 'outline_planned', kind: 'completed' },
      { sequence: 4, stage: 'rendered', kind: 'started' },
      { sequence: 5, stage: 'rendered', kind: 'completed' },
      { sequence: 6, stage: 'persisted', kind: 'started' },
      { sequence: 7, stage: 'persisted', kind: 'completed' },
      { sequence: 8, stage: 'completed', kind: 'completed' },
    ]);
    const terminalEvents = events.filter(isTerminalWorkflowEvent);
    expect(terminalEvents).toHaveLength(1);
    expect(terminalEvents[0]).toMatchObject({ sequence: 8, stage: 'completed', kind: 'completed' });
  });

  it.each(['planner', 'renderer'] as const)('emits one failed terminal event without an artifact when the %s fails', async (port) => {
    const events: WorkflowEvent[] = [];
    const ports = createPorts({ cancelled: false }, events);
    if (port === 'planner') ports.planner.plan.mockRejectedValueOnce(new Error('planner failed'));
    if (port === 'renderer') ports.renderer.render.mockRejectedValueOnce(new Error('renderer failed'));

    const result = await new PptGenerateWorkflow(ports).run({ runId: `run-${port}-failure`, brief });

    expect(result).toMatchObject({ status: 'failed', error: { code: 'PPT_GENERATE_FAILED' } });
    expect(result).not.toHaveProperty('artifact');
    expect(events.filter((event) => event.kind === 'failed')).toHaveLength(1);
    expect(events[events.length - 1]).toMatchObject({ stage: 'failed', kind: 'failed' });
    expect(ports.artifactSink.persist).not.toHaveBeenCalled();
  });

  it('cancels after planning without invoking later ports', async () => {
    const events: WorkflowEvent[] = [];
    const signal = { cancelled: false };
    const ports = createPorts(signal, events);
    ports.planner.plan.mockImplementationOnce(async () => {
      signal.cancelled = true;
      return { title: brief.subject, slides: [] };
    });

    const result = await new PptGenerateWorkflow(ports).run({ runId: 'run-cancelled', brief });

    expect(result).toEqual({ status: 'cancelled' });
    expect(ports.renderer.render).not.toHaveBeenCalled();
    expect(ports.artifactSink.persist).not.toHaveBeenCalled();
    expect(events.filter((event) => event.kind === 'cancelled')).toHaveLength(1);
    expect(events[events.length - 1]).toMatchObject({ stage: 'cancelled', kind: 'cancelled' });
  });
});
