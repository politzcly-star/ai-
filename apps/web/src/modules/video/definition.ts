import type { MediaAspect } from '../../types';

/**
 * Frozen Route B Video Beta form contract. This deliberately does not import
 * the general media catalogue: adding provider capabilities there must not
 * expand this public Beta surface.
 */
export const VIDEO_BETA = {
  providerLabel: 'xAI',
  providerId: 'grok',
  modelId: 'grok-imagine-video',
  resolution: '720p',
  contractVersion: 1,
  allowedAspects: ['1:1', '16:9', '9:16'] as const satisfies readonly MediaAspect[],
  allowedLengthsSec: [5, 10, 15] as const,
  priceUsdPerSecond: 0.07,
} as const;

export type VideoBetaAspect = (typeof VIDEO_BETA.allowedAspects)[number];
export type VideoBetaLength = (typeof VIDEO_BETA.allowedLengthsSec)[number];

export function expectedVideoBetaProviderCostUsd(length: VideoBetaLength): string {
  return (length * VIDEO_BETA.priceUsdPerSecond).toFixed(2);
}
