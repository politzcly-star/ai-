import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import {
  getUserQuotas,
  consumeQuota,
  getUsageLogs,
  getUsageSummary,
  type QuotaType,
} from './db.js';
import { requireAuth, getAuthContext } from './auth-routes.js';

export function buildUsageRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // GET /api/usage/quotas - Get user's usage quotas
  router.get('/quotas', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }

    try {
      const quotas = getUserQuotas(db, user.userId);
      const quotasWithDisplay = quotas.map((q) => ({
        type: q.quotaType,
        total: q.totalQuota,
        used: q.usedQuota,
        remaining: q.totalQuota - q.usedQuota,
        resetAt: q.resetAt,
      }));
      res.json({ quotas: quotasWithDisplay });
    } catch (err) {
      console.error('[usage/quotas]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get quotas' } });
    }
  });

  // GET /api/usage/logs - Get usage history
  router.get('/logs', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }

    try {
      const actionType = typeof req.query.type === 'string' ? req.query.type : undefined;
      const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
      const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

      const result = getUsageLogs(db, user.userId, {
        ...(actionType !== undefined ? { actionType } : {}),
        limit, offset,
      });
      res.json({ logs: result.logs, total: result.total });
    } catch (err) {
      console.error('[usage/logs]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get usage logs' } });
    }
  });

  // GET /api/usage/summary - Get usage summary for dashboard
  router.get('/summary', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }

    try {
      const summary = getUsageSummary(db, user.userId);
      res.json({ thisMonth: summary.thisMonth, allTime: summary.allTime });
    } catch (err) {
      console.error('[usage/summary]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get usage summary' } });
    }
  });

  // POST /api/usage/consume - Consume quota (internal use)
  // Called by other endpoints when user performs quota-limited actions
  router.post('/consume', (req: Request, res: Response) => {
    const user = getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }

    try {
      const { type, cost = 1, metadata } = req.body as {
        type?: string;
        cost?: number;
        metadata?: Record<string, unknown>;
      };

      if (!type || typeof type !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'quota type is required' } });
        return;
      }

      const validTypes: QuotaType[] = ['images', 'videos', 'exports', 'projects'];
      if (!validTypes.includes(type as QuotaType)) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid quota type' } });
        return;
      }

      if (typeof cost !== 'number' || cost < 0) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'cost must be a positive number' } });
        return;
      }

      const result = consumeQuota(db, user.userId, type as QuotaType, cost, metadata);

      if (!result.ok) {
        res.status(403).json({ error: { code: 'QUOTA_EXCEEDED', message: 'Quota exceeded for this action type' } });
        return;
      }

      res.json({ ok: true, remainingQuota: result.remainingQuota });
    } catch (err) {
      console.error('[usage/consume]', err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to consume quota' } });
    }
  });

  return router;
}
