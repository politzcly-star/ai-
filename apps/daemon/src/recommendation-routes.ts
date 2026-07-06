// @ts-nocheck
import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  getUserSkillUsage,
  getUserDesignSystemUsage,
  getProject,
  listProjects,
} from './db.js';
import { listAllSkills } from './skills.js';
import { listAllDesignSystems } from './design-systems.js';
import { getAuthContext } from './auth-routes.js';

// These are set by server.ts when mounting the router
let SKILLS_DIR = '';
let USER_SKILLS_DIR = '';
let DESIGN_SYSTEMS_DIR = '';
let USER_DESIGN_SYSTEMS_DIR = '';

export function configureRecommendationRouter(config: {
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

function scoreKeywordMatch(text: string, keywords: Set<string>): number {
  if (!text || keywords.size === 0) return 0;
  const lower = text.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    if (lower.includes(kw)) score += 10;
  }
  return score;
}

function extractKeywords(text: string): Set<string> {
  const words = text.toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2);
  return new Set(words);
}

function scoreByRecency(timestamp: number, now: number): number {
  const daysAgo = (now - timestamp) / (1000 * 60 * 60 * 24);
  if (daysAgo < 1) return 100;
  if (daysAgo < 7) return 80;
  if (daysAgo < 30) return 50;
  if (daysAgo < 90) return 20;
  return 5;
}

function scoreByFrequency(entries: { usedAt: number }[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (const e of entries) {
    freq.set(e.id, (freq.get(e.id) ?? 0) + 1);
  }
  return freq;
}

interface Recommendation {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  category?: string;
  score: number;
  reason: string;
  usageCount: number;
  lastUsedAt?: number;
}

interface SkillRec {
  id: string;
  name: string;
  description?: string;
  mode?: string;
  score: number;
  reason: string;
  usageCount: number;
  lastUsedAt?: number;
}

interface DSRec {
  id: string;
  name: string;
  description?: string;
  category?: string;
  score: number;
  reason: string;
  usageCount: number;
  lastUsedAt?: number;
}

// GET /api/recommendations?q=...
router.get('/recommendations', async (req: Request, res: Response) => {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const limit = Math.min(parseInt(String(req.query.limit ?? '5'), 10) || 5, 20);
    const now = Date.now();

    // Build keyword sets from query and user history
    const queryKeywords = query ? extractKeywords(query) : new Set<string>();

    // Get user history
    const skillUsage = getUserSkillUsage(db, user.userId, 100);
    const dsUsage = getUserDesignSystemUsage(db, user.userId, 50);
    const userProjects = listProjects(db, user.userId).slice(0, 20);

    // Build keyword frequency from history
    const historyKeywords = new Set<string>();
    for (const u of skillUsage) {
      if (u.skillId) extractKeywords(u.skillId).forEach(k => historyKeywords.add(k));
    }
    for (const p of userProjects) {
      extractKeywords(p.name).forEach(k => historyKeywords.add(k));
    }

    // Score skills
    const skills = await listAllSkills(SKILLS_DIR, USER_SKILLS_DIR);
    const skillFreq = scoreByFrequency(skillUsage.map(u => ({ id: u.skillId, usedAt: u.usedAt })));
    const skillScores: SkillRec[] = skills.map(skill => {
      const freq = skillFreq.get(skill.id) ?? 0;
      const recencyScore = freq > 0
        ? scoreByRecency(skillUsage.find(u => u.skillId === skill.id)?.usedAt ?? 0, now)
        : 0;
      const queryScore = queryKeywords.size > 0
        ? scoreKeywordMatch(skill.name + ' ' + (skill.description ?? ''), queryKeywords) * 2
        : 0;
      const historyScore = historyKeywords.size > 0
        ? scoreKeywordMatch(skill.name + ' ' + (skill.description ?? ''), historyKeywords)
        : 0;
      const totalScore = (freq * 20) + recencyScore + queryScore + historyScore;

      let reason = '';
      if (query && queryScore > 0) reason = `匹配"${query}"`;
      else if (freq > 0) reason = `你已使用 ${freq} 次`;
      else reason = '热门技能';

      return {
        id: skill.id,
        name: skill.name,
        description: skill.description,
        mode: skill.mode,
        score: totalScore,
        reason,
        usageCount: freq,
        lastUsedAt: skillUsage.find(u => u.skillId === skill.id)?.usedAt,
      };
    });

    // Score design systems
    const systems = await listAllDesignSystems(DESIGN_SYSTEMS_DIR, USER_DESIGN_SYSTEMS_DIR);
    const dsFreq = scoreByFrequency(dsUsage.map(u => ({ id: u.dsId, usedAt: u.usedAt })));
    const dsScores: DSRec[] = systems.map(ds => {
      const freq = dsFreq.get(ds.id) ?? 0;
      const recencyScore = freq > 0
        ? scoreByRecency(dsUsage.find(u => u.dsId === ds.id)?.usedAt ?? 0, now)
        : 0;
      const queryScore = queryKeywords.size > 0
        ? scoreKeywordMatch(ds.name + ' ' + (ds.description ?? '') + ' ' + (ds.category ?? ''), queryKeywords) * 2
        : 0;
      const historyScore = historyKeywords.size > 0
        ? scoreKeywordMatch(ds.name + ' ' + (ds.description ?? '') + ' ' + (ds.category ?? ''), historyKeywords)
        : 0;
      const totalScore = (freq * 20) + recencyScore + queryScore + historyScore;

      let reason = '';
      if (query && queryScore > 0) reason = `匹配"${query}"`;
      else if (freq > 0) reason = `你已使用 ${freq} 次`;
      else reason = '精选设计系统';

      return {
        id: ds.id,
        name: ds.name,
        description: ds.description,
        category: ds.category,
        score: totalScore,
        reason,
        usageCount: freq,
        lastUsedAt: dsUsage.find(u => u.dsId === ds.id)?.usedAt,
      };
    });

    const topSkills = skillScores.sort((a, b) => b.score - a.score).slice(0, limit);
    const topDS = dsScores.sort((a, b) => b.score - a.score).slice(0, limit);

    res.json({
      query,
      skills: topSkills,
      designSystems: topDS,
      hasHistory: skillUsage.length > 0 || dsUsage.length > 0,
    });
  } catch (err) {
    console.error('[recommendations]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get recommendations' } });
  }
});

