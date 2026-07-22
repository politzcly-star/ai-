type VideoBetaAspect = '16:9' | '9:16' | '1:1';

/**
 * Frozen Route B Video Beta provider contract.  These values deliberately do
 * not follow the broad legacy media catalogue: this module exposes exactly
 * one documented provider/model pair.
 *
 * Source: HappyHorse international 720P list price: USD $0.14 / second.
 */
export const VIDEO_BETA = {
  providerId: 'jinsha',
  modelId: 'happyhorse-1.1-t2v',
  resolution: '720p',
  contractVersion: 2,
  allowedLengthsSec: [5, 10, 15] as const,
  allowedAspects: ['16:9', '9:16', '1:1'] as const satisfies readonly VideoBetaAspect[],
  pollTimeoutMs: 8 * 60 * 1000,
  priceUsdPerSecond: 0.14,
  officialRestApiUrl: 'https://jinshaxinxi.cn/v1/videos',
} as const;

export type VideoBetaLength = (typeof VIDEO_BETA.allowedLengthsSec)[number];
export type SupportedVideoBetaAspect = (typeof VIDEO_BETA.allowedAspects)[number];

export function isVideoBetaInput(input: {
  model: unknown;
  aspect: unknown;
  length: unknown;
  resolution: unknown;
  prompt: unknown;
  clientRequestId: unknown;
}): input is {
  model: typeof VIDEO_BETA.modelId;
  aspect: SupportedVideoBetaAspect;
  length: VideoBetaLength;
  resolution: typeof VIDEO_BETA.resolution;
  prompt: string;
  clientRequestId: string;
} {
  return input.model === VIDEO_BETA.modelId
    && input.resolution === VIDEO_BETA.resolution
    && typeof input.prompt === 'string'
    && input.prompt.trim().length > 0
    && input.prompt.trim().length <= 12_000
    && typeof input.clientRequestId === 'string'
    && /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/.test(input.clientRequestId)
    && (VIDEO_BETA.allowedAspects as readonly unknown[]).includes(input.aspect)
    && (VIDEO_BETA.allowedLengthsSec as readonly unknown[]).includes(input.length);
}

export function expectedVideoBetaProviderCostUsd(length: VideoBetaLength): number {
  return Number((length * VIDEO_BETA.priceUsdPerSecond).toFixed(2));
}

const VIDEO_BETA_POINTS: Record<VideoBetaLength, number> = {
  5: 51,
  10: 101,
  15: 152,
};

export function videoBetaPointsForLength(length: VideoBetaLength): number {
  return VIDEO_BETA_POINTS[length];
}
