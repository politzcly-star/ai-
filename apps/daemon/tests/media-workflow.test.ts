import { describe, expect, it, vi } from 'vitest';

import { createMediaWorkflowRunner } from '../src/ai/workflows/media-workflow.js';
import type { WorkflowEvent } from '../src/ai/workflows/workflow-runner.js';

describe('media workflow runner', () => {
  it('delegates to media generation and emits lifecycle events', async () => {
    const media = {
      name: 'workflow-image.png',
      size: 128,
      mtime: 1_700_000_000_000,
      kind: 'image',
      mime: 'image/png',
      model: 'gpt-image-2',
      surface: 'image',
      providerNote: 'openai/gpt-image-2',
      providerId: 'openai',
      providerError: null,
      usedStubFallback: false,
      intentionalStub: false,
      warnings: [],
    };
    const generate = vi.fn(async () => media);
    const events: WorkflowEvent[] = [];
    const runner = createMediaWorkflowRunner({ generate });

    const result = await runner.run(
      {
        projectRoot: '/repo',
        projectsRoot: '/repo/.od/projects',
        projectId: 'proj_1',
        surface: 'image',
        model: 'gpt-image-2',
        prompt: 'Create a workflow test image',
      },
      {
        now: () => new Date('2026-01-01T00:00:00.000Z'),
        eventSink: (event) => {
          events.push(event);
        },
      },
    );

    expect(result).toBe(media);
    expect(generate).toHaveBeenCalledWith({
      projectRoot: '/repo',
      projectsRoot: '/repo/.od/projects',
      projectId: 'proj_1',
      surface: 'image',
      model: 'gpt-image-2',
      prompt: 'Create a workflow test image',
    });
    expect(events).toEqual([
      {
        name: 'media.workflow.started',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'info',
        data: {
          surface: 'image',
          model: 'gpt-image-2',
          providerId: 'openai',
        },
      },
      {
        name: 'media.workflow.completed',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'info',
        data: {
          surface: 'image',
          model: 'gpt-image-2',
          providerId: 'openai',
          kind: 'image',
        },
      },
    ]);
  });

  it('can delegate through an injected media provider', async () => {
    const media = {
      name: 'workflow-provider-image.png',
      size: 128,
      mtime: 1_700_000_000_000,
      kind: 'image',
      mime: 'image/png',
      model: 'gpt-image-2',
      surface: 'image',
      providerNote: 'openai/gpt-image-2',
      providerId: 'openai',
      providerError: null,
      usedStubFallback: false,
      intentionalStub: false,
      warnings: [],
    };
    const provider = {
      generate: vi.fn(async () => media),
    };
    const runner = createMediaWorkflowRunner({ provider });

    const result = await runner.run({
      projectRoot: '/repo',
      projectsRoot: '/repo/.od/projects',
      projectId: 'proj_1',
      surface: 'image',
      model: 'gpt-image-2',
      prompt: 'Create a workflow provider image',
    });

    expect(result).toBe(media);
    expect(provider.generate).toHaveBeenCalledWith({
      projectRoot: '/repo',
      projectsRoot: '/repo/.od/projects',
      projectId: 'proj_1',
      surface: 'image',
      model: 'gpt-image-2',
      prompt: 'Create a workflow provider image',
    });
  });

  it('emits a failed event and preserves the original error', async () => {
    const failure = Object.assign(new Error('provider unavailable'), {
      status: 503,
      code: 'PROVIDER_UNAVAILABLE',
    });
    const generate = vi.fn(async () => {
      throw failure;
    });
    const events: WorkflowEvent[] = [];
    const runner = createMediaWorkflowRunner({ generate });

    await expect(runner.run(
      {
        projectRoot: '/repo',
        projectsRoot: '/repo/.od/projects',
        projectId: 'proj_1',
        surface: 'video',
        model: 'doubao-seedance-2-0-260128',
      },
      {
        now: () => new Date('2026-01-01T00:00:00.000Z'),
        eventSink: (event) => {
          events.push(event);
        },
      },
    )).rejects.toBe(failure);

    expect(events.map((event) => event.name)).toEqual([
      'media.workflow.started',
      'media.workflow.failed',
    ]);
    expect(events[1]).toMatchObject({
      at: '2026-01-01T00:00:00.000Z',
      severity: 'error',
      data: {
        surface: 'video',
        model: 'doubao-seedance-2-0-260128',
        providerId: 'volcengine',
        message: 'provider unavailable',
        status: 503,
        code: 'PROVIDER_UNAVAILABLE',
      },
    });
  });
});
