// @ts-nocheck
import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { getAuthContext } from './auth-routes.js';

const router: ReturnType<typeof express.Router> = express.Router();

export interface UserSkill {
  id: string;
  userId: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  tags: string[];
  prompts: Record<string, unknown>;
  parameters: Record<string, unknown>;
  uiConfig: Record<string, unknown>;
  isPublished: boolean;
  createdAt: number;
  updatedAt: number;
}

function getUserId(req: Request): string | null {
  const ctx = getAuthContext(req);
  return ctx?.userId ?? null;
}

// GET /api/user-skills - list current user's skills
router.get('/user-skills', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const rows = db.prepare(`
      SELECT id, user_id AS userId, name, description, icon, category, tags_json AS tagsJson,
             prompts_json AS promptsJson, parameters_json AS parametersJson,
             ui_config_json AS uiConfigJson, is_published AS isPublished,
             created_at AS createdAt, updated_at AS updatedAt
      FROM user_skills WHERE user_id = ?
      ORDER BY updated_at DESC
    `).all(userId) as Record<string, unknown>[];

    const skills = rows.map(r => ({
      id: r.id, userId: r.userId, name: r.name, description: r.description,
      icon: r.icon, category: r.category,
      tags: r.tagsJson ? JSON.parse(r.tagsJson as string) : [],
      prompts: r.promptsJson ? JSON.parse(r.promptsJson as string) : {},
      parameters: r.parametersJson ? JSON.parse(r.parametersJson as string) : {},
      uiConfig: r.uiConfigJson ? JSON.parse(r.uiConfigJson as string) : {},
      isPublished: !!r.isPublished,
      createdAt: r.createdAt, updatedAt: r.updatedAt,
    }));

    res.json({ skills });
  } catch (err) {
    console.error('[user-skills/list]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list skills' } });
  }
});

// POST /api/user-skills - create a new skill
router.post('/user-skills', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const {
      name, description = '', icon = '⚡', category = 'other',
      tags = [], prompts = {}, parameters = {}, uiConfig = {},
    } = req.body as {
      name?: string;
      description?: string;
      icon?: string;
      category?: string;
      tags?: string[];
      prompts?: Record<string, unknown>;
      parameters?: Record<string, unknown>;
      uiConfig?: Record<string, unknown>;
    };

    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Skill name is required' } });
      return;
    }

    const id = `usk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();

    db.prepare(`
      INSERT INTO user_skills
      (id, user_id, name, description, icon, category, tags_json, prompts_json, parameters_json, ui_config_json, is_published, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(id, userId, name.trim(), description, icon, category,
      JSON.stringify(tags), JSON.stringify(prompts), JSON.stringify(parameters),
      JSON.stringify(uiConfig), now, now);

    res.status(201).json({
      id, userId, name: name.trim(), description, icon, category, tags, prompts, parameters,
      uiConfig, isPublished: false, createdAt: now, updatedAt: now,
    });
  } catch (err) {
    console.error('[user-skills/create]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create skill' } });
  }
});

// GET /api/user-skills/:id - get skill detail
router.get('/user-skills/:id', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const { id } = req.params;
    const row = db.prepare(`
      SELECT id, user_id AS userId, name, description, icon, category, tags_json AS tagsJson,
             prompts_json AS promptsJson, parameters_json AS parametersJson,
             ui_config_json AS uiConfigJson, is_published AS isPublished,
             created_at AS createdAt, updated_at AS updatedAt
      FROM user_skills WHERE id = ? AND user_id = ?
    `).get(id, userId) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Skill not found' } });
      return;
    }

    res.json({
      id: row.id, userId: row.userId, name: row.name, description: row.description,
      icon: row.icon, category: row.category,
      tags: row.tagsJson ? JSON.parse(row.tagsJson as string) : [],
      prompts: row.promptsJson ? JSON.parse(row.promptsJson as string) : {},
      parameters: row.parametersJson ? JSON.parse(row.parametersJson as string) : {},
      uiConfig: row.uiConfigJson ? JSON.parse(row.uiConfigJson as string) : {},
      isPublished: !!row.isPublished,
      createdAt: row.createdAt, updatedAt: row.updatedAt,
    });
  } catch (err) {
    console.error('[user-skills/get]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get skill' } });
  }
});

// PUT /api/user-skills/:id - update skill
router.put('/user-skills/:id', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const { id } = req.params;
    const {
      name, description, icon, category, tags, prompts, parameters, uiConfig,
    } = req.body as {
      name?: string;
      description?: string;
      icon?: string;
      category?: string;
      tags?: string[];
      prompts?: Record<string, unknown>;
      parameters?: Record<string, unknown>;
      uiConfig?: Record<string, unknown>;
    };

    const existing = db.prepare(`SELECT * FROM user_skills WHERE id = ? AND user_id = ?`)
      .get(id, userId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Skill not found' } });
      return;
    }

    const now = Date.now();
    db.prepare(`
      UPDATE user_skills SET
        name = ?, description = ?, icon = ?, category = ?,
        tags_json = ?, prompts_json = ?, parameters_json = ?, ui_config_json = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      (name ?? existing.name) as string,
      (description ?? existing.description) as string,
      (icon ?? existing.icon) as string,
      (category ?? existing.category) as string,
      tags ? JSON.stringify(tags) : (existing.tags_json as string),
      prompts ? JSON.stringify(prompts) : (existing.prompts_json as string),
      parameters ? JSON.stringify(parameters) : (existing.parameters_json as string),
      uiConfig ? JSON.stringify(uiConfig) : (existing.ui_config_json as string),
      now, id, userId,
    );

    res.json({ success: true, updatedAt: now });
  } catch (err) {
    console.error('[user-skills/update]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update skill' } });
  }
});

// DELETE /api/user-skills/:id
router.delete('/user-skills/:id', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const { id } = req.params;
    const result = db.prepare(`DELETE FROM user_skills WHERE id = ? AND user_id = ?`).run(id, userId);
    res.json({ success: result.changes > 0 });
  } catch (err) {
    console.error('[user-skills/delete]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete skill' } });
  }
});

// POST /api/user-skills/:id/publish - publish to community (placeholder for future)
router.post('/user-skills/:id/publish', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  res.status(501).json({ error: { code: 'NOT_IMPLEMENTED', message: 'Community marketplace coming soon' } });
});

// GET /api/user-skills/community - browse community skills (placeholder)
router.get('/user-skills/community', (_req: Request, res: Response) => {
  res.status(501).json({ skills: [], message: 'Community marketplace coming soon' });
});

export function buildUserSkillRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  return router;
}
