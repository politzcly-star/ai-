import type { SqliteDb } from '../../db.js';
import {
  type MediaTaskError,
  type MediaTaskRow,
  type MediaTaskStatus,
} from '../../media-tasks.js';
import { createSqliteMediaTaskStore } from './media-task-store.js';

export const TASK_TTL_AFTER_DONE_MS = 10 * 60 * 1000;
export const MEDIA_TERMINAL_STATUSES: ReadonlySet<MediaTaskStatus> = new Set([
  'done',
  'failed',
  'interrupted',
]);

export interface LiveMediaTask {
  id: string;
  projectId: string;
  status: MediaTaskStatus;
  surface?: string;
  model?: string;
  progress: string[];
  file: unknown | null;
  error: MediaTaskError | null;
  startedAt: number;
  endedAt: number | null;
  waiters: Set<() => void>;
  _gcScheduled?: boolean;
}

const mediaTasks = new Map<string, LiveMediaTask>();

export function hydrateMediaTask(row: MediaTaskRow): LiveMediaTask {
  const task: LiveMediaTask = {
    id: row.id,
    projectId: row.projectId,
    status: row.status,
    surface: row.surface,
    model: row.model,
    progress: Array.isArray(row.progress) ? row.progress.slice() : [],
    file: row.file ?? null,
    error: row.error ?? null,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    waiters: new Set(),
  };
  mediaTasks.set(task.id, task);
  return task;
}

export function getLiveMediaTask(db: SqliteDb, taskId: string): LiveMediaTask | null {
  const cached = mediaTasks.get(taskId);
  if (cached) return cached;
  const row = createSqliteMediaTaskStore(db).getMediaTask(taskId);
  return row ? hydrateMediaTask(row) : null;
}

export function createMediaTask(
  db: SqliteDb,
  taskId: string,
  projectId: string,
  info: { surface?: string; model?: string } = {},
): LiveMediaTask {
  const task: LiveMediaTask = {
    id: taskId,
    projectId,
    status: 'queued',
    surface: info.surface,
    model: info.model,
    progress: [],
    file: null,
    error: null,
    startedAt: Date.now(),
    endedAt: null,
    waiters: new Set(),
  };
  mediaTasks.set(taskId, task);
  createSqliteMediaTaskStore(db).insertMediaTask({
    id: taskId,
    projectId,
    status: task.status,
    surface: task.surface,
    model: task.model,
    progress: task.progress,
    file: task.file,
    error: task.error,
    startedAt: task.startedAt,
    endedAt: task.endedAt,
  });
  return task;
}

export function persistMediaTask(db: SqliteDb, task: LiveMediaTask): void {
  createSqliteMediaTaskStore(db).updateMediaTask(task.id, {
    status: task.status,
    surface: task.surface,
    model: task.model,
    progress: task.progress,
    file: task.file,
    error: task.error,
    startedAt: task.startedAt,
    endedAt: task.endedAt,
  });
}

export function appendTaskProgress(db: SqliteDb, task: LiveMediaTask, line: string): void {
  task.progress.push(line);
  persistMediaTask(db, task);
  notifyTaskWaiters(db, task);
}

export function notifyTaskWaiters(db: SqliteDb, task: LiveMediaTask): void {
  const wakers = Array.from(task.waiters);
  for (const w of wakers) {
    try {
      w();
    } catch {
      // Never let one bad waiter block the rest.
    }
  }
  if (
    MEDIA_TERMINAL_STATUSES.has(task.status) &&
    !task._gcScheduled
  ) {
    task._gcScheduled = true;
    setTimeout(() => {
      if (task.waiters.size === 0) {
        mediaTasks.delete(task.id);
        createSqliteMediaTaskStore(db).deleteMediaTask(task.id);
      }
    }, TASK_TTL_AFTER_DONE_MS).unref?.();
  }
}

export function mediaTaskSnapshot(task: LiveMediaTask, since = 0): Record<string, unknown> {
  const snapshot: Record<string, unknown> = {
    taskId: task.id,
    status: task.status,
    startedAt: task.startedAt,
    endedAt: task.endedAt,
    progress: task.progress.slice(since),
    nextSince: task.progress.length,
  };
  if (task.status === 'done') snapshot.file = task.file;
  if (task.status === 'failed' || task.status === 'interrupted') {
    snapshot.error = task.error;
  }
  return snapshot;
}

export function reconcileMediaTaskRuntimeOnBoot(
  db: SqliteDb,
): { interrupted: number; deleted: number } {
  const store = createSqliteMediaTaskStore(db);
  const mediaReconcile = store.reconcileMediaTasksOnBoot({
    terminalTtlMs: TASK_TTL_AFTER_DONE_MS,
  });
  mediaTasks.clear();
  for (const row of store.listRecentMediaTasks({ terminalTtlMs: TASK_TTL_AFTER_DONE_MS })) {
    hydrateMediaTask(row);
  }
  return mediaReconcile;
}
