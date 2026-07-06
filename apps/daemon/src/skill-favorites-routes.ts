// @ts-nocheck
import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { getAuthContext } from './auth-routes.js';
import {
  getUserSkillFavorites,
  addSkillFavorite,
  removeSkillFavorite,
  getRecentSkills,
  getUserSkillUsage,
} from './db.js';

const router: ReturnType<typeof express.Router> = express.Router();

function getUserId(req: Request): string | null {
  const ctx = getAuthContext(req);
  return ctx?.userId ?? null;
}

// GET /api/skills/favorites - list user's favorited skill IDs
router.get('/skills/favorites', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const favoriteIds = getUserSkillFavorites(db, userId);
    res.json({ favorites: favoriteIds });
  } catch (err) {
    console.error('[skills/favorites/list]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get favorites' } });
  }
});

// POST /api/skills/favorites/:skillId - add a skill to favorites
router.post('/skills/favorites/:skillId', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const { skillId } = req.params;
    if (!skillId || typeof skillId !== 'string') {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'skillId is required' } });
      return;
    }

    const favorite = addSkillFavorite(db, userId, skillId);
    res.status(201).json({ success: true, favorite });
  } catch (err) {
    console.error('[skills/favorites/add]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to add favorite' } });
  }
});

// DELETE /api/skills/favorites/:skillId - remove a skill from favorites
router.delete('/skills/favorites/:skillId', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const { skillId } = req.params;
    if (!skillId || typeof skillId !== 'string') {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'skillId is required' } });
      return;
    }

    const removed = removeSkillFavorite(db, userId, skillId);
    res.json({ success: removed });
  } catch (err) {
    console.error('[skills/favorites/remove]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove favorite' } });
  }
});

// GET /api/skills/recent - recently used skills sorted by most recent usage
router.get('/skills/recent', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const limit = Math.min(parseInt(req.query.limit as string, 10) || 50, 100);
    const recentUsage = getUserSkillUsage(db, userId, limit);

    // Return distinct skill IDs in order of most recent use
    const seen = new Set<string>();
    const recentSkillIds: string[] = [];
    for (const usage of recentUsage) {
      if (!seen.has(usage.skillId)) {
        seen.add(usage.skillId);
        recentSkillIds.push(usage.skillId);
      }
    }

    res.json({ recent: recentSkillIds });
  } catch (err) {
    console.error('[skills/recent]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get recent skills' } });
  }
});

export function buildSkillFavoritesRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  return router;
}
