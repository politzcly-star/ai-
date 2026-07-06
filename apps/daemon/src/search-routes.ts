// @ts-nocheck
import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { getAuthContext } from './auth-routes.js';
import { listAllSkills } from './skills.js';
import { listAllDesignSystems } from './design-systems.js';
import { listProjects, getProject } from './db.js';

// These are set by server.ts when mounting the router
let SKILLS_DIR = '';
let USER_SKILLS_DIR = '';
let DESIGN_SYSTEMS_DIR = '';
let USER_DESIGN_SYSTEMS_DIR = '';

export function configureSearchRouter(config: {
  skillsDir: string;
  userSkillsDir: string;
  designSystemsDir: string;
  userDesignSystemsDir: string;
}) {
  SKILLS_DIR = config.skillsDir;
  USER_SKILLS_DIR = config.userSkillsDir;
  DESIGN_SYSTEMS_DIR = config.designSystemsDir;
  USER_DESIGN_SYSTEMS_DIR = config.userDesignSystemsDir;
}

const router: ReturnType<typeof express.Router> = express.Router();

function getUserId(req: Request): string | null {
  const ctx = getAuthContext(req);
  return ctx?.userId ?? null;
}

// GET /api/search?q=...&type=...&limit=...&offset=...
router.get('/search', async (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const typeFilter = typeof req.query.type === 'string'
      ? req.query.type.split(',').map(t => t.trim()).filter(Boolean)
      : null;
    const limit = Math.min(parseInt(String(req.query.limit ?? '20'), 10) || 20, 100);
    const offset = parseInt(String(req.query.offset ?? '0'), 10) || 0;

    if (!query) {
      res.json({
        query: '',
        results: { projects: [], templates: [], artifacts: [], skills: [] },
        total: { projects: 0, templates: 0, artifacts: 0, skills: 0 },
        pagination: { limit, offset, hasMore: false },
      });
      return;
    }

    const q = `%${query}%`;
    const results: {
      projects: Record<string, unknown>[];
      templates: Record<string, unknown>[];
      artifacts: Record<string, unknown>[];
      skills: Record<string, unknown>[];
    } = { projects: [], templates: [], artifacts: [], skills: [] };
    const total: Record<string, number> = { projects: 0, templates: 0, artifacts: 0, skills: 0 };

    const includeAll = !typeFilter || typeFilter.length === 0;
    const includeProjects = includeAll || typeFilter!.includes('projects');
    const includeSkills = includeAll || typeFilter!.includes('skills');
    const includeDS = includeAll || typeFilter!.includes('design-systems');

    // Search projects
    if (includeProjects) {
      const projectRows = db.prepare(`
        SELECT p.id, p.name, p.description, p.updated_at AS updatedAt, p.folder_id AS folderId,
               pt.tag
        FROM projects p
        LEFT JOIN project_tags pt ON pt.project_id = p.id
        WHERE p.user_id = ? AND (p.name LIKE ? OR p.description LIKE ? OR pt.tag LIKE ?)
        GROUP BY p.id
        ORDER BY p.updated_at DESC
        LIMIT ? OFFSET ?
      `).all(userId, q, q, q, limit, offset) as Record<string, unknown>[];

      total.projects = (db.prepare(`
        SELECT COUNT(DISTINCT p.id) as cnt FROM projects p
        LEFT JOIN project_tags pt ON pt.project_id = p.id
        WHERE p.user_id = ? AND (p.name LIKE ? OR p.description LIKE ? OR pt.tag LIKE ?)
      `).get(userId, q, q, q) as { cnt: number }).cnt;

      results.projects = projectRows.map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        updatedAt: p.updatedAt,
        folderId: p.folderId,
      }));
    }

    // Search skills
    if (includeSkills) {
      const skills = await listAllSkills(SKILLS_DIR, USER_SKILLS_DIR);
      const qLower = query.toLowerCase();
      const matched = skills.filter(s =>
        s.name.toLowerCase().includes(qLower) ||
        (s.description ?? '').toLowerCase().includes(qLower) ||
        (s.mode ?? '').toLowerCase().includes(qLower)
      ).slice(0, limit);

      total.skills = matched.length;
      results.skills = matched.map(s => ({
        id: s.id,
        name: s.name,
        description: s.description,
        mode: s.mode,
        icon: s.icon,
      }));
    }

    // Search design systems
    if (includeDS) {
      const systems = await listAllDesignSystems(DESIGN_SYSTEMS_DIR, USER_DESIGN_SYSTEMS_DIR);
      const qLower = query.toLowerCase();
      const matched = systems.filter(s =>
        s.title.toLowerCase().includes(qLower) ||
        (s.summary ?? '').toLowerCase().includes(qLower) ||
        (s.category ?? '').toLowerCase().includes(qLower)
      ).slice(0, limit);

      total.skills += matched.length;
      results.skills.push(...matched.map(s => ({
        id: s.id,
        name: s.name,
        description: s.description,
        category: s.category,
        type: 'design-system',
      })));
    }

    const totalAll = total.projects + total.skills + total.templates + total.artifacts;
    const hasMore = offset + Object.values(results).reduce((s, a) => s + a.length, 0) < totalAll;

    res.json({ query, results, total, pagination: { limit, offset, hasMore } });
  } catch (err) {
    console.error('[search]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Search failed' } });
  }
});

export function buildSearchRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  return router;
}
