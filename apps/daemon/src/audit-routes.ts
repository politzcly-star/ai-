import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { listAuditLogs, getAuditLogStats } from './db.js';

interface AdminIdentity {
  userId: string;
  email: string;
  isAdmin: boolean;
}

function getAdminIdentity(req: Request, db: SqliteDb): AdminIdentity | null {
  const header = req.headers['authorization'] as string | undefined;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const { validateSession, hashToken } = require('./auth.js');
  const hash = hashToken(token);
  const sessionUser = validateSession(hash, db);
  if (!sessionUser) return null;
  const { getUserById } = require('./db.js');
  const fullUser = getUserById(db, sessionUser.id);
  if (!fullUser || !fullUser.isAdmin) return null;
  return { userId: fullUser.id, email: fullUser.email, isAdmin: fullUser.isAdmin };
}

export function buildAuditRouter(db: SqliteDb): ReturnType<typeof express.Router> {
  const router = express.Router();

  // All routes require admin auth
  router.use((req: Request, res: Response, next) => {
    const identity = getAdminIdentity(req, db);
    if (!identity) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    (req as Request & { odAdmin: AdminIdentity }).odAdmin = identity;
    next();
  });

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
