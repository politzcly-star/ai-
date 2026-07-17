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
  createPptAgentRevisionDelivery: vi.fn(),
}));
const textProviderMock = vi.hoisted(() => ({
  generateAiText: vi.fn(),
  AiTextError: class AiTextError extends Error {
    constructor(message: string, public status = 500, public retryable = false) {
      super(message);
      this.name = 'AiTextError';
    }
  },
}));

vi.mock('../src/ppt-agent.js', () => pptAgentMock);
vi.mock('../src/ai/providers/text-provider.js', () => textProviderMock);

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

function artifactVersions(projectId: string, artifactId: string) {
  return getDb()
    .prepare(`SELECT id, version_number AS versionNumber, snapshot_json AS snapshotJson FROM artifact_versions WHERE project_id = ? AND artifact_id = ? ORDER BY version_number ASC`)
    .all(projectId, artifactId) as Array<{ id: string; versionNumber: number; snapshotJson: string }>;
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
    spec: mockSpec(),
    responseLanguage: 'en-US',
    modelEnhanced: false,
  };
}

function mockSpec() {
  return {
    title: 'Route test deck',
    language: 'en-US' as const,
    scenario: 'product' as const,
    templatePack: { id: 'product-system' as const, name: 'Product', rhythm: 'clear', proofPattern: 'proof', preferredTypes: ['content' as const] },
    theme: { id: 'enterprise-stable' as const, style: 'stable', primaryColor: '123456', accentColor: '654321', backgroundColor: 'FFFFFF', textColor: '111111', fontFamily: 'Arial' },
    slides: [
      { type: 'cover' as const, title: 'Original cover', subtitle: 'Original cover subtitle', bullets: ['cover point'], speakerNotes: 'cover notes' },
      { type: 'content' as const, title: 'Selected content', subtitle: 'Original selected subtitle', bullets: ['selected point', 'unchanged second'], speakerNotes: 'selected notes', visualIntent: 'original visual' },
      { type: 'closing' as const, title: 'Original closing', subtitle: 'Original closing subtitle', bullets: ['closing point'], speakerNotes: 'closing notes' },
    ],
  };
}

