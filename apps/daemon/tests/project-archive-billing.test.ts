import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import JSZip from 'jszip';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { hashToken } from '../src/auth.js';
import {
  addPoints,
  closeDatabase,
  createSession,
  createUser,
  getDb,
  insertProject,
  upsertAiConfig,
} from '../src/db.js';
import { startServer } from '../src/server.js';

type TestContext = {
  authHeader: string;
  projectId: string;
  userId: string;
};

function compactId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function consumeTransactions(userId: string) {
  return getDb()
    .prepare(
      `SELECT kind, amount, description
         FROM point_transactions
        WHERE user_id = ? AND kind = 'consume'
        ORDER BY created_at ASC`,
    )
    .all(userId) as Array<{
      kind: string;
      amount: number;
      description: string;
    }>;
}

function userBalance(userId: string): number {
  const row = getDb()
    .prepare(`SELECT points_balance AS pointsBalance FROM users WHERE id = ?`)
    .get(userId) as { pointsBalance: number };
  return row.pointsBalance;
}

async function seedProjectWithUser(pointsBalance: number, costPerCall: number): Promise<TestContext> {
  const db = getDb();
  const userId = compactId('usr_archive_route');
  const projectId = compactId('proj_archive_route');
  const token = compactId('tok_archive_route');
  const now = Date.now();

  createUser(db, {
    id: userId,
    email: `${userId}@x.test`,
    passwordHash: 'h',
    displayName: 'Archive route test',
  });
  addPoints(db, userId, pointsBalance, 'archive route test balance');
  createSession(db, {
    id: compactId('sess_archive_route'),
    userId,
    tokenHash: hashToken(token),
    expiresAt: now + 3_600_000,
  });
  insertProject(db, {
    id: projectId,
    userId,
    name: 'Archive route fixture',
    createdAt: now,
    updatedAt: now,
  });
  upsertAiConfig(db, {
    provider: 'openai',
    baseUrl: null,
    apiKey: null,
    model: 'qwen-plus',
    costPerCall,
    enabled: false,
  });

  const dataDir = process.env.OD_DATA_DIR;
  if (!dataDir) throw new Error('OD_DATA_DIR is required for daemon route tests');
  const projectDir = path.join(dataDir, 'projects', projectId);
  await mkdir(projectDir, { recursive: true });
  await writeFile(path.join(projectDir, 'index.html'), '<!doctype html><title>archive</title>');

  return {
    authHeader: `Bearer ${token}`,
    projectId,
    userId,
  };
}

async function getArchive(baseUrl: string, ctx: TestContext) {
  return await fetch(`${baseUrl}/api/projects/${encodeURIComponent(ctx.projectId)}/archive`, {
    headers: { Authorization: ctx.authHeader },
  });
}

describe('GET /api/projects/:id/archive billing guard', () => {
  let server: http.Server | null = null;
  let baseUrl = '';

  beforeEach(async () => {
    const started = (await startServer({ port: 0, returnServer: true })) as {
      url: string;
      server: http.Server;
    };
    baseUrl = started.url;
    server = started.server;
  });

  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolve) => server?.close(() => resolve()));
      server = null;
    }
    closeDatabase();
  });

  it('returns a zip and records one consume transaction when points are sufficient', async () => {
    const cost = 4;
    const ctx = await seedProjectWithUser(10, cost);

    const response = await getArchive(baseUrl, ctx);
    const bytes = Buffer.from(await response.arrayBuffer());
    const zip = await JSZip.loadAsync(bytes);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/application\/zip/);
    expect(Object.keys(zip.files)).toContain('index.html');
    expect(await zip.file('index.html')?.async('string')).toBe('<!doctype html><title>archive</title>');

    expect(consumeTransactions(ctx.userId)).toEqual([
      {
        kind: 'consume',
        amount: -cost,
        description: 'archive project',
      },
    ]);
    expect(userBalance(ctx.userId)).toBe(6);
  });

  it('returns 402 and records no consume transaction when points are insufficient', async () => {
    const ctx = await seedProjectWithUser(3, 4);

    const response = await getArchive(baseUrl, ctx);
    const body = (await response.json()) as { error?: { code?: string } };

    expect(response.status).toBe(402);
    expect(body.error?.code).toBe('INSUFFICIENT_POINTS');
    expect(consumeTransactions(ctx.userId)).toEqual([]);
    expect(userBalance(ctx.userId)).toBe(3);
  });
});
