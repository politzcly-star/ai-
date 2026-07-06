// @ts-nocheck
import express from 'express';
import type { Request, Response } from 'express';
import type { SqliteDb } from './db.js';
import { getAuthContext } from './auth-routes.js';
import { resolveProjectDir } from './projects.js';
import JSZip from 'jszip';
import path from 'node:path';
import fs from 'node:fs';

const router: ReturnType<typeof express.Router> = express.Router();

function getUserId(req: Request): string | null {
  const ctx = getAuthContext(req);
  return ctx?.userId ?? null;
}

function getUserEmail(db: SqliteDb, userId: string): string {
  const row = db.prepare(`SELECT email FROM users WHERE id = ?`).get(userId) as { email: string } | undefined;
  return row?.email ?? 'unknown';
}

function getDb(req: Request): SqliteDb {
  return req.app.locals.db as SqliteDb;
}

function getClientIp(req: Request): string | null {
  const forwardedIp = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim();
  if (forwardedIp) return forwardedIp;
  return req.socket.remoteAddress ?? null;
}

function createBackupAuditLog(db: SqliteDb, params: {
  actorId: string;
  actorEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): void {
  const { createAuditLog } = require('./db.js');
  createAuditLog(db, params);
}

// GET /api/backups - list all backups for current user
router.get('/backups', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const limit = Math.min(parseInt(String(req.query.limit ?? '50'), 10) || 50, 100);
    const offset = parseInt(String(req.query.offset ?? '0'), 10) || 0;

    const rows = db.prepare(`
      SELECT id, user_id AS userId, project_id AS projectId, file_path AS filePath,
             file_size_bytes AS fileSizeBytes, backup_type AS backupType, status,
             error_message AS errorMessage, created_at AS createdAt
      FROM backups WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(userId, limit, offset);

    const totalUsed = (db.prepare(
      `SELECT COALESCE(SUM(file_size_bytes), 0) AS total FROM backups WHERE user_id = ? AND status = 'completed'`
    ).get(userId) as { total: number })?.total ?? 0;

    res.json({ backups: rows, storageUsed: totalUsed });
  } catch (err) {
    console.error('[backups/list]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list backups' } });
  }
});

// GET /api/backups/:id - get backup metadata
router.get('/backups/:id', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const { id } = req.params;

    const row = db.prepare(`
      SELECT id, user_id AS userId, project_id AS projectId, file_path AS filePath,
             file_size_bytes AS fileSizeBytes, backup_type AS backupType, status,
             error_message AS errorMessage, created_at AS createdAt
      FROM backups WHERE id = ? AND user_id = ?
    `).get(id, userId);

    if (!row) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Backup not found' } });
      return;
    }

    res.json(row);
  } catch (err) {
    console.error('[backups/get]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get backup' } });
  }
});

// GET /api/backups/:id/download - download backup file
router.get('/backups/:id/download', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const { id } = req.params;

    const row = db.prepare(`
      SELECT file_path, status FROM backups WHERE id = ? AND user_id = ?
    `).get(id, userId) as { file_path: string | null; status: string } | undefined;

    if (!row) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Backup not found' } });
      return;
    }

    if (row.status !== 'completed') {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Backup not completed' } });
      return;
    }

    if (!row.file_path || !fs.existsSync(row.file_path)) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Backup file not found' } });
      return;
    }

    const fileName = path.basename(row.file_path);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', fs.statSync(row.file_path).size);
    const fileStream = fs.createReadStream(row.file_path);
    fileStream.pipe(res);
  } catch (err) {
    console.error('[backups/download]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to download backup' } });
  }
});

// GET /api/backups/projects/:projectId - list backups for specific project
router.get('/backups/projects/:projectId', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const { projectId } = req.params;
    const limit = Math.min(parseInt(String(req.query.limit ?? '50'), 10) || 50, 100);

    const rows = db.prepare(`
      SELECT id, user_id AS userId, project_id AS projectId, file_path AS filePath,
             file_size_bytes AS fileSizeBytes, backup_type AS backupType, status,
             error_message AS errorMessage, created_at AS createdAt
      FROM backups WHERE user_id = ? AND project_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `).all(userId, projectId, limit);

    res.json({ backups: rows });
  } catch (err) {
    console.error('[backups/list-project]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to list project backups' } });
  }
});

// POST /api/backups/projects/:projectId - create manual backup
router.post('/backups/projects/:projectId', async (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const { projectId } = req.params;
    const projectsRoot = process.env.OD_DATA_DIR
      ? path.join(process.env.OD_DATA_DIR, 'projects')
      : path.join(process.cwd(), '.od', 'projects');

    const id = `bkp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();

    // Insert pending record
    db.prepare(`
      INSERT INTO backups (id, user_id, project_id, status, created_at, backup_type)
      VALUES (?, ?, ?, 'pending', ?, 'manual')
    `).run(id, userId, projectId, now);

    try {
      const projectDir = resolveProjectDir(projectsRoot, projectId);
      const { readdir, readFile } = await import('node:fs/promises');
      const entries = await readdir(projectDir, { withFileTypes: true });
      const zip = new JSZip();

      // Add a manifest
      const manifest = {
        projectId,
        createdAt: new Date(now).toISOString(),
        files: [] as string[],
      };

      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(projectDir, entry.name);
        if (entry.isFile()) {
          const buf = await readFile(full);
          zip.file(entry.name, buf, { binary: true });
          manifest.files.push(entry.name);
        } else if (entry.isDirectory()) {
          const subEntries = await readdir(full, { withFileTypes: true });
          for (const sub of subEntries) {
            if (sub.name.startsWith('.')) continue;
            const subFull = path.join(full, sub.name);
            if (sub.isFile()) {
              const buf = await readFile(subFull);
              zip.file(`${entry.name}/${sub.name}`, buf, { binary: true });
              manifest.files.push(`${entry.name}/${sub.name}`);
            }
          }
        }
      }

      zip.file('backup-manifest.json', JSON.stringify(manifest, null, 2));

      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      const backupDir = path.join(process.env.OD_DATA_DIR ?? path.join(process.cwd(), '.od'), 'backups', userId);
      const { mkdir } = await import('node:fs/promises');
      await mkdir(backupDir, { recursive: true });
      const fileName = `${projectId}_${now}.zip`;
      const filePath = path.join(backupDir, fileName);
      fs.writeFileSync(filePath, buffer);

      const sizeBytes = buffer.length;
      db.prepare(`
        UPDATE backups SET file_path = ?, file_size_bytes = ?, status = 'completed'
        WHERE id = ?
      `).run(filePath, sizeBytes, id);

      // Audit log for successful backup creation
      const actorEmail = getUserEmail(db, userId);
      createBackupAuditLog(db, {
        actorId: userId,
        actorEmail,
        action: 'backup.create',
        targetType: 'backup',
        targetId: id,
        metadata: {
          projectId,
          fileSizeBytes: sizeBytes,
          status: 'completed',
        },
        ipAddress: getClientIp(req),
      });

      res.status(201).json({
        id,
        userId,
        projectId,
        filePath,
        fileSizeBytes: sizeBytes,
        backupType: 'manual',
        status: 'completed',
        errorMessage: null,
        createdAt: now,
      });
    } catch (backupErr) {
      const errorMsg = backupErr instanceof Error ? backupErr.message : String(backupErr);
      db.prepare(`
        UPDATE backups SET status = 'failed', error_message = ? WHERE id = ?
      `).run(errorMsg, id);
      res.status(500).json({ error: { code: 'BACKUP_FAILED', message: errorMsg } });
    }
  } catch (err) {
    console.error('[backups/create]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create backup' } });
  }
});

