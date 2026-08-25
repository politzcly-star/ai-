type VideoAspect = '16:9' | '9:16' | '1:1';

/** Explicit public Route B video registry; never use the generic catalogue. */
export const VIDEO_CONTRACT_VERSION = 3;
export const LEGACY_HAPPYHORSE_CONTRACT_VERSION = 2;
export const DEFAULT_VIDEO_MODEL_ID = 'happyhorse-1.1-t2v' as const;

const VIDEO_ASPECTS = ['16:9', '9:16', '1:1'] as const satisfies readonly VideoAspect[];

export const VIDEO_MODELS = [
  {
    providerId: 'jinsha', modelId: 'happyhorse-1.1-t2v', resolution: '720p',
    allowedLengthsSec: [5, 10, 15] as const, allowedAspects: VIDEO_ASPECTS,
    pollTimeoutMs: 8 * 60 * 1000,
    pricing: { kind: 'fixed-usd', priceUsdPerSecond: 0.14, pointsByLength: { 5: 51, 10: 101, 15: 152 } },
  },
  {
    providerId: 'jinsha', modelId: 'doubao-seedance-2.0', resolution: '720p',
    allowedLengthsSec: [15] as const, allowedAspects: VIDEO_ASPECTS,
    pollTimeoutMs: 8 * 60 * 1000,
    pricing: { kind: 'usage-cny', officialCnyPerKTokens: 0.046, reservationTokenCeiling: 1_000_000, pointsPerCny: 10 },
  },
] as const;

export type VideoModel = (typeof VIDEO_MODELS)[number];
export type VideoModelId = VideoModel['modelId'];

export function getVideoModel(modelId: unknown): VideoModel | null {
  return VIDEO_MODELS.find((model) => model.modelId === modelId) ?? null;
}

export function isVideoModelInput(input: {
  model: unknown; aspect: unknown; length: unknown; resolution: unknown; prompt: unknown; clientRequestId: unknown;
}): VideoModel | null {
  const model = getVideoModel(input.model);
  if (!model || input.resolution !== model.resolution) return null;
  if (typeof input.prompt !== 'string' || input.prompt.trim().length === 0 || input.prompt.trim().length > 12_000) return null;
  if (typeof input.clientRequestId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/.test(input.clientRequestId)) return null;
  if (!(model.allowedAspects as readonly unknown[]).includes(input.aspect)) return null;
  if (!(model.allowedLengthsSec as readonly unknown[]).includes(input.length)) return null;
  return model;
}

export function videoReservationPoints(model: VideoModel, length: number): number {
  if (model.pricing.kind === 'fixed-usd') return model.pricing.pointsByLength[length as keyof typeof model.pricing.pointsByLength];
  return Math.ceil(model.pricing.reservationTokenCeiling / 1000 * model.pricing.officialCnyPerKTokens * model.pricing.pointsPerCny);
}

export function expectedVideoProviderCostUsd(model: VideoModel, length: number): number | null {
  return model.pricing.kind === 'fixed-usd'
    ? Number((length * model.pricing.priceUsdPerSecond).toFixed(2))
    : null;
}

export function seedancePointsForUsage(totalTokens: number): number | null {
  const model = getVideoModel('doubao-seedance-2.0');
  if (!model || model.pricing.kind !== 'usage-cny' || !Number.isSafeInteger(totalTokens) || totalTokens <= 0) return null;
  return Math.ceil(Math.ceil(totalTokens / 1000) * model.pricing.officialCnyPerKTokens * model.pricing.pointsPerCny);
}
