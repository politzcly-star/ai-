import { describe, expect, it } from 'vitest';

import {
  CAPABILITY_REGISTRY,
  modelsForCapability,
  PUBLIC_CREATION_CAPABILITIES,
} from '../../src/capabilities/registry';
import { AUDIO_MODELS_BY_KIND, VIDEO_MODELS } from '../../src/media/models';

describe('public capability registry', () => {
  it('exposes the Route B-approved creation entries in product order', () => {
    expect(PUBLIC_CREATION_CAPABILITIES.map((capability) => capability.id)).toEqual([
      'web-app-prototype',
      'ppt',
      'template-snapshot',
      'gpt-image-2',
      'dashboard',
      'word',
      'video-beta',
    ]);
    expect(PUBLIC_CREATION_CAPABILITIES.map((capability) => capability.entry)).toEqual([
      'prototype',
      'deck',
      'template',
      'image',
      'dashboard',
      'word',
      'video',
    ]);
    expect(CAPABILITY_REGISTRY.find((capability) => capability.id === 'dashboard'))
      .toMatchObject({ entry: 'dashboard', projectKind: 'dashboard', public: true, state: 'beta' });
    expect(CAPABILITY_REGISTRY.find((capability) => capability.id === 'word'))
      .toMatchObject({ entry: 'word', projectKind: 'word', public: true, state: 'beta', beta: true });
  });

  it('publishes the frozen two-model video entry while retaining other legacy media hidden', () => {
    expect(CAPABILITY_REGISTRY.find((capability) => capability.id === 'video-beta'))
      .toMatchObject({ entry: 'video', public: true, state: 'beta', modelIds: ['happyhorse-1.1-t2v', 'doubao-seedance-2.0'] });
    expect(CAPABILITY_REGISTRY.find((capability) => capability.id === 'ai-narration-beta'))
      .toMatchObject({ entry: 'audio', public: false, state: 'beta' });
    expect(PUBLIC_CREATION_CAPABILITIES.map((capability) => capability.entry))
      .not.toEqual(expect.arrayContaining(['audio', 'live-artifact', 'other']));
  });

  it('filters Beta media to backend renderer and TTS model IDs only', () => {
    const video = modelsForCapability('video-beta', VIDEO_MODELS);
    const narration = modelsForCapability('ai-narration-beta', AUDIO_MODELS_BY_KIND.speech);

    expect(video.map((model) => model.id)).toEqual(['happyhorse-1.1-t2v', 'doubao-seedance-2.0']);
    expect(narration.map((model) => model.id)).toEqual([
      'gpt-4o-mini-tts',
      'minimax-tts',
      'fish-speech-2',
    ]);
    expect(narration.every((model) => model.caps?.includes('tts'))).toBe(true);
  });
});
