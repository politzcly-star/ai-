import { describe, expect, it, vi } from 'vitest';

import { createDocumentPreviewWorkflowRunner } from '../src/ai/workflows/document-workflow.js';
import type { WorkflowEvent } from '../src/ai/workflows/workflow-runner.js';

describe('document preview workflow runner', () => {
  it('delegates to document preview and emits lifecycle events', async () => {
    const preview = {
      kind: 'document',
      title: 'sample.docx',
      sections: [{ title: 'Document', lines: ['Hello preview'] }],
    };
    const file = { name: 'sample.docx', buffer: Buffer.from('docx bytes') };
    const buildPreview = vi.fn(async () => preview);
    const events: WorkflowEvent[] = [];
    const runner = createDocumentPreviewWorkflowRunner({ buildPreview });

    const result = await runner.run(
      { file },
      {
        now: () => new Date('2026-01-01T00:00:00.000Z'),
        eventSink: (event) => {
          events.push(event);
        },
      },
    );

    expect(result).toBe(preview);
    expect(buildPreview).toHaveBeenCalledWith(file);
    expect(events).toEqual([
      {
        name: 'document.preview.started',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'info',
        data: {
          fileName: 'sample.docx',
          bufferBytes: file.buffer.length,
        },
      },
      {
        name: 'document.preview.completed',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'info',
        data: {
          fileName: 'sample.docx',
          bufferBytes: file.buffer.length,
          kind: 'document',
        },
      },
    ]);
  });

  it('emits a failed event and preserves the original error', async () => {
    const failure = Object.assign(new Error('unsupported preview type'), {
      statusCode: 415,
    });
    const file = { name: 'notes.txt', buffer: Buffer.from('plain text content') };
    const buildPreview = vi.fn(async () => {
      throw failure;
    });
    const events: WorkflowEvent[] = [];
    const runner = createDocumentPreviewWorkflowRunner({ buildPreview });

    await expect(runner.run(
      { file },
      {
        now: () => new Date('2026-01-01T00:00:00.000Z'),
        eventSink: (event) => {
          events.push(event);
        },
      },
    )).rejects.toBe(failure);

    expect(events).toEqual([
      {
        name: 'document.preview.started',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'info',
        data: {
          fileName: 'notes.txt',
          bufferBytes: file.buffer.length,
        },
      },
      {
        name: 'document.preview.failed',
        at: '2026-01-01T00:00:00.000Z',
        severity: 'error',
        data: {
          fileName: 'notes.txt',
          bufferBytes: file.buffer.length,
          message: 'unsupported preview type',
          statusCode: 415,
        },
      },
    ]);
  });

  it('does not emit file buffers or file contents in metadata', async () => {
    const secretContent = 'sensitive document body';
    const file = { name: 'private.docx', buffer: Buffer.from(secretContent) };
    const buildPreview = vi.fn(async () => ({
      kind: 'document',
      title: 'private.docx',
      sections: [{ title: 'Document', lines: [secretContent] }],
    }));
    const events: WorkflowEvent[] = [];
    const runner = createDocumentPreviewWorkflowRunner({ buildPreview });

    await runner.run(
      { file },
      {
        eventSink: (event) => {
          events.push(event);
        },
      },
    );

    for (const event of events) {
      expect(event.data).not.toHaveProperty('buffer');
      expect(event.data).not.toHaveProperty('content');
      expect(JSON.stringify(event.data)).not.toContain(secretContent);
    }
  });
});
