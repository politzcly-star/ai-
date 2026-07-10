import { generateMedia } from '../../media.js';
import type { AudioKind, MediaSurface } from '../../media-models.js';

export interface MediaGenerationInput {
  projectRoot: string;
  projectsRoot: string;
  projectId: string;
  surface: MediaSurface;
  model: string;
  prompt?: string;
  output?: string;
  aspect?: string;
  length?: number;
  duration?: number;
  voice?: string;
  audioKind?: AudioKind;
  language?: string;
  compositionDir?: string;
  image?: string;
  onProgress?: (message: string) => void;
}

export type MediaGenerationResult = Awaited<ReturnType<typeof generateMedia>>;

export type GenerateMediaImplementation = (
  input: MediaGenerationInput,
) => Promise<MediaGenerationResult>;

export interface MediaGenerationProvider {
  generate(input: MediaGenerationInput): Promise<MediaGenerationResult>;
}

export function createGenerateMediaProvider(
  generate: GenerateMediaImplementation = generateMedia,
): MediaGenerationProvider {
  return {
    generate: (input) => generate(input),
  };
}
