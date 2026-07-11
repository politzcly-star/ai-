import { Buffer } from 'node:buffer';

import { describe, expect, it, vi } from 'vitest';

import {
  createPptArtifactStore,
  uniqueProjectFileName,
} from '../src/ai/artifacts/ppt-artifact-store.js';

describe('ppt artifact store', () => {
  it('preserves the unique project file name rule', () => {
    expect(uniqueProjectFileName('deck.pptx', new Set())).toBe('deck.pptx');
    expect(uniqueProjectFileName('deck.pptx', new Set(['deck.pptx', 'deck-2.pptx']))).toBe('deck-3.pptx');
    expect(uniqueProjectFileName('', new Set(['', 'artifact']))).toBe('artifact-2');
  });

  it('writes PPTX and preview files using existing name and body rules', async () => {
    const harness = createHarness({
      existingFiles: [
        { name: 'deck.pptx' },
        { name: 'deck-preview.html' },
      ],
    });

    const result = await harness.store.writeDeck({
      projectId: 'proj_1',
      metadata: { baseDir: 'D:\\tmp\\proj_1' },
      delivery: {
        baseFileName: 'deck',
        pptxBuffer: Buffer.from('pptx bytes'),
        previewHtml: '<!doctype html><title>Preview</title>',
      },
    });

    expect(result).toEqual({
      pptxFile: { name: 'deck-2.pptx' },
      previewFile: { name: 'deck-preview-2.html' },
    });
    expect(harness.writeProjectFile).toHaveBeenNthCalledWith(
      1,
      'D:\\projects',
      'proj_1',
      'deck-2.pptx',
      Buffer.from('pptx bytes'),
      {},
      { baseDir: 'D:\\tmp\\proj_1' },
    );
    expect(harness.writeProjectFile).toHaveBeenNthCalledWith(
      2,
      'D:\\projects',
      'proj_1',
      'deck-preview-2.html',
      Buffer.from('<!doctype html><title>Preview</title>', 'utf8'),
      {},
      { baseDir: 'D:\\tmp\\proj_1' },
    );
  });

  it('cleans up a written PPTX when preview write fails, then rethrows', async () => {
    const writeProjectFile = vi
      .fn()
      .mockResolvedValueOnce({ name: 'deck.pptx' })
      .mockRejectedValueOnce(new Error('preview write failed'));
    const harness = createHarness({ writeProjectFile });

    await expect(harness.store.writeDeck({
      projectId: 'proj_2',
      delivery: {
        baseFileName: 'deck',
        pptxBuffer: Buffer.from('pptx bytes'),
        previewHtml: '<p>Preview</p>',
      },
    })).rejects.toThrow('preview write failed');

    expect(harness.deleteProjectFile).toHaveBeenCalledWith(
      'D:\\projects',
      'proj_2',
      'deck.pptx',
      undefined,
    );
  });

  it('attempts every requested saved artifact in order when a delete fails', async () => {
    const deleteProjectFile = vi
      .fn()
      .mockRejectedValueOnce(new Error('pptx delete failed'))
      .mockResolvedValueOnce(undefined);
    const harness = createHarness({ deleteProjectFile });

    await expect(harness.store.cleanup({
      projectId: 'proj_3',
      metadata: null,
      names: ['deck.pptx', undefined, 'deck-preview.html'],
    })).resolves.toBeUndefined();

    expect(deleteProjectFile).toHaveBeenCalledTimes(2);
    expect(deleteProjectFile).toHaveBeenNthCalledWith(
      1,
      'D:\\projects',
      'proj_3',
      'deck.pptx',
      null,
    );
    expect(deleteProjectFile).toHaveBeenNthCalledWith(
      2,
      'D:\\projects',
      'proj_3',
      'deck-preview.html',
      null,
    );
  });
});

function createHarness(options: {
  existingFiles?: Array<{ name: string }>;
  writeProjectFile?: ReturnType<typeof vi.fn>;
  deleteProjectFile?: ReturnType<typeof vi.fn>;
} = {}) {
  const listFiles = vi.fn().mockResolvedValue(options.existingFiles ?? []);
  const writeProjectFile = options.writeProjectFile
    ?? vi.fn(async (_root, _projectId, name) => ({ name }));
  const deleteProjectFile = options.deleteProjectFile
    ?? vi.fn().mockResolvedValue(undefined);
  const store = createPptArtifactStore({
    projectsRoot: 'D:\\projects',
    listFiles,
    writeProjectFile,
    deleteProjectFile,
  });

  return {
    store,
    writeProjectFile,
    deleteProjectFile,
  };
}
