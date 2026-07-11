import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

const pptAgentMock = vi.hoisted(() => ({
  createPptAgentDelivery: vi.fn(),
}));

vi.mock('../src/ppt-agent.js', () => pptAgentMock);

type TestContext = {
  authHeader: string;
  projectId: string;
  userId: string;
};

function compactId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function projectFiles(projectId: string): string[] {
  const dataDir = process.env.OD_DATA_DIR;
  if (!dataDir) throw new Error('OD_DATA_DIR is required for daemon route tests');
  const dir = path.join(dataDir, 'projects', projectId);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).sort();
}

function consumeTransactions(userId: string) {
  return getDb()
    .prepare(
      `SELECT kind, amount, description, metadata_json AS metadataJson
         FROM point_transactions
        WHERE user_id = ? AND kind = 'consume'
        ORDER BY created_at ASC`,
    )
    .all(userId) as Array<{
      kind: string;
      amount: number;
      description: string;
      metadataJson: string | null;
    }>;
}

function userBalance(userId: string): number {
  const row = getDb()
    .prepare(`SELECT points_balance AS pointsBalance FROM users WHERE id = ?`)
    .get(userId) as { pointsBalance: number };
  return row.pointsBalance;
}

function seedProjectWithUser(pointsBalance: number): TestContext {
  const db = getDb();
  const userId = compactId('usr_ppt_route');
  const projectId = compactId('proj_ppt_route');
  const token = compactId('tok_ppt_route');
  const now = Date.now();

  createUser(db, {
    id: userId,
    email: `${userId}@x.test`,
    passwordHash: 'h',
    displayName: 'PPT route test',
  });
  addPoints(db, userId, pointsBalance, 'ppt route test balance');
  createSession(db, {
    id: compactId('sess_ppt_route'),
    userId,
    tokenHash: hashToken(token),
    expiresAt: now + 3_600_000,
  });
  insertProject(db, {
    id: projectId,
    userId,
    name: 'PPT route fixture',
    createdAt: now,
    updatedAt: now,
  });

  return {
    authHeader: `Bearer ${token}`,
    projectId,
    userId,
  };
}

function seedAiConfig(costPerCall = 7): void {
  upsertAiConfig(getDb(), {
    provider: 'openai',
    baseUrl: null,
    apiKey: null,
    model: 'qwen-plus',
    costPerCall,
    enabled: false,
  });
}

function mockDelivery(baseFileName = 'route-test-deck') {
  return {
    baseFileName,
    pptxBuffer: Buffer.from('stub pptx bytes'),
    previewHtml: '<!doctype html><title>stub preview</title>',
    message: 'stub deck generated',
    checks: { slideCount: 3 },
    spec: { language: 'en-US' },
    responseLanguage: 'en-US',
    modelEnhanced: false,
  };
}

