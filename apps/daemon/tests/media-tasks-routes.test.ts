import type http from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { hashToken } from '../src/auth.js';
import { closeDatabase, createSession, createUser, insertProject, openDatabase } from '../src/db.js';
import { insertMediaTask } from '../src/media-tasks.js';
import { startServer } from '../src/server.js';

describe('media task route recovery', () => {
  let server: http.Server | null = null;

  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolve) => server?.close(() => resolve()));
      server = null;
    }
    closeDatabase();
  });

  it('recovers a pre-restart running task so wait returns interrupted instead of 404', async () => {
    const dataDir = process.env.OD_DATA_DIR;
    const db = openDatabase(process.cwd(), dataDir === undefined ? {} : { dataDir });
    const projectId = `project_${randomUUID()}`;
    const taskId = `task_${randomUUID()}`;
    const userId = `user_${randomUUID()}`;
    const token = `token_${randomUUID()}`;
    const now = Date.now() - 5_000;

    createUser(db, { id: userId, email: `${userId}@x.test`, passwordHash: 'h', displayName: 'Media owner' });
    createSession(db, { id: `session_${randomUUID()}`, userId, tokenHash: hashToken(token), expiresAt: Date.now() + 60_000 });
    insertProject(db, {
      id: projectId,
      userId,
      name: 'Recovered media project',
      createdAt: now,
      updatedAt: now,
    });
    insertMediaTask(db, {
      id: taskId,
      projectId,
      status: 'running',
      surface: 'video',
      model: 'seedance-2',
      progress: ['provider task accepted'],
      startedAt: now,
      updatedAt: now,
    });

    const started = await startServer({ port: 0, returnServer: true }) as {
      url: string;
      server: http.Server;
    };
    server = started.server;

    const response = await fetch(`${started.url}/api/media/tasks/${encodeURIComponent(taskId)}/wait`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ since: 0, timeoutMs: 0 }),
    });
    const body = await response.json() as {
      status?: string;
      progress?: string[];
      error?: { code?: string; message?: string };
    };

    expect(response.status).toBe(200);
    expect(body.status).toBe('interrupted');
    expect(body.progress).toEqual(['provider task accepted']);
    expect(body.error).toMatchObject({
      code: 'DAEMON_RESTART',
      message: 'media task interrupted by daemon restart',
    });

    const otherUserId = `user_${randomUUID()}`;
    const otherToken = `token_${randomUUID()}`;
    createUser(db, { id: otherUserId, email: `${otherUserId}@x.test`, passwordHash: 'h', displayName: 'Other' });
    createSession(db, { id: `session_${randomUUID()}`, userId: otherUserId, tokenHash: hashToken(otherToken), expiresAt: Date.now() + 60_000 });
    const hidden = await fetch(`${started.url}/api/media/tasks/${encodeURIComponent(taskId)}/wait`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${otherToken}` }, body: JSON.stringify({ timeoutMs: 0 }),
    });
    expect(hidden.status).toBe(404);
  });
});
