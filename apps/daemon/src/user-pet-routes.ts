import express from 'express';
import type { Request, Response } from 'express';
import type { PetConfigPrefs, PetCustomPrefs, PetAtlasPrefs } from '@taolong/contracts/api/app-config';
import type { SqliteDb } from './db.js';
import { getUserPetPreference, upsertUserPetPreference } from './db.js';
import { getAuthContext } from './auth-routes.js';

const MAX_SHORT_TEXT = 240;
const MAX_PET_ID = 120;
const MAX_IMAGE_URL_CHARS = 3_500_000;
const MAX_ATLAS_ROWS = 32;

function getUserId(req: Request): string | null {
  return getAuthContext(req)?.userId ?? null;
}

function cleanText(value: unknown, fallback: string, max = MAX_SHORT_TEXT): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return (trimmed || fallback).slice(0, max);
}

function cleanPetId(value: unknown): string {
  const raw = cleanText(value, 'custom', MAX_PET_ID);
  const cleaned = raw
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .replace(/\.+/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '');
  return cleaned && !cleaned.includes('..') ? cleaned : 'custom';
}

function cleanOptionalImageUrl(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') return undefined;
  if (value.length > MAX_IMAGE_URL_CHARS) return undefined;
  if (!value.startsWith('data:image/')) return undefined;
  return value;
}

function cleanInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanAtlas(value: unknown): PetAtlasPrefs | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const cols = cleanInt(raw.cols, 8, 1, 32);
  const rows = cleanInt(raw.rows, 9, 1, 32);
  const rowsDefRaw = Array.isArray(raw.rowsDef) ? raw.rowsDef : [];
  const rowsDef = rowsDefRaw.slice(0, MAX_ATLAS_ROWS).flatMap((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
    const row = entry as Record<string, unknown>;
    const id = cleanText(row.id, '', 80);
    if (!id) return [];
    return [{
      index: cleanInt(row.index, 0, 0, rows - 1),
      id,
      frames: cleanInt(row.frames, 1, 1, cols),
      fps: cleanInt(row.fps, 6, 1, 30),
    }];
  });
  if (rowsDef.length === 0) return undefined;
  return { cols, rows, rowsDef };
}

export function validateUserPetConfig(value: unknown): PetConfigPrefs | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const customRaw =
    raw.custom && typeof raw.custom === 'object' && !Array.isArray(raw.custom)
      ? raw.custom as Record<string, unknown>
      : {};

  const custom: PetCustomPrefs = {
    name: cleanText(customRaw.name, '橙橙'),
    glyph: cleanText(customRaw.glyph, '\uD83D\uDC3E', 16),
    accent: cleanText(customRaw.accent, '#ff6107', 32),
    greeting: cleanText(customRaw.greeting, '我会陪你一起把创意做出来。'),
  };
  const imageUrl = cleanOptionalImageUrl(customRaw.imageUrl);
  if (imageUrl) custom.imageUrl = imageUrl;
  if (customRaw.frames !== undefined) custom.frames = cleanInt(customRaw.frames, 1, 1, 24);
  if (customRaw.fps !== undefined) custom.fps = cleanInt(customRaw.fps, 6, 1, 30);
  const atlas = cleanAtlas(customRaw.atlas);
  if (atlas) custom.atlas = atlas;

  return {
    adopted: raw.adopted === true,
    enabled: raw.enabled === true,
    petId: cleanPetId(raw.petId),
    custom,
  };
}

export function buildUserPetRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  router.get('/user-pet', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const db = req.app.locals.db as SqliteDb;
    const pet = validateUserPetConfig(getUserPetPreference(db, userId));
    res.json({ pet });
  });

  router.put('/user-pet', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const pet = validateUserPetConfig((req.body as { pet?: unknown } | undefined)?.pet);
    if (!pet) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Valid pet config is required' } });
      return;
    }
    const db = req.app.locals.db as SqliteDb;
    upsertUserPetPreference(db, userId, pet);
    res.json({ pet });
  });

  return router;
}
