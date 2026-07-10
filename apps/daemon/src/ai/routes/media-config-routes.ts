import type { Express } from 'express';
import {
  AUDIO_DURATIONS_SEC,
  AUDIO_MODELS_BY_KIND,
  IMAGE_MODELS,
  MEDIA_ASPECTS,
  MEDIA_PROVIDERS,
  VIDEO_LENGTHS_SEC,
  VIDEO_MODELS,
} from '../../media-models.js';
import { readMaskedConfig, writeConfig } from '../../media-config.js';

export interface RegisterMediaConfigRoutesDeps {
  projectRoot: string;
}

function errorMessage(err: unknown): string {
  const maybeMessage =
    err &&
    (typeof err === 'object' || typeof err === 'function') &&
    'message' in err
      ? (err as { message?: unknown }).message
      : undefined;
  return String(maybeMessage ? maybeMessage : err);
}

function errorStatus(err: unknown, fallback: number): number {
  return err &&
    (typeof err === 'object' || typeof err === 'function') &&
    'status' in err &&
    typeof (err as { status?: unknown }).status === 'number'
    ? (err as { status: number }).status
    : fallback;
}

export function registerMediaConfigRoutes(
  app: Express,
  deps: RegisterMediaConfigRoutesDeps,
): void {
  const { projectRoot: PROJECT_ROOT } = deps;

  app.get('/api/media/models', (_req, res) => {
    res.json({
      providers: MEDIA_PROVIDERS,
      image: IMAGE_MODELS,
      video: VIDEO_MODELS,
      audio: AUDIO_MODELS_BY_KIND,
      aspects: MEDIA_ASPECTS,
      videoLengthsSec: VIDEO_LENGTHS_SEC,
      audioDurationsSec: AUDIO_DURATIONS_SEC,
    });
  });

  app.get('/api/media/config', async (_req, res) => {
    try {
      const cfg = await readMaskedConfig(PROJECT_ROOT);
      res.json(cfg);
    } catch (err) {
      res.status(500).json({ error: errorMessage(err) });
    }
  });

  app.put('/api/media/config', async (req, res) => {
    try {
      const cfg = await writeConfig(PROJECT_ROOT, req.body);
      res.json(cfg);
    } catch (err) {
      res.status(errorStatus(err, 400)).json({ error: errorMessage(err) });
    }
  });
}