// POST /api/backups/:id/restore - restore from backup
router.post('/backups/:id/restore', async (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const { id } = req.params;

    const backup = db.prepare(
      `SELECT * FROM backups WHERE id = ? AND user_id = ?`
    ).get(id, userId) as Record<string, unknown> | undefined;
    if (!backup) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Backup not found' } });
      return;
    }

    if (backup.status !== 'completed') {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Backup not completed' } });
      return;
    }

    const filePath = backup.file_path as string;
    if (!filePath) {
      res.status(400).json({ error: { code: 'NO_FILE', message: 'Backup file not available' } });
      return;
    }

    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Backup file not found' } });
      return;
    }

    const projectId = backup.project_id as string;
    const projectsRoot = process.env.OD_DATA_DIR
      ? path.join(process.env.OD_DATA_DIR, 'projects')
      : path.join(process.cwd(), '.od', 'projects');
    const projectDir = path.join(projectsRoot, projectId);

    // Remove existing project content
    if (fs.existsSync(projectDir)) {
      fs.rmSync(projectDir, { recursive: true, force: true });
    }
    fs.mkdirSync(projectDir, { recursive: true });

    // Extract zip
    const buf = fs.readFileSync(filePath);
    const zip = await JSZip.loadAsync(buf);
    const entries = Object.keys(zip.files);
    let filesRestored = 0;
    for (const entryName of entries) {
      const zipEntry = zip.files[entryName];
      if (zipEntry.dir) continue;
      if (entryName === 'backup-manifest.json') continue;

      // Guard against ZIP path traversal: reject any entry whose resolved
      // path would escape the project directory. Normalized forward slashes
      // and no leading slash prevents `../../../etc/passwd` or absolute paths.
      const normalizedName = entryName.replace(/\\/g, '/').replace(/^\//, '');
      const sanitizedName = normalizedName.split('/').map((s) => s.replace(/\0/g, '')).join('/');
      if (!sanitizedName || sanitizedName.includes('..')) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid entry name in backup archive' } });
        return;
      }
      const outPath = path.resolve(projectDir, sanitizedName);
      if (!outPath.startsWith(projectDir + path.sep) && outPath !== projectDir) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Backup archive contains paths outside project directory' } });
        return;
      }

      const content = await zipEntry.async('nodebuffer');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, content);
      filesRestored++;
    }

    // Audit log for successful restore
    const actorEmail = getUserEmail(db, userId);
    createBackupAuditLog(db, {
      actorId: userId,
      actorEmail,
      action: 'backup.restore',
      targetType: 'backup',
      targetId: id,
      metadata: {
        projectId,
        filesRestored,
        backupId: id,
      },
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Backup restored successfully', projectId, filesRestored });
  } catch (err) {
    console.error('[backups/restore]', err);
    res.status(500).json({ error: { code: 'RESTORE_FAILED', message: String(err) } });
  }
});

