import { describe, expect, it } from 'vitest';

import {
  CAPABILITY_REGISTRY,
  modelsForCapability,
  PUBLIC_CREATION_CAPABILITIES,
} from '../../src/capabilities/registry';
import { AUDIO_MODELS_BY_KIND, VIDEO_MODELS } from '../../src/media/models';

describe('public capability registry', () => {
  it('exposes only approved formal and Beta creation entries', () => {
    expect(PUBLIC_CREATION_CAPABILITIES.map((capability) => capability.id)).toEqual([
      'web-app-prototype',
      'ppt',
      'gpt-image-2',
      'template-snapshot',
      'video-beta',
      'ai-narration-beta',
      'word',
      'dashboard',
    ]);
    expect(CAPABILITY_REGISTRY.find((capability) => capability.id === 'dashboard'))
      .toMatchObject({ entry: 'dashboard', projectKind: 'dashboard', public: true, state: 'beta' });
    expect(CAPABILITY_REGISTRY.find((capability) => capability.id === 'word'))
      .toMatchObject({ entry: 'word', projectKind: 'word', public: true, state: 'available' });
  });

  it('filters Beta media to backend renderer and TTS model IDs only', () => {
    const video = modelsForCapability('video-beta', VIDEO_MODELS);
    const narration = modelsForCapability('ai-narration-beta', AUDIO_MODELS_BY_KIND.speech);

    expect(video).not.toHaveLength(0);
    expect(video.every((model) => model.id === 'grok-imagine-video' || model.provider === 'volcengine' || model.id === 'hyperframes-html')).toBe(true);
    expect(narration.map((model) => model.id)).toEqual([
      'gpt-4o-mini-tts',
      'minimax-tts',
      'fish-speech-2',
    ]);
    expect(narration.every((model) => model.caps?.includes('tts'))).toBe(true);
  });
});
