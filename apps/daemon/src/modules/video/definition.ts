type VideoBetaAspect = '16:9' | '9:16' | '1:1';

/**
 * Frozen Route B Video Beta provider contract.  These values deliberately do
 * not follow the broad legacy media catalogue: this module exposes exactly
 * one documented provider/model pair.
 *
 * Source: https://docs.x.ai/developers/model-capabilities/video/generation
 * and https://docs.x.ai/developers/models/grok-imagine-video
 * and https://docs.x.ai/developers/rest-api-reference/inference/videos
 */
export const VIDEO_BETA = {
  providerId: 'grok',
  modelId: 'grok-imagine-video',
  resolution: '720p',
  contractVersion: 1,
  allowedLengthsSec: [5, 10, 15] as const,
  allowedAspects: ['16:9', '9:16', '1:1'] as const satisfies readonly VideoBetaAspect[],
  pollTimeoutMs: 8 * 60 * 1000,
  priceUsdPerSecond: 0.07,
  officialRestApiUrl: 'https://docs.x.ai/developers/rest-api-reference/inference/videos',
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
