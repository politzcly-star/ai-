import type { SqliteDb } from '../../db.js';
import {
  deleteMediaTask,
  getMediaTask,
  insertMediaTask,
  listRecentMediaTasks,
  reconcileMediaTasksOnBoot,
  updateMediaTask,
  type MediaTaskInsert,
  type MediaTaskPatch,
  type MediaTaskRow,
} from '../../media-tasks.js';

export interface MediaTaskStore {
  getMediaTask(taskId: string): MediaTaskRow | null;
  insertMediaTask(input: MediaTaskInsert): MediaTaskRow;
  updateMediaTask(taskId: string, patch: MediaTaskPatch): MediaTaskRow | null;
  deleteMediaTask(taskId: string): void;
  listRecentMediaTasks(options: { terminalTtlMs: number; now?: number }): MediaTaskRow[];
  reconcileMediaTasksOnBoot(options: {
    terminalTtlMs: number;
    now?: number;
  }): { interrupted: number; deleted: number };
}

export function createSqliteMediaTaskStore(db: SqliteDb): MediaTaskStore {
  return {
    getMediaTask: (taskId) => getMediaTask(db, taskId),
    insertMediaTask: (input) => insertMediaTask(db, input),
    updateMediaTask: (taskId, patch) => updateMediaTask(db, taskId, patch),
    deleteMediaTask: (taskId) => deleteMediaTask(db, taskId),
    listRecentMediaTasks: (options) => listRecentMediaTasks(db, options),
    reconcileMediaTasksOnBoot: (options) => reconcileMediaTasksOnBoot(db, options),
  };
}