// DELETE /api/backups/:id
router.delete('/backups/:id', async (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const { id } = req.params;

    const backup = db.prepare(
      `SELECT file_path FROM backups WHERE id = ? AND user_id = ?`
    ).get(id, userId) as { file_path: string | null } | undefined;
    if (!backup) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Backup not found' } });
      return;
    }

    if (backup.file_path && fs.existsSync(backup.file_path)) {
      try {
        fs.unlinkSync(backup.file_path);
      } catch { /* ignore file deletion errors */ }
    }

    const actorEmail = getUserEmail(db, userId);
    createBackupAuditLog(db, {
      actorId: userId,
      actorEmail,
      action: 'backup.delete',
      targetType: 'backup',
      targetId: id,
      metadata: {
        projectId: backup.project_id,
        deletedBy: actorEmail,
      },
      ipAddress: getClientIp(req),
    });

    db.prepare(`DELETE FROM backups WHERE id = ? AND user_id = ?`).run(id, userId);
    res.json({ message: 'Backup deleted successfully' });
  } catch (err) {
    console.error('[backups/delete]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete backup' } });
  }
});

// GET /api/backup-schedule - get backup schedule
router.get('/backup-schedule', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const row = db.prepare(`
      SELECT id, user_id AS userId, schedule_type AS scheduleType, enabled,
             last_run_at AS lastRunAt, next_run_at AS nextRunAt, created_at AS createdAt
      FROM backup_schedules WHERE user_id = ?
    `).get(userId) as {
      id: string;
      userId: string;
      scheduleType: string;
      enabled: number;
      lastRunAt: number | null;
      nextRunAt: number | null;
      createdAt: number;
    } | undefined;

    if (!row) {
      res.json(null);
      return;
    }
    res.json({
      id: row.id,
      userId: row.userId,
      scheduleType: row.scheduleType === 'none' ? 'off' : row.scheduleType,
      enabled: !!row.enabled,
      lastRunAt: row.lastRunAt,
      nextRunAt: row.nextRunAt,
      createdAt: row.createdAt,
    });
  } catch (err) {
    console.error('[backup-schedule/get]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to get schedule' } });
  }
});