async function postPptAgent(baseUrl: string, ctx: Pick<TestContext, 'projectId'> & Partial<Pick<TestContext, 'authHeader'>>) {
  return await fetch(`${baseUrl}/api/projects/${encodeURIComponent(ctx.projectId)}/ppt-agent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(ctx.authHeader ? { Authorization: ctx.authHeader } : {}),
    },
    body: JSON.stringify({ prompt: 'Create a short route guard deck.' }),
  });
}

describe('POST /api/projects/:id/ppt-agent route guards', () => {
  let server: http.Server | null = null;
  let baseUrl = '';

  beforeEach(async () => {
    pptAgentMock.createPptAgentDelivery.mockReset();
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

  it('returns 401 without authentication before generation', async () => {
    const ctx = seedProjectWithUser(20);

    const response = await postPptAgent(baseUrl, { projectId: ctx.projectId });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
    expect(pptAgentMock.createPptAgentDelivery).not.toHaveBeenCalled();
  });

  it('returns 404 for a project owned by another user', async () => {
    const owner = seedProjectWithUser(20);
    const otherUser = seedProjectWithUser(20);

    const response = await postPptAgent(baseUrl, {
      projectId: owner.projectId,
      authHeader: otherUser.authHeader,
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'project not found' });
    expect(pptAgentMock.createPptAgentDelivery).not.toHaveBeenCalled();
  });

  it('returns 404 for a nonexistent project', async () => {
    const ctx = seedProjectWithUser(20);

    const response = await postPptAgent(baseUrl, {
      projectId: compactId('proj_ppt_missing'),
      authHeader: ctx.authHeader,
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'project not found' });
    expect(pptAgentMock.createPptAgentDelivery).not.toHaveBeenCalled();
  });

  it('saves PPTX and preview files and records one consume transaction when points are sufficient', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());

    const response = await postPptAgent(baseUrl, ctx);
    const body = (await response.json()) as {
      ok?: boolean;
      files?: { pptx?: { name?: string }; preview?: { name?: string } };
      slideCount?: number;
    };

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.slideCount).toBe(3);
    expect(body.files?.pptx?.name).toBe('route-test-deck.pptx');
    expect(body.files?.preview?.name).toBe('route-test-deck-preview.html');
    expect(projectFiles(ctx.projectId)).toEqual([
      'route-test-deck-preview.html',
      'route-test-deck.pptx',
    ]);

    const consumes = consumeTransactions(ctx.userId);
    expect(consumes).toHaveLength(1);
    expect(consumes[0]).toMatchObject({
      kind: 'consume',
      amount: -7,
      description: 'ppt agent deck',
    });
    expect(JSON.parse(consumes[0]!.metadataJson ?? '{}')).toMatchObject({
      surface: 'ppt-agent',
      projectId: ctx.projectId,
      pptxFile: 'route-test-deck.pptx',
      previewFile: 'route-test-deck-preview.html',
      slideCount: 3,
      language: 'en-US',
    });
    expect(userBalance(ctx.userId)).toBe(13);
  });

  it('returns insufficient points without generating, writing files, or charging', async () => {
    const ctx = seedProjectWithUser(3);
    seedAiConfig(7);

    const response = await postPptAgent(baseUrl, ctx);
    const body = (await response.json()) as { error?: { code?: string } };

    expect(response.status).toBe(402);
    expect(body.error?.code).toBe('INSUFFICIENT_POINTS');
    expect(pptAgentMock.createPptAgentDelivery).not.toHaveBeenCalled();
    expect(projectFiles(ctx.projectId)).toEqual([]);
    expect(consumeTransactions(ctx.userId)).toEqual([]);
    expect(userBalance(ctx.userId)).toBe(3);
  });

  it('returns generation errors without writing files or charging', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockRejectedValueOnce(new Error('planner exploded'));

    const response = await postPptAgent(baseUrl, ctx);
    const body = (await response.json()) as { error?: { code?: string } };

    expect(response.status).toBe(500);
    expect(body.error?.code).toBe('PPT_GENERATION_FAILED');
    expect(projectFiles(ctx.projectId)).toEqual([]);
    expect(consumeTransactions(ctx.userId)).toEqual([]);
    expect(userBalance(ctx.userId)).toBe(20);
  });

  it('cleans up written files and leaves no charge when post-write consume fails', async () => {
    const ctx = seedProjectWithUser(7);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockImplementationOnce(async () => {
      getDb().prepare(`UPDATE users SET points_balance = 0 WHERE id = ?`).run(ctx.userId);
      return mockDelivery('consume-race-deck');
    });

    const response = await postPptAgent(baseUrl, ctx);
    const body = (await response.json()) as { error?: { code?: string } };

    expect(response.status).toBe(402);
    expect(body.error?.code).toBe('INSUFFICIENT_POINTS');
    expect(projectFiles(ctx.projectId)).toEqual([]);
    expect(consumeTransactions(ctx.userId)).toEqual([]);
    expect(userBalance(ctx.userId)).toBe(0);
  });

  it('returns incomplete AI config without generating, writing files, or charging', async () => {
    const ctx = seedProjectWithUser(20);
    upsertAiConfig(getDb(), {
      provider: 'openai',
      baseUrl: 'https://example.invalid/v1',
      apiKey: null,
      model: 'qwen-plus',
      costPerCall: 7,
      enabled: true,
    });

    const response = await postPptAgent(baseUrl, ctx);
    const body = (await response.json()) as { error?: { code?: string } };

    expect(response.status).toBe(503);
    expect(body.error?.code).toBe('SERVICE_UNAVAILABLE');
    expect(pptAgentMock.createPptAgentDelivery).not.toHaveBeenCalled();
    expect(projectFiles(ctx.projectId)).toEqual([]);
    expect(consumeTransactions(ctx.userId)).toEqual([]);
    expect(userBalance(ctx.userId)).toBe(20);
  });
});
