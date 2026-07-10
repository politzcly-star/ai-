import { describe, expect, it, vi } from 'vitest';

import {
  createGenerateMediaProvider,
  type MediaGenerationInput,
  type MediaGenerationResult,
} from '../src/ai/providers/media-provider.js';

describe('media generation provider', () => {
  it('delegates generation to the injected implementation', async () => {
    const media = mediaResult();
    const generate = vi.fn(async () => media);
    const provider = createGenerateMediaProvider(generate);
    const input = mediaInput();

    const result = await provider.generate(input);

    expect(result).toBe(media);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate).toHaveBeenCalledWith(input);
  });

  it('creates a default provider backed by the media dispatcher', async () => {
    const provider = createGenerateMediaProvider();

    expect(provider.generate).toEqual(expect.any(Function));
    await expect(provider.generate({
      ...mediaInput(),
      projectRoot: '',
    })).rejects.toThrow('projectRoot required');
  });
});

function mediaInput(): MediaGenerationInput {
  return {
    projectRoot: '/repo',
    projectsRoot: '/repo/.od/projects',
    projectId: 'proj_1',
    surface: 'image',
    model: 'gpt-image-2',
    prompt: 'Create a provider test image',
  };
}

function mediaResult(): MediaGenerationResult {
  return {
    name: 'provider-image.png',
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
}