// PUT /api/backup-schedule - update backup schedule
router.put('/backup-schedule', (req: Request, res: Response) => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }

  try {
    const db = getDb(req);
    const { scheduleType = 'off' } = req.body as { scheduleType?: string };

    const validTypes = ['off', 'daily', 'weekly', 'monthly'];
    if (!validTypes.includes(scheduleType)) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid schedule type. Must be: daily, weekly, monthly, or off' } });
      return;
    }

    const now = Date.now();
    const internalType = scheduleType === 'off' ? 'none' : scheduleType;
    const nextRunAt = scheduleType === 'off' ? null : calculateNextRun(scheduleType, now);

    const existing = db.prepare(`SELECT id FROM backup_schedules WHERE user_id = ?`).get(userId) as { id: string } | undefined;

    if (existing) {
      db.prepare(`
        UPDATE backup_schedules SET schedule_type = ?, enabled = ?, next_run_at = ?
        WHERE user_id = ?
      `).run(internalType, scheduleType === 'off' ? 0 : 1, nextRunAt, userId);
    } else {
      const id = `bs_${Date.now().toString(36)}`;
      db.prepare(`
        INSERT INTO backup_schedules (id, user_id, schedule_type, enabled, next_run_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id, userId, internalType, scheduleType === 'off' ? 0 : 1, nextRunAt, now);
    }

    const row = db.prepare(`
      SELECT id, user_id AS userId, schedule_type AS scheduleType, enabled,
             last_run_at AS lastRunAt, next_run_at AS nextRunAt, created_at AS createdAt
      FROM backup_schedules WHERE user_id = ?
    `).get(userId) as {
      id: string;
      userId: string;
      scheduleType: string;
      enabled: number;
      lastRunAt: number | null;
      nextRunAt: number | null;
      createdAt: number;
    };

    res.json({
      id: row.id,
      userId: row.userId,
      scheduleType: row.scheduleType === 'none' ? 'off' : row.scheduleType,
      enabled: !!row.enabled,
      lastRunAt: row.lastRunAt,
      nextRunAt: row.nextRunAt,
      createdAt: row.createdAt,
    });
  } catch (err) {
    console.error('[backup-schedule/update]', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update schedule' } });
  }
});

function calculateNextRun(type: string, fromTime: number): number {
  const date = new Date(fromTime);
  switch (type) {
    case 'daily':
      date.setDate(date.getDate() + 1);
      date.setHours(2, 0, 0, 0);
      break;
    case 'weekly':
      date.setDate(date.getDate() + 7);
      date.setHours(2, 0, 0, 0);
      break;
    case 'monthly':
      date.setMonth(date.getMonth() + 1);
      date.setDate(1);
      date.setHours(2, 0, 0, 0);
      break;
    default:
      return 0;
  }
  return date.getTime();
}

export function buildBackupRouter(_db: SqliteDb): ReturnType<typeof express.Router> {
  return router;
}
