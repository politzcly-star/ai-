import {
  AUDIO_DURATIONS_SEC as SHARED_AUDIO_DURATIONS_SEC,
  IMAGE_MODELS as SHARED_IMAGE_MODELS,
  MEDIA_ASPECTS as SHARED_MEDIA_ASPECTS,
  VIDEO_LENGTHS_SEC as SHARED_VIDEO_LENGTHS_SEC,
  VIDEO_MODELS as SHARED_VIDEO_MODELS,
  WEB_AUDIO_MODELS_BY_KIND as SHARED_WEB_AUDIO_MODELS_BY_KIND,
  WEB_MEDIA_PROVIDERS as SHARED_WEB_MEDIA_PROVIDERS,
  type MediaModel as SharedMediaModel,
  type MediaProvider as SharedMediaProvider,
  type MediaProviderId as SharedMediaProviderId,
} from '@taolong/contracts/media-models';
import type { AudioKind, MediaAspect } from '../types';

export type MediaProviderId = SharedMediaProviderId;

export interface MediaProvider extends SharedMediaProvider {
  id: MediaProviderId;
}

export interface MediaModel extends Omit<SharedMediaModel, 'provider' | 'caps'> {
  provider: MediaProviderId;
  caps?: string[];
}

function cloneModel(model: SharedMediaModel): MediaModel {
  return {
    ...model,
    caps: [...model.caps],
  };
}

function cloneProvider(provider: SharedMediaProvider): MediaProvider {
  return { ...provider };
}

export const MEDIA_PROVIDERS: MediaProvider[] = SHARED_WEB_MEDIA_PROVIDERS.map(cloneProvider);
export const IMAGE_MODELS: MediaModel[] = SHARED_IMAGE_MODELS.map(cloneModel);
export const VIDEO_MODELS: MediaModel[] = SHARED_VIDEO_MODELS.map(cloneModel);
export const AUDIO_MODELS_BY_KIND: Record<AudioKind, MediaModel[]> = {
  music: SHARED_WEB_AUDIO_MODELS_BY_KIND.music.map(cloneModel),
  speech: SHARED_WEB_AUDIO_MODELS_BY_KIND.speech.map(cloneModel),
  sfx: SHARED_WEB_AUDIO_MODELS_BY_KIND.sfx.map(cloneModel),
};

export const MEDIA_ASPECTS: MediaAspect[] = [...SHARED_MEDIA_ASPECTS];
export const VIDEO_LENGTHS_SEC: number[] = [...SHARED_VIDEO_LENGTHS_SEC];
export const AUDIO_DURATIONS_SEC: number[] = [...SHARED_AUDIO_DURATIONS_SEC];

export const DEFAULT_IMAGE_MODEL =
  IMAGE_MODELS.find((model) => model.default)?.id ?? IMAGE_MODELS[0]!.id;
export const DEFAULT_VIDEO_MODEL =
  VIDEO_MODELS.find((model) => model.default)?.id ?? VIDEO_MODELS[0]!.id;
export const DEFAULT_AUDIO_MODEL: Record<AudioKind, string> = {
  music:
    AUDIO_MODELS_BY_KIND.music.find((model) => model.default)?.id
    ?? AUDIO_MODELS_BY_KIND.music[0]!.id,
  speech:
    AUDIO_MODELS_BY_KIND.speech.find((model) => model.default)?.id
    ?? AUDIO_MODELS_BY_KIND.speech[0]!.id,
  sfx:
    AUDIO_MODELS_BY_KIND.sfx.find((model) => model.default)?.id
    ?? AUDIO_MODELS_BY_KIND.sfx[0]!.id,
};

export function findMediaModel(id: string): MediaModel | null {
  const all: MediaModel[] = [
    ...IMAGE_MODELS,
    ...VIDEO_MODELS,
    ...AUDIO_MODELS_BY_KIND.music,
    ...AUDIO_MODELS_BY_KIND.speech,
    ...AUDIO_MODELS_BY_KIND.sfx,
  ];
  return all.find((model) => model.id === id) ?? null;
}

export function findProvider(id: MediaProviderId): MediaProvider | null {
  return MEDIA_PROVIDERS.find((provider) => provider.id === id) ?? null;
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

export function groupByProvider(models: MediaModel[]): Array<{
  provider: MediaProvider;
  models: MediaModel[];
}> {
  const order: MediaProviderId[] = [];
  const map = new Map<MediaProviderId, MediaModel[]>();
  for (const model of models) {
    if (!map.has(model.provider)) {
      order.push(model.provider);
      map.set(model.provider, []);
    }
    map.get(model.provider)!.push(model);
  }
  return order
    .map((id) => {
      const provider = findProvider(id);
      const list = map.get(id) ?? [];
      return provider ? { provider, models: list } : null;
    })
    .filter((entry): entry is { provider: MediaProvider; models: MediaModel[] } => entry != null);
}
