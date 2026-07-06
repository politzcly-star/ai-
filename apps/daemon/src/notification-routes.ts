// @ts-nocheck
import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { getAuthContext } from './auth-routes.js';

const router: ReturnType<typeof express.Router> = express.Router();

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  isRead: boolean;
  readAt: number | null;
  createdAt: number;
}

function getUserId(req: Request): string | null {
  const ctx = getAuthContext(req);
  return ctx?.userId ?? null;
}

// GET /api/notifications - list notifications (paginated)
router.get('/', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const page = Math.max(1, parseInt(String(req.query.page ?? '1'), 10));
    const limit = Math.min(parseInt(String(req.query.limit ?? '20'), 10) || 20, 100);
    const offset = (page - 1) * limit;
    const type = typeof req.query.type === 'string' ? req.query.type : null;

    let where = `WHERE user_id = ?`;
    const params: unknown[] = [userId];
    if (type) {
      where += ` AND type = ?`;
      params.push(type);
    }

    const total = (db.prepare(`SELECT COUNT(*) as cnt FROM notifications ${where}`).get(...params) as { cnt: number }).cnt;
    const rows = db.prepare(`
      SELECT id, user_id AS userId, type, title, body, data, is_read AS isRead,
             read_at AS readAt, created_at AS createdAt
      FROM notifications ${where}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset) as Notification[];

    res.json({
      notifications: rows.map(r => ({ ...r, isRead: !!r.isRead })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error('[notifications/list]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list notifications' } });
  }
});

// GET /api/notifications/unread-count
router.get('/unread-count', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const row = db.prepare(
      `SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0`
    ).get(userId) as { cnt: number };
    res.json({ unreadCount: row.cnt });
  } catch (err) {
    console.error('[notifications/unread]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get unread count' } });
  }
});

// POST /api/notifications/:id/read
router.post('/:id/read', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const { id } = req.params;
    db.prepare(
      `UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ? AND user_id = ?`
    ).run(Date.now(), id, userId);
    res.json({ success: true });
  } catch (err) {
    console.error('[notifications/read]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to mark as read' } });
  }
});

// POST /api/notifications/read-all
router.post('/read-all', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    db.prepare(
      `UPDATE notifications SET is_read = 1, read_at = ? WHERE user_id = ? AND is_read = 0`
    ).run(Date.now(), userId);
    res.json({ markedRead: 0 });
  } catch (err) {
    console.error('[notifications/read-all]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to mark all as read' } });
  }
});

// DELETE /api/notifications/:id
router.delete('/:id', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const { id } = req.params;
    const result = db.prepare(
      `DELETE FROM notifications WHERE id = ? AND user_id = ?`
    ).run(id, userId);
    res.json({ success: result.changes > 0 });
  } catch (err) {
    console.error('[notifications/delete]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete notification' } });
  }
});

// GET /api/notifications/preferences
router.get('/preferences', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const row = db.prepare(
      `SELECT id, user_id AS userId, push_enabled AS pushEnabled,
              email_enabled AS emailEnabled, in_app_enabled AS inAppEnabled,
              quiet_hours_start AS quietHoursStart, quiet_hours_end AS quietHoursEnd
       FROM user_notification_preferences WHERE user_id = ?`
    ).get(userId) as Record<string, unknown> | undefined;

    if (!row) {
      res.json({
        pushEnabled: true,
        emailEnabled: true,
        inAppEnabled: true,
        quietHoursStart: null,
        quietHoursEnd: null,
      });
      return;
    }
    res.json({
      pushEnabled: !!row.pushEnabled,
      emailEnabled: !!row.emailEnabled,
      inAppEnabled: !!row.inAppEnabled,
      quietHoursStart: row.quietHoursStart,
      quietHoursEnd: row.quietHoursEnd,
    });
  } catch (err) {
    console.error('[notifications/preferences/get]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get preferences' } });
  }
});

// PUT /api/notifications/preferences
router.put('/preferences', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = req.app.locals.db as SqliteDb;
    const {
      pushEnabled = true,
      emailEnabled = true,
      inAppEnabled = true,
      quietHoursStart = null,
      quietHoursEnd = null,
    } = req.body as {
      pushEnabled?: boolean;
      emailEnabled?: boolean;
      inAppEnabled?: boolean;
      quietHoursStart?: string | null;
      quietHoursEnd?: string | null;
    };

    const existing = db.prepare(`SELECT id FROM user_notification_preferences WHERE user_id = ?`).get(userId);
    const now = Date.now();
    if (existing) {
      db.prepare(`
        UPDATE user_notification_preferences
        SET push_enabled = ?, email_enabled = ?, in_app_enabled = ?,
            quiet_hours_start = ?, quiet_hours_end = ?, updated_at = ?
        WHERE user_id = ?
      `).run(pushEnabled ? 1 : 0, emailEnabled ? 1 : 0, inAppEnabled ? 1 : 0,
        quietHoursStart, quietHoursEnd, now, userId);
    } else {
      db.prepare(`
        INSERT INTO user_notification_preferences
        (id, user_id, push_enabled, email_enabled, in_app_enabled, quiet_hours_start, quiet_hours_end, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `unp_${Date.now().toString(36)}`,
        userId, pushEnabled ? 1 : 0, emailEnabled ? 1 : 0, inAppEnabled ? 1 : 0,
        quietHoursStart, quietHoursEnd, now, now
      );
    }

    res.json({
      pushEnabled,
      emailEnabled,
      inAppEnabled,
      quietHoursStart,
      quietHoursEnd,
    });
  } catch (err) {
    console.error('[notifications/preferences/update]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update preferences' } });
  }
});

// Internal: create a notification (called from other parts of the daemon)
export function createNotification(db: SqliteDb, input: {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Notification {
  const id = `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, body, data, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `).run(id, input.userId, input.type, input.title, input.body,
    input.data ? JSON.stringify(input.data) : null, now);
  return {
    id, userId: input.userId, type: input.type, title: input.title, body: input.body,
    data: input.data ?? null, isRead: false, readAt: null, createdAt: now,
  };
}

export function buildNotificationRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  return router;
}
