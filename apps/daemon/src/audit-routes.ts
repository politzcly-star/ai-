import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { listAuditLogs, getAuditLogStats } from './db.js';
import { requireAdmin } from './admin-routes.js';

export function buildAuditRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // All routes require admin auth
  router.use(requireAdmin(db));

  // GET /api/admin/audit-logs
  router.get('/audit-logs', (req: Request, res: Response) => {
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? '50'), 10), 1), 200);
    const offset = Math.max(parseInt(String(req.query.offset ?? '0'), 10), 0);
    const actorId = typeof req.query.actorId === 'string' ? req.query.actorId : undefined;
    const action = typeof req.query.action === 'string' ? req.query.action : undefined;
    const targetType = typeof req.query.targetType === 'string' ? req.query.targetType : undefined;

    const result = listAuditLogs(db, { actorId, action, targetType, limit, offset });
    res.json({ logs: result.logs, total: result.total, limit, offset });
  });

  // GET /api/admin/audit-logs/stats
  router.get('/audit-logs/stats', (req: Request, res: Response) => {
    const since = parseInt(String(req.query.since ?? '0'), 10) || undefined;
    const stats = getAuditLogStats(db, { since });
    res.json(stats);
  });

  return router;
}
