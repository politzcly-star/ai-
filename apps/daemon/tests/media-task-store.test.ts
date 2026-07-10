import { beforeEach, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import {
  getMediaTask,
  insertMediaTask,
  migrateMediaTasks,
} from '../src/media-tasks.js';
import { createSqliteMediaTaskStore } from '../src/ai/tasks/media-task-store.js';

function freshDb(): Database.Database {
  const db = new Database(':memory:');
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    INSERT INTO projects (id, name, created_at, updated_at) VALUES ('p1', 'p1', 0, 0);
  `);
  migrateMediaTasks(db);
  return db;
}

describe('sqlite media task store', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = freshDb();
  });

  it('persists insert, get, update, and delete through the existing media task table', () => {
    const store = createSqliteMediaTaskStore(db);

    store.insertMediaTask({
      id: 'task_store_1',
      projectId: 'p1',
      status: 'queued',
      surface: 'video',
      model: 'seedance-2',
      startedAt: 100,
      createdAt: 100,
      updatedAt: 100,
    });
    expect(getMediaTask(db, 'task_store_1')).toMatchObject({
      id: 'task_store_1',
      projectId: 'p1',
      status: 'queued',
      surface: 'video',
      model: 'seedance-2',
    });

    store.updateMediaTask('task_store_1', {
      status: 'done',
      progress: ['accepted', 'rendered'],
      file: { name: 'clip.mp4', mime: 'video/mp4' },
      endedAt: 200,
      updatedAt: 200,
    });
    expect(store.getMediaTask('task_store_1')).toMatchObject({
      status: 'done',
      progress: ['accepted', 'rendered'],
      file: { name: 'clip.mp4', mime: 'video/mp4' },
      endedAt: 200,
    });

    store.deleteMediaTask('task_store_1');
    expect(getMediaTask(db, 'task_store_1')).toBeNull();
  });

  it('reconciles boot state and lists recent rows using the existing persistence behavior', () => {
    const store = createSqliteMediaTaskStore(db);

    insertMediaTask(db, {
      id: 'running',
      projectId: 'p1',
      status: 'running',
      startedAt: 100,
      updatedAt: 100,
    });
    insertMediaTask(db, {
      id: 'expired',
      projectId: 'p1',
      status: 'failed',
      startedAt: 1_000,
      endedAt: 1_500,
      updatedAt: 1_500,
      error: { message: 'provider failed' },
    });

    expect(store.reconcileMediaTasksOnBoot({ terminalTtlMs: 5_000, now: 10_000 }))
      .toEqual({ interrupted: 1, deleted: 1 });
    expect(store.getMediaTask('running')).toMatchObject({
      status: 'interrupted',
      error: {
        code: 'DAEMON_RESTART',
        message: 'media task interrupted by daemon restart',
      },
    });
    expect(store.getMediaTask('expired')).toBeNull();
    expect(store.listRecentMediaTasks({ terminalTtlMs: 5_000, now: 10_000 }).map((task) => task.id))
      .toEqual(['running']);
  });
});
