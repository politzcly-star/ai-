import type { AudioKind, MediaAspect } from './api/projects.js';

export type { AudioKind, MediaAspect } from './api/projects.js';

export type MediaSurface = 'image' | 'video' | 'audio';

export type MediaProviderId =
  | 'openai'
  | 'volcengine'
  | 'grok'
  | 'hyperframes'
  | 'nanobanana'
  | 'bfl'
  | 'fal'
  | 'replicate'
  | 'google'
  | 'midjourney'
  | 'kling'
  | 'minimax'
  | 'suno'
  | 'udio'
  | 'elevenlabs'
  | 'fishaudio'
  | 'tavily'
  | 'stub';

export interface MediaProvider {
  id: MediaProviderId;
  label: string;
  hint: string;
  integrated: boolean;
  defaultBaseUrl?: string;
  credentialsRequired?: boolean;
  settingsVisible?: boolean;
  docsUrl?: string;
  supportsCustomModel?: boolean;
}

export interface MediaModel {
  id: string;
  label: string;
  hint: string;
  provider: MediaProviderId;
  caps: readonly string[];
  default?: boolean;
}

export const MEDIA_PROVIDERS: readonly MediaProvider[] = [
  { id: 'openai', label: 'OpenAI', hint: 'gpt-image-2 / dall-e-3', integrated: true, defaultBaseUrl: 'https://api.openai.com/v1' },
  { id: 'volcengine', label: 'Volcengine Ark (Doubao)', hint: 'Seedance 2.0 / Seedream', integrated: true, defaultBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3' },
  { id: 'grok', label: 'xAI Grok Imagine', hint: 'grok-imagine — image + video with native audio', integrated: true, defaultBaseUrl: 'https://api.x.ai/v1' },
  { id: 'hyperframes', label: 'HyperFrames', hint: 'Local HTML -> MP4 renderer', integrated: true, credentialsRequired: false, settingsVisible: false },
  { id: 'nanobanana', label: 'Nano Banana', hint: 'Google official by default; custom gateway configurable', integrated: true, defaultBaseUrl: 'https://generativelanguage.googleapis.com', supportsCustomModel: true },
  { id: 'bfl', label: 'Black Forest Labs', hint: 'FLUX 1.1 Pro / FLUX Pro / Dev', integrated: false, defaultBaseUrl: 'https://api.bfl.ai' },
  { id: 'fal', label: 'Fal.ai', hint: 'Sora / Seedance / Veo / FLUX', integrated: false, defaultBaseUrl: 'https://fal.run' },
  { id: 'replicate', label: 'Replicate', hint: 'FLUX / SDXL / Ideogram', integrated: false, defaultBaseUrl: 'https://api.replicate.com/v1' },
  { id: 'google', label: 'Google AI / Vertex', hint: 'Imagen 4 / Veo 3 / Lyria', integrated: false },
  { id: 'kling', label: 'Kuaishou Kling', hint: 'Kling 1.6 / 2.0 video', integrated: false },
  { id: 'midjourney', label: 'Midjourney (proxy)', hint: 'midjourney-v7', integrated: false },
  { id: 'minimax', label: 'MiniMax', hint: 'TTS / video-01', integrated: true, defaultBaseUrl: 'https://api.minimaxi.chat/v1' },
  { id: 'suno', label: 'Suno', hint: 'Music generation', integrated: false },
  { id: 'udio', label: 'Udio', hint: 'Music generation', integrated: false },
  { id: 'elevenlabs', label: 'ElevenLabs', hint: 'Voice / SFX', integrated: false },
  { id: 'fishaudio', label: 'FishAudio', hint: 'Speech / voice clone', integrated: true, defaultBaseUrl: 'https://api.fish.audio' },
  { id: 'tavily', label: 'Tavily Search', hint: 'Agent-callable web research', integrated: true, defaultBaseUrl: 'https://api.tavily.com' },
  { id: 'stub', label: 'Stub (placeholder)', hint: 'Deterministic local placeholder bytes', integrated: true },
];

export const WEB_MEDIA_PROVIDER_DOCS_URLS = {
  openai: 'https://platform.openai.com/api-keys',
  volcengine: 'https://console.volcengine.com/ark',
  grok: 'https://docs.x.ai/developers/model-capabilities/video/generation',
  hyperframes: 'https://hyperframes.heygen.com',
  nanobanana: 'https://ai.google.dev/gemini-api/docs/api-key',
  bfl: 'https://docs.bfl.ai/quick_start/create_account',
  fal: 'https://fal.ai/dashboard/keys',
  replicate: 'https://replicate.com/account/api-tokens',
  google: 'https://ai.google.dev/gemini-api/docs/api-key',
  kling: 'https://klingai.com/dev-center',
  minimax: 'https://platform.minimaxi.com',
  elevenlabs: 'https://elevenlabs.io/app/settings/api-keys',
  fishaudio: 'https://fish.audio',
  tavily: 'https://app.tavily.com/home',
} as const satisfies Partial<Record<MediaProviderId, string>>;

const WEB_MEDIA_PROVIDER_DOCS_URL_BY_ID: Partial<Record<MediaProviderId, string>> =
  WEB_MEDIA_PROVIDER_DOCS_URLS;

export const WEB_MEDIA_PROVIDERS = MEDIA_PROVIDERS.map((provider) => {
  const docsUrl = WEB_MEDIA_PROVIDER_DOCS_URL_BY_ID[provider.id];
  const {
    supportsCustomModel,
    ...baseProvider
  } = provider;
  return {
    ...baseProvider,
    ...(docsUrl ? { docsUrl } : {}),
    ...(supportsCustomModel ? { supportsCustomModel } : {}),
  };
}) satisfies MediaProvider[];

export const IMAGE_MODELS = [
  { id: 'gpt-image-2', label: 'gpt-image-2', hint: 'OpenAI · 4K, native multimodal', provider: 'openai', caps: ['t2i', 'i2i', 'inpaint'], default: true },
  { id: 'gpt-image-1.5', label: 'gpt-image-1.5', hint: 'OpenAI · 4× faster than gpt-image-1', provider: 'openai', caps: ['t2i', 'i2i', 'inpaint'] },
  { id: 'gpt-image-1', label: 'gpt-image-1', hint: 'OpenAI · ChatGPT native', provider: 'openai', caps: ['t2i', 'i2i', 'inpaint'] },
  { id: 'gpt-image-1-mini', label: 'gpt-image-1-mini', hint: 'OpenAI · low-cost variant', provider: 'openai', caps: ['t2i', 'i2i'] },
  { id: 'dall-e-3', label: 'dall-e-3', hint: 'OpenAI · classic', provider: 'openai', caps: ['t2i'] },
  { id: 'dall-e-2', label: 'dall-e-2', hint: 'OpenAI · legacy', provider: 'openai', caps: ['t2i'] },

  { id: 'doubao-seedream-3-0-t2i-250415', label: 'seedream-3.0', hint: 'ByteDance · Doubao image', provider: 'volcengine', caps: ['t2i'] },
  { id: 'doubao-seededit-3-0-i2i-250628', label: 'seededit-3.0', hint: 'ByteDance · image edit', provider: 'volcengine', caps: ['i2i'] },

  { id: 'grok-imagine-image', label: 'grok-imagine-image', hint: 'xAI · 2K text-to-image', provider: 'grok', caps: ['t2i'] },

  { id: 'gemini-3.1-flash-image-preview', label: 'nano-banana-2', hint: 'Nano Banana · text-to-image', provider: 'nanobanana', caps: ['t2i'] },

  { id: 'flux-1.1-pro', label: 'flux-1.1-pro', hint: 'BFL · flagship', provider: 'bfl', caps: ['t2i', 'i2i'] },
  { id: 'flux-pro', label: 'flux-pro', hint: 'BFL', provider: 'bfl', caps: ['t2i'] },
  { id: 'flux-dev', label: 'flux-dev', hint: 'BFL · open weights', provider: 'bfl', caps: ['t2i'] },
  { id: 'flux-schnell', label: 'flux-schnell', hint: 'BFL · fast', provider: 'bfl', caps: ['t2i'] },
  { id: 'flux-kontext-pro', label: 'flux-kontext-pro', hint: 'BFL · in-context edits', provider: 'bfl', caps: ['t2i', 'i2i'] },

  { id: 'imagen-4', label: 'imagen-4', hint: 'Google · latest', provider: 'google', caps: ['t2i'] },
  { id: 'imagen-3', label: 'imagen-3', hint: 'Google', provider: 'google', caps: ['t2i'] },
  { id: 'gemini-3-pro-image-preview', label: 'gemini-3-pro-image', hint: 'Google · Nano Banana Pro', provider: 'google', caps: ['t2i', 'i2i'] },

  { id: 'ideogram-v2', label: 'ideogram-v2', hint: 'Replicate · typography', provider: 'replicate', caps: ['t2i'] },
  { id: 'sdxl', label: 'stable-diffusion-xl', hint: 'Replicate · SDXL', provider: 'replicate', caps: ['t2i'] },
  { id: 'sd-3.5', label: 'stable-diffusion-3.5', hint: 'Fal · SD 3.5', provider: 'fal', caps: ['t2i'] },

  { id: 'midjourney-v7', label: 'midjourney-v7', hint: 'Midjourney · via proxy', provider: 'midjourney', caps: ['t2i'] },
] as const satisfies readonly MediaModel[];

export const VIDEO_MODELS = [
  { id: 'doubao-seedance-2-0-260128', label: 'seedance-2.0', hint: '字节跳动 · 文生视频 + 图生视频 + 音频', provider: 'volcengine', caps: ['t2v', 'i2v', 'audio'], default: true },
  { id: 'doubao-seedance-2-0-fast-260128', label: 'seedance-2.0-fast', hint: '字节跳动 · 更快、更便宜', provider: 'volcengine', caps: ['t2v', 'i2v', 'audio'] },
  { id: 'doubao-seedance-1-0-pro-250528', label: 'seedance-1.0-pro', hint: '字节跳动 · 1.0', provider: 'volcengine', caps: ['t2v', 'i2v'] },
  { id: 'doubao-seedance-1-0-lite-i2v-250428', label: 'seedance-1.0-lite-i2v', hint: '字节跳动 · 图生视频', provider: 'volcengine', caps: ['i2v'] },
  { id: 'doubao-seedance-1-0-lite-t2v-250428', label: 'seedance-1.0-lite-t2v', hint: '字节跳动 · 文生视频', provider: 'volcengine', caps: ['t2v'] },

  { id: 'grok-imagine-video', label: 'grok-imagine-video', hint: 'xAI · 720p 文生视频 + 图生视频 + 内置音频', provider: 'grok', caps: ['t2v', 'i2v', 'audio'] },

  { id: 'kling-2.0', label: 'kling-2.0', hint: '快手 · 最新版', provider: 'kling', caps: ['t2v', 'i2v'] },
  { id: 'kling-1.6', label: 'kling-1.6', hint: '快手', provider: 'kling', caps: ['t2v', 'i2v'] },
  { id: 'kling-1.5', label: 'kling-1.5', hint: '快手', provider: 'kling', caps: ['t2v', 'i2v'] },

  { id: 'veo-3', label: 'veo-3', hint: 'Google · 带音效', provider: 'google', caps: ['t2v', 'audio'] },
  { id: 'veo-2', label: 'veo-2', hint: 'Google', provider: 'google', caps: ['t2v'] },

  { id: 'sora-2', label: 'sora-2', hint: 'OpenAI · 通过 Fal', provider: 'fal', caps: ['t2v'] },
  { id: 'sora-2-pro', label: 'sora-2-pro', hint: 'OpenAI · 通过 Fal', provider: 'fal', caps: ['t2v'] },

  { id: 'minimax-video-01', label: 'video-01', hint: 'MiniMax · 海螺', provider: 'minimax', caps: ['t2v', 'i2v'] },
  { id: 'hyperframes-html', label: 'hyperframes-html', hint: 'HyperFrames · 本地 HTML 渲染器', provider: 'hyperframes', caps: ['t2v'] },
] as const satisfies readonly MediaModel[];

export const AUDIO_MODELS_BY_KIND = {
  music: [
    { id: 'suno-v5', label: 'suno-v5', hint: 'Suno · default', provider: 'suno', caps: ['music'], default: true },
    { id: 'suno-v4-5', label: 'suno-v4.5', hint: 'Suno', provider: 'suno', caps: ['music'] },
    { id: 'udio-v2', label: 'udio-v2', hint: 'Udio', provider: 'udio', caps: ['music'] },
    { id: 'lyria-2', label: 'lyria-2', hint: 'Google', provider: 'google', caps: ['music'] },
  ],
  speech: [
    { id: 'gpt-4o-mini-tts', label: 'gpt-4o-mini-tts', hint: 'OpenAI · 表情语音合成', provider: 'openai', caps: ['tts'] },
    { id: 'minimax-tts', label: 'minimax-tts', hint: 'MiniMax · 默认', provider: 'minimax', caps: ['tts'], default: true },
    { id: 'fish-speech-2', label: 'fish-speech-2', hint: 'FishAudio', provider: 'fishaudio', caps: ['tts', 'voice-clone'] },
    { id: 'elevenlabs-v3', label: 'elevenlabs-v3', hint: 'ElevenLabs', provider: 'elevenlabs', caps: ['tts', 'voice-clone'] },
    { id: 'doubao-tts', label: 'doubao-tts', hint: '火山引擎 · 语音合成', provider: 'volcengine', caps: ['tts'] },
  ],
  sfx: [
    { id: 'elevenlabs-sfx', label: 'elevenlabs-sfx', hint: 'ElevenLabs 音效', provider: 'elevenlabs', caps: ['sfx'], default: true },
    { id: 'audiocraft', label: 'audiocraft', hint: 'Meta · 开源', provider: 'replicate', caps: ['sfx', 'music'] },
  ],
} as const satisfies Readonly<Record<AudioKind, readonly MediaModel[]>>;

export const WEB_AUDIO_MODELS_BY_KIND = {
  music: AUDIO_MODELS_BY_KIND.music.map((model) =>
    model.id === 'suno-v5' ? { ...model, hint: 'Suno · 默认' } : { ...model },
  ),
  speech: AUDIO_MODELS_BY_KIND.speech.map((model) => ({ ...model })),
  sfx: AUDIO_MODELS_BY_KIND.sfx.map((model) => ({ ...model })),
} satisfies Record<AudioKind, MediaModel[]>;

export const MEDIA_ASPECTS = ['1:1', '16:9', '9:16', '4:3', '3:4'] as const satisfies readonly MediaAspect[];
export const VIDEO_LENGTHS_SEC = [3, 5, 8, 10, 15, 30] as const;
export const AUDIO_DURATIONS_SEC = [5, 10, 15, 30, 60, 120] as const;

const ALL_MODELS = [
  ...IMAGE_MODELS,
  ...VIDEO_MODELS,
  ...AUDIO_MODELS_BY_KIND.music,
  ...AUDIO_MODELS_BY_KIND.speech,
  ...AUDIO_MODELS_BY_KIND.sfx,
] as const;

export function findMediaModel(id: string): MediaModel | null {
  return ALL_MODELS.find((model) => model.id === id) ?? null;
}

export function findProvider(id: string): MediaProvider | null {
  return MEDIA_PROVIDERS.find((provider) => provider.id === id) ?? null;
}

export function modelsForSurface(
  surface: MediaSurface,
  audioKind?: AudioKind,
): readonly MediaModel[] {
  if (surface === 'image') return IMAGE_MODELS;
  if (surface === 'video') return VIDEO_MODELS;
  if (surface === 'audio') {
    const kind = audioKind ?? 'music';
    return AUDIO_MODELS_BY_KIND[kind] ?? AUDIO_MODELS_BY_KIND.music;
  }
  return [];
}

export function modelIdsBySurface(): {
  image: string[];
  video: string[];
  audio: { music: string[]; speech: string[]; sfx: string[] };
} {
  return {
    image: IMAGE_MODELS.map((model) => model.id),
    video: VIDEO_MODELS.map((model) => model.id),
    audio: {
      music: AUDIO_MODELS_BY_KIND.music.map((model) => model.id),
      speech: AUDIO_MODELS_BY_KIND.speech.map((model) => model.id),
      sfx: AUDIO_MODELS_BY_KIND.sfx.map((model) => model.id),
    },
  };
}
