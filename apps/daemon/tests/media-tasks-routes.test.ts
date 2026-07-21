import type http from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { hashToken } from '../src/auth.js';
import { closeDatabase, consumePointsTracked, createSession, createUser, getDb, insertProject, openDatabase } from '../src/db.js';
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

  it('fails an unrecoverable pre-restart Video Beta task once without re-submitting or double-refunding', async () => {
    const dataDir = process.env.OD_DATA_DIR;
    const db = openDatabase(process.cwd(), dataDir === undefined ? {} : { dataDir });
    const projectId = `project_${randomUUID()}`;
    const taskId = `task_${randomUUID()}`;
    const userId = `user_${randomUUID()}`;
    const token = `token_${randomUUID()}`;
    const now = Date.now() - 5_000;

    createUser(db, { id: userId, email: `${userId}@x.test`, passwordHash: 'h', displayName: 'Media owner' });
    createSession(db, { id: `session_${randomUUID()}`, userId, tokenHash: hashToken(token), expiresAt: Date.now() + 60_000 });
    db.prepare('UPDATE users SET points_balance = 20 WHERE id = ?').run(userId);
    insertProject(db, {
      id: projectId,
      userId,
      name: 'Recovered media project',
      createdAt: now,
      updatedAt: now,
      metadata: { kind: 'video', videoModel: 'grok-imagine-video', videoAspect: '16:9', videoLength: 5 },
    });
    const consumed = consumePointsTracked(db, userId, 1, 'video beta grok-imagine-video/5s', { mediaTaskId: taskId });
    if (!consumed.ok) throw new Error('expected fixture points to be reserved');
    insertMediaTask(db, {
      id: taskId,
      projectId,
      status: 'running',
      surface: 'video',
      model: 'grok-imagine-video',
      progress: ['provider task accepted'],
      startedAt: now,
      updatedAt: now,
      // The existing renderer never persists a provider request_id before a
      // crash, so this task is deliberately unrecoverable: boot must fail it
      // safely instead of making a second Provider submission.
      metadata: {
        clientRequestId: 'video:restart-0001',
        billing: { state: 'reserved', points: 1, consumeTxId: consumed.txId, userId },
        videoBeta: {
          providerId: 'grok', modelId: 'grok-imagine-video', resolution: '720p',
          durationSec: 5, expectedProviderCostUsd: 0.35,
        },
      },
    });

    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as {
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
    expect(body.status).toBe('failed');
    expect(body.progress).toEqual(['provider task accepted']);
    expect(body.error).toMatchObject({
      code: 'DAEMON_RESTART',
      message: 'media task interrupted by daemon restart',
    });
    expect(body).toMatchObject({ billing: { state: 'refunded', points: 1 } });
    expect(generator).not.toHaveBeenCalled();
    expect(Number((getDb().prepare("SELECT COUNT(*) AS count FROM point_transactions WHERE user_id = ? AND kind = 'refund'").get(userId) as { count: number }).count)).toBe(1);

    const refreshed = await fetch(`${started.url}/api/projects/${encodeURIComponent(projectId)}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    await expect(refreshed.json()).resolves.toMatchObject({
      project: { metadata: { videoGeneration: { status: 'failed', taskId } } },
    });

    const otherUserId = `user_${randomUUID()}`;
    const otherToken = `token_${randomUUID()}`;
    createUser(db, { id: otherUserId, email: `${otherUserId}@x.test`, passwordHash: 'h', displayName: 'Other' });
    createSession(db, { id: `session_${randomUUID()}`, userId: otherUserId, tokenHash: hashToken(otherToken), expiresAt: Date.now() + 60_000 });
    const hidden = await fetch(`${started.url}/api/media/tasks/${encodeURIComponent(taskId)}/wait`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${otherToken}` }, body: JSON.stringify({ timeoutMs: 0 }),
    });
    expect(hidden.status).toBe(404);

    await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = null;
    closeDatabase();

    const restarted = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as {
      url: string;
      server: http.Server;
    };
    server = restarted.server;
    const duplicateResponses = await Promise.all([
      fetch(`${restarted.url}/api/projects/${encodeURIComponent(projectId)}/media/generate`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ surface: 'video', model: 'grok-imagine-video', resolution: '720p', prompt: 'A blue geometric product reveal.', aspect: '16:9', length: 5, clientRequestId: 'video:restart-0001' }),
      }),
      fetch(`${restarted.url}/api/projects/${encodeURIComponent(projectId)}/media/generate`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ surface: 'video', model: 'grok-imagine-video', resolution: '720p', prompt: 'A blue geometric product reveal.', aspect: '16:9', length: 5, clientRequestId: 'video:restart-0001' }),
      }),
    ]);
    expect(duplicateResponses.map((response) => response.status)).toEqual([202, 202]);
    await expect(Promise.all(duplicateResponses.map((response) => response.json()))).resolves.toEqual([
      expect.objectContaining({ taskId, status: 'failed' }),
      expect.objectContaining({ taskId, status: 'failed' }),
    ]);
    expect(generator).not.toHaveBeenCalled();
    expect(Number((getDb().prepare("SELECT COUNT(*) AS count FROM point_transactions WHERE user_id = ? AND kind = 'refund'").get(userId) as { count: number }).count)).toBe(1);
  });
});
