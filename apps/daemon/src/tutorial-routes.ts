import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  listTutorials,
  getTutorial,
  listTutorialCategories,
  getRelatedTutorials,
} from './db.js';

export function buildTutorialRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // GET /api/tutorials - List all published tutorials
  router.get('/tutorials', (req: Request, res: Response) => {
    try {
      const category = req.query.category as string | undefined;
      const search = req.query.search as string | undefined;
      const tutorials = listTutorials(_db, {
        ...(category !== undefined ? { category } : {}),
        ...(search !== undefined ? { search } : {}),
      });
      const categories = listTutorialCategories(_db);
      res.json({
        tutorials: tutorials.map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description,
          videoUrl: t.videoUrl,
          thumbnailUrl: t.thumbnailUrl,
          duration: t.durationSeconds,
          category: t.category,
          tags: t.tags,
          sortOrder: t.sortOrder,
          createdAt: t.createdAt,
        })),
        categories,
      });
    } catch (err) {
      console.error('[tutorials/list]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list tutorials' } });
    }
  });

  // GET /api/tutorials/categories - List all categories
  router.get('/tutorials/categories', (_req: Request, res: Response) => {
    try {
      const categories = listTutorialCategories(_db);
      res.json({ categories });
    } catch (err) {
      console.error('[tutorials/categories]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list categories' } });
    }
  });

  // GET /api/tutorials/featured - Get featured tutorials for landing page
  router.get('/tutorials/featured', (_req: Request, res: Response) => {
    try {
      const tutorials = listTutorials(_db, { limit: 3 });
      res.json({
        tutorials: tutorials.slice(0, 3).map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description,
          videoUrl: t.videoUrl,
          thumbnailUrl: t.thumbnailUrl,
          duration: t.durationSeconds,
          category: t.category,
          tags: t.tags,
          sortOrder: t.sortOrder,
          createdAt: t.createdAt,
        })),
      });
    } catch (err) {
      console.error('[tutorials/featured]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get featured tutorials' } });
    }
  });

  // GET /api/tutorials/:id - Get tutorial detail
  router.get('/tutorials/:id', (req: Request, res: Response) => {
    try {
      const tutorialId = req.params.id as string;
      const tutorial = getTutorial(_db, tutorialId);
      if (!tutorial) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Tutorial not found' } });
        return;
      }
      const related = getRelatedTutorials(_db, tutorialId, tutorial.category, 5);
      res.json({
        tutorial: {
          id: tutorial.id,
          title: tutorial.title,
          description: tutorial.description,
          videoUrl: tutorial.videoUrl,
          thumbnailUrl: tutorial.thumbnailUrl,
          duration: tutorial.durationSeconds,
          category: tutorial.category,
          tags: tutorial.tags,
          sortOrder: tutorial.sortOrder,
          createdAt: tutorial.createdAt,
        },
        related: related.map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description,
          thumbnailUrl: t.thumbnailUrl,
          duration: t.durationSeconds,
          category: t.category,
        })),
      });
    } catch (err) {
      console.error('[tutorials/detail]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get tutorial' } });
    }
  });

  return router;
}
