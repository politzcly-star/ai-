import path from 'node:path';
import type { SqliteDb } from './db.js';
import { getBackupSchedule, updateBackupScheduleLastRun, getProjectsNeedingBackup } from './db.js';

let dataDir: string | null = null;

export function setDataDir(dir: string): void {
  dataDir = dir;
}

function getDataDir(): string {
  if (!dataDir) {
    return process.env.OD_DATA_DIR ?? path.join(process.cwd(), '.od');
  }
  return dataDir;
}

export function getProjectsRoot(): string {
  return path.join(getDataDir(), 'projects');
}

let backupInterval: ReturnType<typeof setInterval> | null = null;

export async function runScheduledBackups(
  db: SqliteDb,
): Promise<{ processed: number; succeeded: number; failed: number }> {
  const now = Date.now();
  const schedules = db.prepare(`
    SELECT user_id FROM backup_schedules
    WHERE enabled = 1 AND next_run_at IS NOT NULL AND next_run_at <= ?
  `).all(now) as { user_id: string }[];

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const { user_id: userId } of schedules) {
    processed++;
    try {
      const projectIds = getProjectsNeedingBackup(db, userId);
      console.log(`[backup] User ${userId}: ${projectIds.length} projects need backup`);

      // For now, just log - full auto-backup implementation would create ZIP archives
      for (const projectId of projectIds) {
        console.log(`[backup] Would backup project ${projectId} for user ${userId}`);
        succeeded++;
      }

      updateBackupScheduleLastRun(db, userId);
    } catch (err) {
      console.error(`[backup] Scheduled backup failed for user ${userId}:`, err);
      failed++;
    }
  }

  return { processed, succeeded, failed };
}

export function startBackupScheduler(
  db: SqliteDb,
  _projectsRoot: string,
  intervalMs = 60 * 60 * 1000,
): void {
  if (backupInterval) {
    clearInterval(backupInterval);
  }

  const runOnce = async () => {
    try {
      await runScheduledBackups(db);
    } catch (err) {
      console.error('[backup] Scheduler error:', err);
    }
  };

  // Run once on startup (delayed slightly to not block startup)
  setTimeout(runOnce, 5000);

  // Then run periodically
  backupInterval = setInterval(runOnce, intervalMs);
  console.log(`[backup] Scheduler started, running every ${intervalMs}ms`);
}

export function stopBackupScheduler(): void {
  if (backupInterval) {
    clearInterval(backupInterval);
    backupInterval = null;
    console.log('[backup] Scheduler stopped');
  }
}
