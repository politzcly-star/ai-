import type { MediaAspect } from '../../types';

/**
 * Route B public video contract. This registry is intentionally separate from
 * the broad media catalogue: only these two provider-backed models can be
 * selected from the product video surface.
 */
export const VIDEO_CONTRACT_VERSION = 3;
export const LEGACY_HAPPYHORSE_CONTRACT_VERSION = 2;
export const DEFAULT_VIDEO_MODEL_ID = 'happyhorse-1.1-t2v' as const;

const VIDEO_ASPECTS = ['1:1', '16:9', '9:16'] as const satisfies readonly MediaAspect[];
const HAPPYHORSE_LENGTHS = [5, 10, 15] as const;
const SEEDANCE_LENGTHS = [15] as const;

export const VIDEO_MODELS = [
  {
    providerLabel: 'HappyHorse / Jinsha',
    providerId: 'jinsha',
    modelId: 'happyhorse-1.1-t2v',
    resolution: '720p',
    allowedAspects: VIDEO_ASPECTS,
    allowedLengthsSec: HAPPYHORSE_LENGTHS,
    pricing: { kind: 'fixed-usd', priceUsdPerSecond: 0.14, pointsByLength: { 5: 51, 10: 101, 15: 152 } },
  },
  {
    providerLabel: 'Seedance 2.0 / Jinsha',
    providerId: 'jinsha',
    modelId: 'doubao-seedance-2.0',
    resolution: '720p',
    allowedAspects: VIDEO_ASPECTS,
    allowedLengthsSec: SEEDANCE_LENGTHS,
    pricing: {
      kind: 'usage-cny',
      officialCnyPerKTokens: 0.046,
      reservationTokenCeiling: 1_000_000,
      pointsPerCny: 10,
    },
  },
] as const;

export type VideoModel = (typeof VIDEO_MODELS)[number];
export type VideoModelId = VideoModel['modelId'];
export type VideoAspect = (typeof VIDEO_ASPECTS)[number];
export type VideoLength = VideoModel['allowedLengthsSec'][number];

export function getVideoModel(modelId: unknown): VideoModel | null {
  return VIDEO_MODELS.find((model) => model.modelId === modelId) ?? null;
}

export function isVideoModelInput(input: {
  model: unknown;
  aspect: unknown;
  length: unknown;
  resolution: unknown;
}): VideoModel | null {
  const model = getVideoModel(input.model);
  if (!model || input.resolution !== model.resolution) return null;
  if (!(model.allowedAspects as readonly unknown[]).includes(input.aspect)) return null;
  if (!(model.allowedLengthsSec as readonly unknown[]).includes(input.length)) return null;
  return model;
}

export function videoReservationPoints(model: VideoModel, length: number): number {
  if (model.pricing.kind === 'fixed-usd') {
    return model.pricing.pointsByLength[length as keyof typeof model.pricing.pointsByLength];
  }
  return Math.ceil(
    model.pricing.reservationTokenCeiling / 1000
      * model.pricing.officialCnyPerKTokens
      * model.pricing.pointsPerCny,
  );
}

export function videoExpectedProviderCost(model: VideoModel, length: number): string {
  if (model.pricing.kind === 'fixed-usd') {
    return `$${(length * model.pricing.priceUsdPerSecond).toFixed(2)} USD`;
  }
  return `¥${(model.pricing.officialCnyPerKTokens * model.pricing.reservationTokenCeiling / 1000).toFixed(2)} CNY max`;
}

export function seedancePointsForUsage(totalTokens: number): number | null {
  const model = getVideoModel('doubao-seedance-2.0');
  if (!model || model.pricing.kind !== 'usage-cny' || !Number.isSafeInteger(totalTokens) || totalTokens <= 0) return null;
  return Math.ceil(
    Math.ceil(totalTokens / 1000)
      * model.pricing.officialCnyPerKTokens
      * model.pricing.pointsPerCny,
  );
}
