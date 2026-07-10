import {
  AUDIO_DURATIONS_SEC as SHARED_AUDIO_DURATIONS_SEC,
  AUDIO_MODELS_BY_KIND as SHARED_AUDIO_MODELS_BY_KIND,
  IMAGE_MODELS as SHARED_IMAGE_MODELS,
  MEDIA_ASPECTS as SHARED_MEDIA_ASPECTS,
  MEDIA_PROVIDERS as SHARED_MEDIA_PROVIDERS,
  VIDEO_LENGTHS_SEC as SHARED_VIDEO_LENGTHS_SEC,
  VIDEO_MODELS as SHARED_VIDEO_MODELS,
  type MediaModel as SharedMediaModel,
  type MediaProvider as SharedMediaProvider,
  type MediaSurface,
  type AudioKind,
} from '@taolong/contracts/media-models';

export type { AudioKind, MediaSurface };

export type MediaProvider = Omit<SharedMediaProvider, 'id' | 'docsUrl'> & {
  id: string;
};

export type MediaModel = Omit<SharedMediaModel, 'provider' | 'caps'> & {
  provider: string;
  caps: string[];
};

function cloneModel(model: SharedMediaModel): MediaModel {
  return {
    ...model,
    caps: [...model.caps],
  };
}

function cloneProvider(provider: SharedMediaProvider): MediaProvider {
  const {
    docsUrl: _docsUrl,
    ...apiProvider
  } = provider;
  return apiProvider;
}

export const MEDIA_PROVIDERS: MediaProvider[] = SHARED_MEDIA_PROVIDERS.map(cloneProvider);
export const IMAGE_MODELS: MediaModel[] = SHARED_IMAGE_MODELS.map(cloneModel);
export const VIDEO_MODELS: MediaModel[] = SHARED_VIDEO_MODELS.map(cloneModel);
export const AUDIO_MODELS_BY_KIND: Record<AudioKind, MediaModel[]> = {
  music: SHARED_AUDIO_MODELS_BY_KIND.music.map(cloneModel),
  speech: SHARED_AUDIO_MODELS_BY_KIND.speech.map(cloneModel),
  sfx: SHARED_AUDIO_MODELS_BY_KIND.sfx.map(cloneModel),
};

export const MEDIA_ASPECTS = [...SHARED_MEDIA_ASPECTS];
export const VIDEO_LENGTHS_SEC = [...SHARED_VIDEO_LENGTHS_SEC];
export const AUDIO_DURATIONS_SEC = [...SHARED_AUDIO_DURATIONS_SEC];

export function findMediaModel(id: string): MediaModel | null {
  const all = [
    ...IMAGE_MODELS,
    ...VIDEO_MODELS,
    ...AUDIO_MODELS_BY_KIND.music,
    ...AUDIO_MODELS_BY_KIND.speech,
    ...AUDIO_MODELS_BY_KIND.sfx,
  ];
  return all.find((model) => model.id === id) || null;
}

export function findProvider(id: string): MediaProvider | null {
  return MEDIA_PROVIDERS.find((provider) => provider.id === id) || null;
}

export function modelsForSurface(surface: MediaSurface, audioKind?: AudioKind): MediaModel[] {
  if (surface === 'image') return IMAGE_MODELS;
  if (surface === 'video') return VIDEO_MODELS;
  if (surface === 'audio') {
    const kind = audioKind || 'music';
    return AUDIO_MODELS_BY_KIND[kind] || AUDIO_MODELS_BY_KIND.music;
  }
  return [];
}
