import { describe, expect, it, vi } from 'vitest';

import { createPptDesignRunService, PptDesignRunError } from '../src/ai/services/ppt-design-run-service.js';

function delivery() {
  return {
    baseFileName: 'deadline-deck',
    pptxBuffer: Buffer.from('pptx'),
    previewHtml: '<!doctype html>',
    message: 'done',
    checks: { slideCount: 1 },
    spec: { title: 'Deadline deck', language: 'en-US', slides: [{}] },
    responseLanguage: 'en-US',
    modelEnhanced: true,
    plannerFallback: null,
  } as never;
}

function input(signal: AbortSignal, deadlineAt?: number) {
  return {
    projectId: 'project-1',
    userId: 'user-1',
    projectName: 'Deadline test',
    metadata: null,
    prompt: 'Create a deadline test PPT.',
    visualSystemId: 'clean-geometric' as const,
    preflight: { ok: true as const, cost: 7, planner: null, model: null },
    beginPersistence: () => true,
    signal,
    ...(deadlineAt === undefined ? {} : { deadlineAt }),
  };
}

describe('PPT Design Run total deadline boundaries', () => {
  it('does not persist or charge when the deadline expires as workflow rendering returns', async () => {
    const controller = new AbortController();
    let now = 10;
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => now);
    const artifacts = { writeDeck: vi.fn(), cleanup: vi.fn(async () => undefined) };
    const revisions = { createArtifactId: vi.fn(), create: vi.fn(), delete: vi.fn() };
    const billing = { preflight: vi.fn(), consumeAfterArtifacts: vi.fn() };
    const workflowRun = vi.fn(async () => {
      now = 100;
      return delivery();
    });
    const service = createPptDesignRunService({
      db: {} as never,
      projectsRoot: '.',
      workflow: { run: workflowRun },
      artifacts: artifacts as never,
      revisions: revisions as never,
      billing: billing as never,
    });

    try {
      await expect(service.generate(input(controller.signal, 100))).rejects.toMatchObject<PptDesignRunError>({
        code: 'PROVIDER_TIMEOUT',
      });
      expect(controller.signal.aborted).toBe(false);
      expect(workflowRun).toHaveBeenCalledWith(expect.objectContaining({ fallbackOnPlannerError: true }));
      expect(artifacts.writeDeck).not.toHaveBeenCalled();
      expect(revisions.create).not.toHaveBeenCalled();
      expect(billing.consumeAfterArtifacts).not.toHaveBeenCalled();
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('records an explicit successful fallback outcome for rejected planner output', async () => {
    const controller = new AbortController();
    const fallbackDelivery = { ...delivery(), plannerFallback: { phase: 'model_output', reason: 'planner_output_rejected' } } as never;
    const workflowRun = vi.fn(async () => fallbackDelivery);
    const audit = vi.fn();
    const service = createPptDesignRunService({
      db: {} as never,
      projectsRoot: '.',
      workflow: { run: workflowRun },
      artifacts: { writeDeck: vi.fn(async () => ({ pptxFile: { name: 'deck.pptx' }, previewFile: { name: 'deck.html' } })), cleanup: vi.fn() } as never,
      revisions: { createArtifactId: vi.fn(() => 'artifact-1'), create: vi.fn(() => ({ id: 'revision-1' })), delete: vi.fn() } as never,
      billing: { preflight: vi.fn(), consumeAfterArtifacts: vi.fn(() => ({ ok: true, consumed: null })), refundConsumed: vi.fn() } as never,
    });

    await expect(service.generate({
      ...input(controller.signal),
      preflight: { ok: true, cost: 0, planner: async () => '{}', model: { provider: 'openai', model: 'gpt-5.6-terra' } },
      audit,
    })).resolves.toMatchObject({ status: 'completed' });
    expect(workflowRun).toHaveBeenCalledWith(expect.objectContaining({ fallbackOnPlannerError: true }));
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({
      eventName: 'model_call.ppt_planner',
      decision: 'completed',
      metadata: expect.objectContaining({ plannerOutcome: 'fallback', fallbackReason: 'planner_output_rejected' }),
    }));
  });

  it('audits cancellation as cancelled and never guesses a renderer message is a planner failure', async () => {
    const controller = new AbortController();
    const audit = vi.fn();
    const workflowRun = vi.fn(async () => {
      controller.abort('CANCELLED');
      throw new Error('invalid schema emitted by renderer');
    });
    const service = createPptDesignRunService({
      db: {} as never,
      projectsRoot: '.',
      workflow: { run: workflowRun },
      artifacts: { writeDeck: vi.fn(), cleanup: vi.fn(async () => undefined) } as never,
      revisions: { createArtifactId: vi.fn(), create: vi.fn(), delete: vi.fn() } as never,
      billing: { preflight: vi.fn(), consumeAfterArtifacts: vi.fn(), refundConsumed: vi.fn() } as never,
    });

    await expect(service.generate({ ...input(controller.signal), audit })).resolves.toEqual({ status: 'cancelled' });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({
      eventName: 'model_call.ppt_planner',
      decision: 'cancelled',
      metadata: expect.objectContaining({ reason: 'cancelled' }),
    }));
  });

  it('classifies post-planner renderer failures without message-regex guessing', async () => {
    const controller = new AbortController();
    const audit = vi.fn();
    const service = createPptDesignRunService({
      db: {} as never,
      projectsRoot: '.',
      workflow: { run: vi.fn(async () => { throw new Error('invalid schema emitted by renderer'); }) },
      artifacts: { writeDeck: vi.fn(), cleanup: vi.fn(async () => undefined) } as never,
      revisions: { createArtifactId: vi.fn(), create: vi.fn(), delete: vi.fn() } as never,
      billing: { preflight: vi.fn(), consumeAfterArtifacts: vi.fn(), refundConsumed: vi.fn() } as never,
    });

    await expect(service.generate({ ...input(controller.signal), audit })).rejects.toMatchObject({ code: 'RENDER_FAILED' });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({
      eventName: 'model_call.ppt_planner',
      decision: 'failed',
      metadata: expect.objectContaining({ reason: 'render_failed' }),
    }));
  });

  it('cleans written files and never creates a revision or charge when the deadline expires during persistence', async () => {
    const controller = new AbortController();
    const artifacts = {
      writeDeck: vi.fn(async () => {
        controller.abort('PROVIDER_TIMEOUT');
        return { pptxFile: { name: 'deadline-deck.pptx' }, previewFile: { name: 'deadline-deck-preview.html' } };
      }),
      cleanup: vi.fn(async () => undefined),
    };
    const revisions = { createArtifactId: vi.fn(), create: vi.fn(), delete: vi.fn() };
    const billing = { preflight: vi.fn(), consumeAfterArtifacts: vi.fn() };
    const service = createPptDesignRunService({
      db: {} as never,
      projectsRoot: '.',
      workflow: { run: vi.fn(async () => delivery()) },
      artifacts: artifacts as never,
      revisions: revisions as never,
      billing: billing as never,
    });

    await expect(service.generate(input(controller.signal))).rejects.toMatchObject<PptDesignRunError>({
      code: 'PROVIDER_TIMEOUT',
    });
    expect(artifacts.cleanup).toHaveBeenCalledWith(expect.objectContaining({
      names: ['deadline-deck.pptx', 'deadline-deck-preview.html'],
    }));
    expect(revisions.create).not.toHaveBeenCalled();
    expect(billing.consumeAfterArtifacts).not.toHaveBeenCalled();
  });

  it('refunds exactly once and cleans the revision and files when billing crosses the absolute deadline', async () => {
    const controller = new AbortController();
    let now = 10;
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => now);
    const artifacts = {
      writeDeck: vi.fn(async () => ({
        pptxFile: { name: 'deadline-deck.pptx' },
        previewFile: { name: 'deadline-deck-preview.html' },
      })),
      cleanup: vi.fn(async () => undefined),
    };
    const revisions = {
      createArtifactId: vi.fn(() => 'artifact-1'),
      create: vi.fn(() => ({ id: 'revision-1' })),
      delete: vi.fn(() => true),
    };
    const billing = {
      preflight: vi.fn(),
      consumeAfterArtifacts: vi.fn(() => {
        now = 100;
        return { ok: true as const, consumed: { ok: true as const, txId: 'ptx-deadline' } };
      }),
      refundConsumed: vi.fn(),
    };
    const service = createPptDesignRunService({
      db: {} as never,
      projectsRoot: '.',
      workflow: { run: vi.fn(async () => delivery()) },
      artifacts: artifacts as never,
      revisions: revisions as never,
      billing: billing as never,
    });

    try {
      await expect(service.generate(input(controller.signal, 100))).rejects.toMatchObject<PptDesignRunError>({
        code: 'PROVIDER_TIMEOUT',
      });
      expect(billing.refundConsumed).toHaveBeenCalledOnce();
      expect(billing.refundConsumed).toHaveBeenCalledWith(
        'user-1',
        7,
        { ok: true, txId: 'ptx-deadline' },
        expect.objectContaining({ projectId: 'project-1' }),
      );
      expect(revisions.delete).toHaveBeenCalledOnce();
      expect(artifacts.cleanup).toHaveBeenCalledOnce();
    } finally {
      nowSpy.mockRestore();
    }
  });
});
