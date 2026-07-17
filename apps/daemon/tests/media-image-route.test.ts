import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { hashToken } from '../src/auth.js';
import {
  closeDatabase,
  consumePointsTracked,
  createSession,
  createUser,
  getDb,
  insertProject,
  openDatabase,
} from '../src/db.js';
import { writeConfig } from '../src/media-config.js';
import { insertMediaTask } from '../src/media-tasks.js';
import { startServer } from '../src/server.js';

type Started = { url: string; server: http.Server };
type Seed = { projectId: string; token: string; userId: string };

describe('gpt-image-2 route contract', () => {
  let server: http.Server | null = null;

  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolve) => server?.close(() => resolve()));
      server = null;
    }
    closeDatabase();
    const dataDir = process.env.OD_DATA_DIR;
    if (dataDir) await rm(path.join(dataDir, 'media-config.json'), { force: true });
  });

  function seedImageProject(balance = 100): Seed {
    const db = getDb();
    const userId = `usr_${randomUUID()}`;
    const projectId = `project_${randomUUID()}`;
    const token = `token_${randomUUID()}`;
    const now = Date.now();
    createUser(db, { id: userId, email: `${userId}@x.test`, passwordHash: 'h', displayName: 'Image owner' });
    db.prepare('UPDATE users SET points_balance = ? WHERE id = ?').run(balance, userId);
    createSession(db, { id: `session_${randomUUID()}`, userId, tokenHash: hashToken(token), expiresAt: now + 60_000 });
    insertProject(db, {
      id: projectId,
      userId,
      name: 'Image project',
      createdAt: now,
      updatedAt: now,
      metadata: { kind: 'image', imageModel: 'gpt-image-2', imageAspect: '1:1' },
    });
    return { projectId, token, userId };
  }

  async function configurePrice() {
    await writeConfig(process.cwd(), { pricing: { 'gpt-image-2': { high: { '1K': 15, '2K': 22, '4K': 40 } } } });
  }

  async function postGenerate(started: Started, seed: Seed, body: Record<string, unknown>) {
    return fetch(`${started.url}/api/projects/${encodeURIComponent(seed.projectId)}/media/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${seed.token}` },
      body: JSON.stringify(body),
    });
  }

  function validBody(clientRequestId = 'image:req-0001') {
    return { surface: 'image', model: 'gpt-image-2', aspect: '1:1', sizeTier: '1K', prompt: 'A precise blue geometric product illustration', clientRequestId };
  }

  function balance(userId: string): number {
    return Number((getDb().prepare('SELECT points_balance AS balance FROM users WHERE id = ?').get(userId) as { balance: number }).balance);
  }

  function taskCount(): number {
    return Number((getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks').get() as { count: number }).count);
  }

  function transactionCount(userId: string, kind: string): number {
    return Number((getDb().prepare('SELECT COUNT(*) AS count FROM point_transactions WHERE user_id = ? AND kind = ?').get(userId, kind) as { count: number }).count);
  }

  it('rejects invalid requests before task creation or billing', async () => {
    await configurePrice();
    const generator = vi.fn();
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const seed = seedImageProject();

    const invalidSize = await postGenerate(started, seed, { ...validBody(), sizeTier: '8K' });
    expect(invalidSize.status).toBe(400);
    await expect(invalidSize.json()).resolves.toMatchObject({ error: { code: 'INVALID_SIZE_TIER' } });

    const response = await postGenerate(started, seed, { ...validBody(), clientRequestId: '' });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'INVALID_CLIENT_REQUEST_ID' } });
    expect(taskCount()).toBe(0);
    expect(transactionCount(seed.userId, 'consume')).toBe(0);
    expect(balance(seed.userId)).toBe(100);
    expect(generator).not.toHaveBeenCalled();
  });

  it('fails closed when price is absent without calling or charging the provider', async () => {
    const generator = vi.fn();
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const seed = seedImageProject();

    const response = await postGenerate(started, seed, validBody());

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'MEDIA_PRICE_NOT_CONFIGURED' } });
    expect(taskCount()).toBe(0);
    expect(transactionCount(seed.userId, 'consume')).toBe(0);
    expect(generator).not.toHaveBeenCalled();
  });

  it('deduplicates one request, blocks a concurrent different request, and refunds cancellation once', async () => {
    await configurePrice();
    const generator = vi.fn(({ signal }: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => reject(Object.assign(new Error('cancelled'), { code: 'CANCELLED' })), { once: true });
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const seed = seedImageProject();

    const first = await postGenerate(started, seed, validBody('image:req-0001'));
    const firstBody = await first.json() as { taskId: string; billing?: { state: string; points: number } };
    const duplicate = await postGenerate(started, seed, validBody('image:req-0001'));
    const duplicateBody = await duplicate.json() as { taskId: string };
    const conflict = await postGenerate(started, seed, validBody('image:req-0002'));

    expect(first.status).toBe(202);
    expect(firstBody.billing).toEqual({ state: 'reserved', points: 15, sizeTier: '1K' });
    expect(duplicate.status).toBe(202);
    expect(duplicateBody.taskId).toBe(firstBody.taskId);
    expect(conflict.status).toBe(409);
    await expect(conflict.json()).resolves.toMatchObject({ error: { code: 'MEDIA_TASK_ACTIVE' } });
    expect(generator).toHaveBeenCalledTimes(1);
    expect(transactionCount(seed.userId, 'consume')).toBe(1);
    expect(balance(seed.userId)).toBe(85);

    const cancelled = await fetch(`${started.url}/api/media/tasks/${firstBody.taskId}/cancel`, {
      method: 'POST', headers: { authorization: `Bearer ${seed.token}` },
    });
    expect(cancelled.status).toBe(202);

    let final: { status?: string; billing?: { state?: string }; error?: { code?: string } } = {};
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const waited = await fetch(`${started.url}/api/media/tasks/${firstBody.taskId}/wait`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${seed.token}` },
        body: JSON.stringify({ timeoutMs: 10 }),
      });
      final = await waited.json() as typeof final;
      if (final.status === 'failed') break;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(final).toMatchObject({ status: 'failed', billing: { state: 'refunded' }, error: { code: 'CANCELLED' } });
    expect(balance(seed.userId)).toBe(100);
    expect(transactionCount(seed.userId, 'refund')).toBe(1);
  });

  it('charges the configured 2K price only after a successful provider result and exposes the real file', async () => {
    await configurePrice();
    const generator = vi.fn(async (args: { output?: string; model: string; surface: string }) => ({
      name: args.output ?? 'unexpected.png',
      size: 2048,
      mtime: Date.now(),
      kind: 'file',
      mime: 'image/png',
      model: args.model,
      surface: args.surface,
      providerNote: 'test provider result',
      providerId: 'openai',
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const seed = seedImageProject();

    const response = await postGenerate(started, seed, { ...validBody('image:req-2k01'), aspect: '16:9', sizeTier: '2K' });
    const accepted = await response.json() as { taskId: string; billing?: { points?: number; sizeTier?: string } };
    expect(response.status).toBe(202);
    expect(accepted.billing).toMatchObject({ points: 22, sizeTier: '2K' });

    let final: { status?: string; billing?: { state?: string }; file?: { name?: string; mime?: string } } = {};
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const waited = await fetch(`${started.url}/api/media/tasks/${accepted.taskId}/wait`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${seed.token}` },
        body: JSON.stringify({ timeoutMs: 10 }),
      });
      final = await waited.json() as typeof final;
      if (final.status === 'done') break;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(final).toMatchObject({
      status: 'done',
      billing: { state: 'charged' },
      file: { name: expect.stringMatching(/^generated-image-[a-f0-9-]+\.png$/), mime: 'image/png' },
    });
    expect(balance(seed.userId)).toBe(78);
    expect(transactionCount(seed.userId, 'consume')).toBe(1);
    expect(transactionCount(seed.userId, 'refund')).toBe(0);
  });

  it('reserves the configured 4K price and passes the explicit tier to the provider', async () => {
    await configurePrice();
    let resolveGeneration: ((value: unknown) => void) | undefined;
    const generator = vi.fn((args: { output?: string; model: string; surface: string; sizeTier?: string }) => new Promise((resolve) => {
      resolveGeneration = () => resolve({
        name: args.output ?? 'unexpected.png', size: 4096, mtime: Date.now(), kind: 'file', mime: 'image/png',
        model: args.model, surface: args.surface, providerNote: 'test provider result', providerId: 'openai',
      });
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const seed = seedImageProject();

    const response = await postGenerate(started, seed, { ...validBody('image:req-4k01'), aspect: '16:9', sizeTier: '4K' });
    const accepted = await response.json() as { taskId: string; billing?: { points?: number; sizeTier?: string } };

    expect(response.status).toBe(202);
    expect(accepted.billing).toEqual({ state: 'reserved', points: 40, sizeTier: '4K' });
    expect(generator).toHaveBeenCalledWith(expect.objectContaining({ aspect: '16:9', sizeTier: '4K' }));
    expect(balance(seed.userId)).toBe(60);
    resolveGeneration?.(undefined);
  });

  it('reconciles a reserved task after restart and never refunds it twice', async () => {
    const db = openDatabase(process.cwd(), { dataDir: process.env.OD_DATA_DIR });
    const seed = seedImageProject(50);
    const consumed = consumePointsTracked(db, seed.userId, 15, 'image generation gpt-image-2/1K');
    expect(consumed.ok).toBe(true);
    if (!consumed.ok) return;
    insertMediaTask(db, {
      id: `task_${randomUUID()}`,
      projectId: seed.projectId,
      status: 'running',
      surface: 'image',
      model: 'gpt-image-2',
      metadata: {
        clientRequestId: 'image:restart-0001',
        billing: { state: 'reserved', points: 15, sizeTier: '1K', consumeTxId: consumed.txId, userId: seed.userId },
      },
    });
    expect(balance(seed.userId)).toBe(35);

    let started = await startServer({ port: 0, returnServer: true }) as Started;
    server = started.server;
    expect(balance(seed.userId)).toBe(50);
    expect(transactionCount(seed.userId, 'refund')).toBe(1);

    await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = null;
    closeDatabase();
    started = await startServer({ port: 0, returnServer: true }) as Started;
    server = started.server;
    expect(balance(seed.userId)).toBe(50);
    expect(transactionCount(seed.userId, 'refund')).toBe(1);
  });
});
