// @ts-nocheck
import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  getUserDSFavorites,
  addDSFavorite,
  removeDSFavorite,
  getRecentDesignSystems,
} from './db.js';
import { getAuthContext } from './auth-routes.js';

export function buildDSFavoritesRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  function getUserId(req: Request): string | null {
    const ctx = getAuthContext(req);
    return ctx?.userId ?? null;
  }

  // GET /api/design-systems/favorites - list user's favorited DS IDs
  router.get('/design-systems/favorites', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    try {
      const dsIds = getUserDSFavorites(db, userId);
      res.json({ dsIds });
    } catch (err) {
      console.error('[ds-favorites/list]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list favorites' } });
    }
  });

  // POST /api/design-systems/favorites/:dsId - add favorite
  router.post('/design-systems/favorites/:dsId', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { dsId } = req.params;
    if (!dsId || typeof dsId !== 'string' || !dsId.trim()) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'dsId is required' } });
      return;
    }
    try {
      const favorite = addDSFavorite(db, userId, dsId.trim());
      res.status(201).json({ favorite });
    } catch (err) {
      console.error('[ds-favorites/add]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to add favorite' } });
    }
  });

  // DELETE /api/design-systems/favorites/:dsId - remove favorite
  router.delete('/design-systems/favorites/:dsId', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const { dsId } = req.params;
    if (!dsId || typeof dsId !== 'string') {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'dsId is required' } });
      return;
    }
    try {
      const removed = removeDSFavorite(db, userId, dsId);
      res.json({ removed });
    } catch (err) {
      console.error('[ds-favorites/remove]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove favorite' } });
    }
  });

  // GET /api/design-systems/recent - list recently used DS IDs
  router.get('/design-systems/recent', (req: Request, res: Response) => {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    const limit = Math.min(parseInt(String(req.query.limit ?? '20'), 10) || 20, 100);
    try {
      const dsIds = getRecentDesignSystems(db, userId, limit);
      res.json({ dsIds });
    } catch (err) {
      console.error('[ds-favorites/recent]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list recent design systems' } });
    }
  });

  return router;
}