// POST /api/recommendations/record - record skill/ds usage
router.post('/recommendations/record', (req: Request, res: Response) => {
  const user = getAuthContext(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const { skillId, dsId, projectId } = req.body as { skillId?: string; dsId?: string; projectId?: string };
    const now = Date.now();

    if (skillId) {
      const existing = db.prepare(
        `SELECT id FROM skill_usage WHERE user_id = ? AND skill_id = ? ORDER BY used_at DESC LIMIT 1`
      ).get(user.userId, skillId) as { id: string } | undefined;

      if (existing) {
        db.prepare(`UPDATE skill_usage SET used_at = ?, project_id = ? WHERE id = ?`)
          .run(now, projectId ?? null, existing.id);
      } else {
        const id = `su_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        db.prepare(
          `INSERT INTO skill_usage (id, user_id, skill_id, project_id, used_at) VALUES (?, ?, ?, ?, ?)`
        ).run(id, user.userId, skillId, projectId ?? null, now);
      }
    }

    if (dsId) {
      const existing = db.prepare(
        `SELECT id FROM ds_usage WHERE user_id = ? AND ds_id = ? ORDER BY used_at DESC LIMIT 1`
      ).get(user.userId, dsId) as { id: string } | undefined;

      if (existing) {
        db.prepare(`UPDATE ds_usage SET used_at = ?, project_id = ? WHERE id = ?`)
          .run(now, projectId ?? null, existing.id);
      } else {
        const id = `du_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        db.prepare(
          `INSERT INTO ds_usage (id, user_id, ds_id, project_id, used_at) VALUES (?, ?, ?, ?, ?)`
        ).run(id, user.userId, dsId, projectId ?? null, now);
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error('[recommendations/record]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to record usage' } });
  }
});

export function buildRecommendationRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  return router;
}