async function postPptAgent(baseUrl: string, ctx: Pick<TestContext, 'projectId'> & Partial<Pick<TestContext, 'authHeader'>>, body: Record<string, unknown> = { prompt: 'Create a short route guard deck.' }) {
  return await fetch(`${baseUrl}/api/projects/${encodeURIComponent(ctx.projectId)}/ppt-agent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(ctx.authHeader ? { Authorization: ctx.authHeader } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function postRevision(baseUrl: string, input: { projectId: string; artifactId: string; authHeader?: string; revisionId?: string; slideId?: string; instruction?: string }) {
  return await fetch(`${baseUrl}/api/projects/${encodeURIComponent(input.projectId)}/ppt-artifacts/${encodeURIComponent(input.artifactId)}/revise`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(input.authHeader ? { Authorization: input.authHeader } : {}) },
    body: JSON.stringify({ revisionId: input.revisionId, slideId: input.slideId, instruction: input.instruction }),
  });
}

async function postRollback(baseUrl: string, input: { projectId: string; artifactId: string; revisionId: string; authHeader?: string }) {
  return await fetch(`${baseUrl}/api/projects/${encodeURIComponent(input.projectId)}/ppt-artifacts/${encodeURIComponent(input.artifactId)}/revisions/${encodeURIComponent(input.revisionId)}/rollback`, {
    method: 'POST',
    headers: input.authHeader ? { Authorization: input.authHeader } : {},
  });
}

describe('POST /api/projects/:id/ppt-agent route guards', () => {
  let server: http.Server | null = null;
  let baseUrl = '';

  beforeEach(async () => {
    pptAgentMock.createPptAgentDelivery.mockReset();
    pptAgentMock.createPptAgentRevisionDelivery.mockReset();
    textProviderMock.generateAiText.mockReset();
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

  it('rejects unavailable and unknown visual systems before generation', async () => {
    const ctx = seedProjectWithUser(20);
    for (const visualSystemId of ['playful-consumer', 'unknown-style']) {
      const response = await postPptAgent(baseUrl, ctx, { prompt: 'Create a ten-page PPT.', visualSystemId });
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: { code: 'BAD_REQUEST', message: expect.stringContaining('Unsupported visualSystemId') } });
    }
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
      artifact?: { id?: string; revisionId?: string };
    };

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.slideCount).toBe(3);
    expect(body.files?.pptx?.name).toBe('route-test-deck.pptx');
    expect(body.files?.preview?.name).toBe('route-test-deck-preview.html');
    expect(body.artifact?.id).toMatch(/^ppt_/);
    expect(body.artifact?.revisionId).toMatch(/^av_/);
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
    const revisions = artifactVersions(ctx.projectId, body.artifact!.id!);
    expect(revisions).toHaveLength(1);
    expect(JSON.parse(revisions[0]!.snapshotJson)).toMatchObject({
      artifactId: body.artifact!.id,
      pptxFile: 'route-test-deck.pptx',
      previewFile: 'route-test-deck-preview.html',
      slideIds: [`${body.artifact!.id}:slide:1`, `${body.artifact!.id}:slide:2`, `${body.artifact!.id}:slide:3`],
    });
  });

  it('gives the configured provider 10 minutes for initial PPT generation', async () => {
    const ctx = seedProjectWithUser(20);
    upsertAiConfig(getDb(), {
      provider: 'openai', baseUrl: 'https://example.invalid/v1', apiKey: 'test-generation-key', model: 'generation-model', costPerCall: 7, enabled: true,
    });
    textProviderMock.generateAiText.mockResolvedValueOnce('{}');
    pptAgentMock.createPptAgentDelivery.mockImplementationOnce(async ({ planner }: { planner?: (input: { systemPrompt: string; userPrompt: string }) => Promise<string> }) => {
      expect(planner).toBeTypeOf('function');
      await planner!({ systemPrompt: 'generation system prompt', userPrompt: 'generation user prompt' });
      return mockDelivery();
    });

    const response = await postPptAgent(baseUrl, ctx);

    expect(response.status).toBe(200);
    expect(textProviderMock.generateAiText).toHaveBeenCalledOnce();
    expect(textProviderMock.generateAiText).toHaveBeenCalledWith({
      config: { provider: 'openai', baseUrl: 'https://example.invalid/v1', apiKey: 'test-generation-key', model: 'generation-model' },
      systemPrompt: 'generation system prompt',
      userPrompt: 'generation user prompt',
      maxTokens: 7000,
      temperature: 0.45,
      timeoutMs: 600_000,
    });
  });

  it('keeps project ownership, validation, and billing guards for revision requests', async () => {
    const owner = seedProjectWithUser(20);
    const other = seedProjectWithUser(20);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());
    const initial = await postPptAgent(baseUrl, owner);
    const artifact = ((await initial.json()) as { artifact: { id: string; revisionId: string } }).artifact;
    const snapshot = JSON.parse(artifactVersions(owner.projectId, artifact.id)[0]!.snapshotJson) as { slideIds: string[] };

    const unauthorized = await postRevision(baseUrl, { projectId: owner.projectId, artifactId: artifact.id, revisionId: artifact.revisionId, slideId: snapshot.slideIds[1]!, instruction: 'Make it clearer.' });
    expect(unauthorized.status).toBe(401);
    const crossOwner = await postRevision(baseUrl, { projectId: owner.projectId, artifactId: artifact.id, authHeader: other.authHeader, revisionId: artifact.revisionId, slideId: snapshot.slideIds[1]!, instruction: 'Make it clearer.' });
    expect(crossOwner.status).toBe(404);
    const missingProject = await postRevision(baseUrl, { projectId: compactId('missing'), artifactId: artifact.id, authHeader: owner.authHeader, revisionId: artifact.revisionId, slideId: snapshot.slideIds[1]!, instruction: 'Make it clearer.' });
    expect(missingProject.status).toBe(404);
    const malformed = await postRevision(baseUrl, { projectId: owner.projectId, artifactId: artifact.id, authHeader: owner.authHeader, revisionId: artifact.revisionId, slideId: snapshot.slideIds[1]! });
    expect(malformed.status).toBe(400);
    expect(pptAgentMock.createPptAgentRevisionDelivery).not.toHaveBeenCalled();
  });

  it('revises one slide, persists a fresh snapshot, and charges one complete-generation cost', async () => {
    const ctx = seedProjectWithUser(30);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());
    const initial = await postPptAgent(baseUrl, ctx);
    const artifact = ((await initial.json()) as { artifact: { id: string; revisionId: string } }).artifact;
    const originalSnapshot = JSON.parse(artifactVersions(ctx.projectId, artifact.id)[0]!.snapshotJson) as { slideIds: string[]; spec: { slides: unknown[] } };
    pptAgentMock.createPptAgentRevisionDelivery.mockImplementationOnce(async ({ spec }: { spec: ReturnType<typeof mockSpec> }) => ({ ...mockDelivery('revised-deck'), spec }));

    const response = await postRevision(baseUrl, { projectId: ctx.projectId, artifactId: artifact.id, authHeader: ctx.authHeader, revisionId: artifact.revisionId, slideId: originalSnapshot.slideIds[1]!, instruction: 'Emphasize the practical next action.' });
    const body = (await response.json()) as { artifact: { revisionId: string }; files: { pptx: { name: string }; preview: { name: string } } };

    expect(response.status).toBe(200);
    expect(body.files.pptx.name).toBe('revised-deck.pptx');
    expect(body.files.preview.name).toBe('revised-deck-preview.html');
    expect(consumeTransactions(ctx.userId)).toHaveLength(2);
    expect(userBalance(ctx.userId)).toBe(16);
    const revisions = artifactVersions(ctx.projectId, artifact.id);
    expect(revisions).toHaveLength(2);
    const revisedSnapshot = JSON.parse(revisions[1]!.snapshotJson) as { slideIds: string[]; spec: { slides: unknown[] } };
    expect(revisedSnapshot.slideIds).toEqual(originalSnapshot.slideIds);
    expect(revisedSnapshot.spec.slides[0]).toEqual(originalSnapshot.spec.slides[0]);
    expect(revisedSnapshot.spec.slides[2]).toEqual(originalSnapshot.spec.slides[2]);
    expect(revisedSnapshot.spec.slides[1]).not.toEqual(originalSnapshot.spec.slides[1]);
  });

  it('calls the configured text provider to revise only the selected source slide', async () => {
    const ctx = seedProjectWithUser(30);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());
    const initial = await postPptAgent(baseUrl, ctx);
    const artifact = ((await initial.json()) as { artifact: { id: string; revisionId: string } }).artifact;
    const originalSnapshot = JSON.parse(artifactVersions(ctx.projectId, artifact.id)[0]!.snapshotJson) as { slideIds: string[]; spec: { slides: unknown[] } };
    upsertAiConfig(getDb(), {
      provider: 'openai', baseUrl: 'https://example.invalid/v1', apiKey: 'test-revision-key', model: 'revision-model', costPerCall: 7, enabled: true,
    });
    textProviderMock.generateAiText.mockResolvedValueOnce(JSON.stringify({
      type: 'content', title: 'Provider-revised content', subtitle: 'A concrete action', bullets: ['Assign an owner this week'], speakerNotes: 'Provider notes', visualIntent: 'Action plan',
    }));
    pptAgentMock.createPptAgentRevisionDelivery.mockImplementationOnce(async ({ spec }: { spec: ReturnType<typeof mockSpec> }) => ({ ...mockDelivery('provider-revised-deck'), spec }));

    const response = await postRevision(baseUrl, {
      projectId: ctx.projectId, artifactId: artifact.id, authHeader: ctx.authHeader, revisionId: artifact.revisionId,
      slideId: originalSnapshot.slideIds[1]!, instruction: 'Make the next action concrete.',
    });

    expect(response.status).toBe(200);
    expect(textProviderMock.generateAiText).toHaveBeenCalledOnce();
    expect(textProviderMock.generateAiText).toHaveBeenCalledWith(expect.objectContaining({
      config: { provider: 'openai', baseUrl: 'https://example.invalid/v1', apiKey: 'test-revision-key', model: 'revision-model' },
    }));
    const providerInput = textProviderMock.generateAiText.mock.calls[0]?.[0] as { userPrompt: string };
    expect(providerInput.userPrompt).toContain('Make the next action concrete.');
    expect(providerInput.userPrompt).toContain('Selected content');
    const revisions = artifactVersions(ctx.projectId, artifact.id);
    const revisedSnapshot = JSON.parse(revisions[1]!.snapshotJson) as { slideIds: string[]; spec: { slides: unknown[] } };
    expect(revisedSnapshot.slideIds).toEqual(originalSnapshot.slideIds);
    expect(revisedSnapshot.spec.slides[0]).toEqual(originalSnapshot.spec.slides[0]);
    expect(revisedSnapshot.spec.slides[2]).toEqual(originalSnapshot.spec.slides[2]);
    expect(revisedSnapshot.spec.slides[1]).toEqual({
      type: 'content', title: 'Provider-revised content', subtitle: 'A concrete action', bullets: ['Assign an owner this week'], speakerNotes: 'Provider notes', visualIntent: 'Action plan',
    });
  });

  it('does not create revision files, versions, or a charge when revision preflight fails', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());
    const initial = await postPptAgent(baseUrl, ctx);
    const artifact = ((await initial.json()) as { artifact: { id: string; revisionId: string } }).artifact;
    const snapshot = JSON.parse(artifactVersions(ctx.projectId, artifact.id)[0]!.snapshotJson) as { slideIds: string[] };
    getDb().prepare(`UPDATE users SET points_balance = 3 WHERE id = ?`).run(ctx.userId);

    const response = await postRevision(baseUrl, { projectId: ctx.projectId, artifactId: artifact.id, authHeader: ctx.authHeader, revisionId: artifact.revisionId, slideId: snapshot.slideIds[1]!, instruction: 'Update this page.' });

    expect(response.status).toBe(402);
    expect(projectFiles(ctx.projectId)).toEqual(['route-test-deck-preview.html', 'route-test-deck.pptx']);
    expect(artifactVersions(ctx.projectId, artifact.id)).toHaveLength(1);
    expect(consumeTransactions(ctx.userId)).toHaveLength(1);
    expect(pptAgentMock.createPptAgentRevisionDelivery).not.toHaveBeenCalled();
  });

  it('cleans revision files and does not charge when revision snapshot persistence fails', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());
    const initial = await postPptAgent(baseUrl, ctx);
    const artifact = ((await initial.json()) as { artifact: { id: string; revisionId: string } }).artifact;
    const snapshot = JSON.parse(artifactVersions(ctx.projectId, artifact.id)[0]!.snapshotJson) as { slideIds: string[] };
    pptAgentMock.createPptAgentRevisionDelivery.mockImplementationOnce(async ({ spec }: { spec: ReturnType<typeof mockSpec> }) => {
      (spec as ReturnType<typeof mockSpec> & { self?: unknown }).self = spec;
      return { ...mockDelivery('snapshot-failure-deck'), spec };
    });

    const response = await postRevision(baseUrl, { projectId: ctx.projectId, artifactId: artifact.id, authHeader: ctx.authHeader, revisionId: artifact.revisionId, slideId: snapshot.slideIds[1]!, instruction: 'Update this page.' });

    expect(response.status).toBe(500);
    expect(projectFiles(ctx.projectId)).toEqual(['route-test-deck-preview.html', 'route-test-deck.pptx']);
    expect(artifactVersions(ctx.projectId, artifact.id)).toHaveLength(1);
    expect(consumeTransactions(ctx.userId)).toHaveLength(1);
  });

  it('cleans the revision files and newly created version when post-write consumption races', async () => {
    const ctx = seedProjectWithUser(14);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());
    const initial = await postPptAgent(baseUrl, ctx);
    const artifact = ((await initial.json()) as { artifact: { id: string; revisionId: string } }).artifact;
    const snapshot = JSON.parse(artifactVersions(ctx.projectId, artifact.id)[0]!.snapshotJson) as { slideIds: string[] };
    pptAgentMock.createPptAgentRevisionDelivery.mockImplementationOnce(async ({ spec }: { spec: ReturnType<typeof mockSpec> }) => {
      getDb().prepare(`UPDATE users SET points_balance = 0 WHERE id = ?`).run(ctx.userId);
      return { ...mockDelivery('consume-race-revision'), spec };
    });

    const response = await postRevision(baseUrl, { projectId: ctx.projectId, artifactId: artifact.id, authHeader: ctx.authHeader, revisionId: artifact.revisionId, slideId: snapshot.slideIds[1]!, instruction: 'Update this page.' });

    expect(response.status).toBe(402);
    expect(projectFiles(ctx.projectId)).toEqual(['route-test-deck-preview.html', 'route-test-deck.pptx']);
    expect(artifactVersions(ctx.projectId, artifact.id)).toHaveLength(1);
    expect(consumeTransactions(ctx.userId)).toHaveLength(1);
    expect(userBalance(ctx.userId)).toBe(0);
  });

  it('lists project-owned revisions and rolls back by appending an uncharged snapshot version', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());
    const initial = await postPptAgent(baseUrl, ctx);
    const artifact = ((await initial.json()) as { artifact: { id: string; revisionId: string } }).artifact;
    const list = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(ctx.projectId)}/ppt-artifacts/${encodeURIComponent(artifact.id)}/revisions`, { headers: { Authorization: ctx.authHeader } });
    expect(list.status).toBe(200);
    await expect(list.json()).resolves.toMatchObject({ ok: true, revisions: [{ id: artifact.revisionId }] });

    const rollback = await postRollback(baseUrl, { projectId: ctx.projectId, artifactId: artifact.id, revisionId: artifact.revisionId, authHeader: ctx.authHeader });
    expect(rollback.status).toBe(200);
    expect(artifactVersions(ctx.projectId, artifact.id)).toHaveLength(2);
    expect(consumeTransactions(ctx.userId)).toHaveLength(1);
    expect(pptAgentMock.createPptAgentRevisionDelivery).not.toHaveBeenCalled();
  });

  it('returns insufficient points without generating, writing files, or charging', async () => {
    const ctx = seedProjectWithUser(3);
    seedAiConfig(7);

    const response = await postPptAgent(baseUrl, ctx);
    const body = (await response.json()) as { error?: { code?: string; message?: string } };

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
    const body = (await response.json()) as { error?: { code?: string; message?: string } };

    expect(response.status).toBe(500);
    expect(body.error?.code).toBe('PPT_GENERATION_FAILED');
    expect(body.error?.message).toBe('PPT 生成失败，本次未扣费，请调整需求后重试');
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
    const body = (await response.json()) as { error?: { code?: string; message?: string } };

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
    const body = (await response.json()) as { error?: { code?: string; message?: string } };

    expect(response.status).toBe(503);
    expect(body.error?.code).toBe('SERVICE_UNAVAILABLE');
    expect(body.error?.message).toBe('PPT 模型配置不完整，请联系管理员检查后重试');
    expect(pptAgentMock.createPptAgentDelivery).not.toHaveBeenCalled();
    expect(projectFiles(ctx.projectId)).toEqual([]);
    expect(consumeTransactions(ctx.userId)).toEqual([]);
    expect(userBalance(ctx.userId)).toBe(20);
  });

  it('preserves legacy generation validation and intent error strings', async () => {
    const ctx = seedProjectWithUser(20);
    const missingPrompt = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(ctx.projectId)}/ppt-agent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: ctx.authHeader }, body: JSON.stringify({ prompt: ' ' }),
    });
    await expect(missingPrompt.json()).resolves.toEqual({ error: { code: 'BAD_REQUEST', message: '请输入要生成 PPT 的需求' } });

    seedAiConfig(7);
    pptAgentMock.createPptAgentDelivery.mockRejectedValueOnce(new textProviderMock.AiTextError('This request is not a PPT generation task.', 400));
    const invalidIntent = await postPptAgent(baseUrl, ctx);
    await expect(invalidIntent.json()).resolves.toEqual({ error: { code: 'BAD_REQUEST', message: '请描述要生成的 PPT 主题、页数和风格' } });
  });
});
