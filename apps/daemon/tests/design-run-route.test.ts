import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hashToken } from '../src/auth.js';
import { addPoints, closeDatabase, createSession, createUser, getDb, insertProject, listAgentRunAuditEvents, upsertAiConfig } from '../src/db.js';
import { startServer } from '../src/server.js';
import { PPT_DESIGN_RUN_TOTAL_DEADLINE_MS } from '../src/ai/routes/design-run-route.js';
import { PPT_INITIAL_GENERATION_PROVIDER_TIMEOUT_MS } from '../src/ai/services/ppt-design-run-service.js';

const pptAgentMock = vi.hoisted(() => ({
  createPptAgentDelivery: vi.fn(),
  createPptAgentRevisionDelivery: vi.fn(),
}));

vi.mock('../src/ppt-agent.js', () => pptAgentMock);

type TestContext = { authHeader: string; projectId: string; userId: string };
type WorkflowEvent = { runId: string; sequence: number; stage: string; kind: string; timestamp: string };

function compactId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function seedProjectWithUser(pointsBalance: number): TestContext {
  const db = getDb();
  const userId = compactId('usr_design_run');
  const projectId = compactId('proj_design_run');
  const token = compactId('tok_design_run');
  const now = Date.now();
  createUser(db, { id: userId, email: `${userId}@x.test`, passwordHash: 'h', displayName: 'Design run test' });
  addPoints(db, userId, pointsBalance, 'design run test balance');
  createSession(db, { id: compactId('sess_design_run'), userId, tokenHash: hashToken(token), expiresAt: now + 3_600_000 });
  insertProject(db, { id: projectId, userId, name: 'Design run fixture', createdAt: now, updatedAt: now });
  return { authHeader: `Bearer ${token}`, projectId, userId };
}

function seedProjectForUser(ctx: Pick<TestContext, 'userId'>): string {
  const projectId = compactId('proj_design_run');
  const now = Date.now();
  insertProject(getDb(), { id: projectId, userId: ctx.userId, name: 'Second design run fixture', createdAt: now, updatedAt: now });
  return projectId;
}

function seedAiConfig(costPerCall = 7): void {
  upsertAiConfig(getDb(), {
    provider: 'openai', baseUrl: null, apiKey: null, model: 'qwen-plus', costPerCall, enabled: false,
  });
}

function mockDelivery(baseFileName = 'design-run-deck') {
  return {
    baseFileName,
    pptxBuffer: Buffer.from('stub pptx bytes'),
    previewHtml: '<!doctype html><title>stub preview</title>',
    message: 'stub deck generated',
    checks: { slideCount: 3 },
    spec: {
      title: 'Design run deck', language: 'en-US' as const, scenario: 'product' as const,
      templatePack: { id: 'product-system' as const, name: 'Product', rhythm: 'clear', proofPattern: 'proof', preferredTypes: ['content' as const] },
      theme: { id: 'enterprise-stable' as const, style: 'stable', primaryColor: '123456', accentColor: '654321', backgroundColor: 'FFFFFF', textColor: '111111', fontFamily: 'Arial' },
      slides: [
        { type: 'cover' as const, title: 'Cover', subtitle: 'Cover subtitle', bullets: ['cover point'], speakerNotes: 'cover notes' },
        { type: 'content' as const, title: 'Content', subtitle: 'Content subtitle', bullets: ['content point'], speakerNotes: 'content notes' },
        { type: 'closing' as const, title: 'Closing', subtitle: 'Closing subtitle', bullets: ['closing point'], speakerNotes: 'closing notes' },
      ],
    },
    responseLanguage: 'en-US',
    modelEnhanced: false,
  };
}

async function startRun(
  baseUrl: string,
  ctx: Pick<TestContext, 'projectId'> & Partial<Pick<TestContext, 'authHeader'>>,
  body: unknown = { agentId: 'ppt', action: 'generate', prompt: 'Create a short executive deck.' },
  requestHeaders: Record<string, string> = {},
) {
  return await fetch(`${baseUrl}/api/projects/${encodeURIComponent(ctx.projectId)}/design-runs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(ctx.authHeader ? { Authorization: ctx.authHeader } : {}), ...requestHeaders },
    body: JSON.stringify(body),
  });
}

async function readEvents(baseUrl: string, runId: string, authHeader?: string): Promise<{ response: Response; events: WorkflowEvent[] }> {
  const response = await fetch(`${baseUrl}/api/design-runs/${encodeURIComponent(runId)}/events`, {
    headers: authHeader ? { Authorization: authHeader } : {},
  });
  const text = await response.text();
  if (!response.ok) return { response, events: [] };
  const events = text.split('\n\n').flatMap((entry) => {
    const data = entry.split('\n').find((line) => line.startsWith('data: '));
    return data ? [JSON.parse(data.slice(6)) as WorkflowEvent] : [];
  });
  return { response, events };
}

async function cancelRun(baseUrl: string, runId: string, authHeader?: string) {
  return await fetch(`${baseUrl}/api/design-runs/${encodeURIComponent(runId)}/cancel`, {
    method: 'POST', headers: authHeader ? { Authorization: authHeader } : {},
  });
}

async function getRun(baseUrl: string, runId: string, authHeader?: string) {
  return await fetch(`${baseUrl}/api/design-runs/${encodeURIComponent(runId)}`, {
    headers: authHeader ? { Authorization: authHeader } : {},
  });
}

async function getRunByTicket(baseUrl: string, projectId: string, ticketId: string, authHeader?: string) {
  return await fetch(`${baseUrl}/api/projects/${encodeURIComponent(projectId)}/design-runs?ticketId=${encodeURIComponent(ticketId)}`, {
    headers: authHeader ? { Authorization: authHeader } : {},
  });
}

function projectFiles(projectId: string): string[] {
  const dataDir = process.env.OD_DATA_DIR;
  if (!dataDir) throw new Error('OD_DATA_DIR is required for daemon route tests');
  const dir = path.join(dataDir, 'projects', projectId);
  return existsSync(dir) ? readdirSync(dir).sort() : [];
}

function consumes(userId: string) {
  return getDb().prepare(`SELECT amount FROM point_transactions WHERE user_id = ? AND kind = 'consume'`).all(userId) as Array<{ amount: number }>;
}

function revisionCount(projectId: string): number {
  return (getDb().prepare(`SELECT id FROM artifact_versions WHERE project_id = ?`).all(projectId) as unknown[]).length;
}

describe('Design Run v1 PPT route', () => {
  let server: http.Server | null = null;
  let baseUrl = '';

  beforeEach(async () => {
    pptAgentMock.createPptAgentDelivery.mockReset();
    pptAgentMock.createPptAgentRevisionDelivery.mockReset();
    const started = await startServer({ port: 0, returnServer: true }) as { url: string; server: http.Server };
    baseUrl = started.url;
    server = started.server;
  });

  afterEach(async () => {
    if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = null;
    closeDatabase();
  });

  it('freezes the provider and total task deadlines at 10 and 12 minutes', () => {
    expect(PPT_INITIAL_GENERATION_PROVIDER_TIMEOUT_MS).toBe(600_000);
    expect(PPT_DESIGN_RUN_TOTAL_DEADLINE_MS).toBe(720_000);
  });

  it('emits an immediate SSE heartbeat and aborts in-flight workflow work on cancel', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig();
    let signal: AbortSignal | null = null;
    pptAgentMock.createPptAgentDelivery.mockImplementationOnce((input: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
      signal = input.signal ?? null;
      input.signal?.addEventListener('abort', () => reject(new DOMException('cancelled', 'AbortError')), { once: true });
    }));
    const started = await startRun(baseUrl, ctx, { agentId: 'ppt', action: 'generate', prompt: 'Create a six-page PPT.', ticketId: 'cancel_abort_1' });
    const runId = (await started.json() as { runId: string }).runId;
    await vi.waitFor(() => expect(signal).not.toBeNull());

    const eventsResponse = await fetch(`${baseUrl}/api/design-runs/${encodeURIComponent(runId)}/events`, { headers: { Authorization: ctx.authHeader } });
    const reader = eventsResponse.body!.getReader();
    const firstChunk = await reader.read();
    expect(new TextDecoder().decode(firstChunk.value)).toContain(': heartbeat ');
    await reader.cancel();

    await cancelRun(baseUrl, runId, ctx.authHeader);
    await vi.waitFor(() => expect(signal?.aborted).toBe(true));
    await vi.waitFor(async () => {
      const body = await getRun(baseUrl, runId, ctx.authHeader).then((response) => response.json()) as { status: string; error?: { code?: string } };
      expect(body).toMatchObject({ status: 'cancelled', error: { code: 'CANCELLED' } });
    });
    expect(consumes(ctx.userId)).toEqual([]);
  });

  it('enforces authentication and project/run ownership for start, events, and cancellation', async () => {
    const owner = seedProjectWithUser(20);
    const other = seedProjectWithUser(20);
    seedAiConfig();
    pptAgentMock.createPptAgentDelivery.mockResolvedValue(mockDelivery());

    expect((await startRun(baseUrl, { projectId: owner.projectId })).status).toBe(401);
    expect((await startRun(baseUrl, { projectId: owner.projectId, authHeader: other.authHeader })).status).toBe(404);
    expect((await startRun(baseUrl, { projectId: compactId('missing'), authHeader: owner.authHeader })).status).toBe(404);
    const started = await startRun(baseUrl, owner);
    const { runId } = await started.json() as { runId: string };

    expect((await readEvents(baseUrl, runId)).response.status).toBe(401);
    expect((await readEvents(baseUrl, runId, other.authHeader)).response.status).toBe(404);
    expect((await readEvents(baseUrl, compactId('run_missing'), owner.authHeader)).response.status).toBe(404);
    expect((await cancelRun(baseUrl, runId)).status).toBe(401);
    expect((await cancelRun(baseUrl, runId, other.authHeader)).status).toBe(404);
    expect((await cancelRun(baseUrl, compactId('run_missing'), owner.authHeader)).status).toBe(404);
    expect((await getRun(baseUrl, runId)).status).toBe(401);
    expect((await getRun(baseUrl, runId, other.authHeader)).status).toBe(404);
    expect((await getRun(baseUrl, compactId('run_missing'), owner.authHeader)).status).toBe(404);
    expect((await getRunByTicket(baseUrl, owner.projectId, 'ticket_1')).status).toBe(401);
    expect((await getRunByTicket(baseUrl, owner.projectId, 'ticket_1', other.authHeader)).status).toBe(404);
    expect((await getRunByTicket(baseUrl, owner.projectId, 'ticket_missing', owner.authHeader)).status).toBe(404);
  });

  it('rejects unsupported design-run inputs before business work', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig();
    for (const [body, reason, rawPrompt] of [
      [{ agentId: 'image', action: 'generate', prompt: 'deck' }, 'unsupported_input', 'deck'],
      [{ agentId: 'ppt', action: 'revise', prompt: 'deck' }, 'unsupported_input', 'deck'],
      [{ agentId: 'ppt', action: 'generate', prompt: ' ' }, 'empty_prompt', ' '],
      [{ agentId: 'ppt', action: 'generate', prompt: 'deck', extra: true }, 'unsupported_input', 'deck'],
      [{ agentId: 'ppt', action: 'generate', prompt: 'deck', visualSystemId: 'playful-consumer' }, 'unsupported_input', 'deck'],
      [{ agentId: 'ppt', action: 'generate', prompt: 'deck', visualSystemId: 'unknown-style' }, 'unsupported_input', 'deck'],
      [{ agentId: 'ppt', action: 'generate', prompt: 'raw attachment prompt', attachments: [] }, 'attachments_not_supported', 'raw attachment prompt'],
      [{ agentId: 'ppt', action: 'generate', prompt: 'x'.repeat(20_001) }, 'prompt_chars_exceeded', 'x'.repeat(20_001)],
    ]) {
      const response = await startRun(baseUrl, ctx, body);
      expect(response.status).toBe(400);
      const rejected = await response.json() as { runId: string; traceId: string };
      expect(rejected).toMatchObject({ runId: expect.any(String), traceId: expect.any(String) });
      const audit = listAgentRunAuditEvents(getDb(), rejected.runId);
      expect(audit).toEqual([expect.objectContaining({
        category: 'boundary',
        eventName: 'boundary.input.rejected',
        decision: 'rejected',
        metadata: expect.objectContaining({ reason }),
      })]);
      if (typeof rawPrompt === 'string' && rawPrompt.trim()) expect(JSON.stringify(audit)).not.toContain(rawPrompt);
    }
    expect(pptAgentMock.createPptAgentDelivery).not.toHaveBeenCalled();
    expect(revisionCount(ctx.projectId)).toBe(0);
    expect(consumes(ctx.userId)).toEqual([]);
  });

  it('replays one monotonic safe event sequence without rerunning generation and persists one charged initial revision', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig();
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce(mockDelivery());
    const prompt = 'Create a short executive deck. raw_prompt_must_not_persist';
    const started = await startRun(
      baseUrl,
      ctx,
      { agentId: 'ppt', action: 'generate', prompt },
      { 'x-trace-id': 'trace_client_safe_1' },
    );
    expect(started.status).toBe(202);
    expect(started.headers.get('x-trace-id')).toBe('trace_client_safe_1');
    const { runId, status, traceId } = await started.json() as { runId: string; status: string; traceId: string };
    expect(status).toBe('created');
    expect(traceId).toBe('trace_client_safe_1');

    const first = await readEvents(baseUrl, runId, ctx.authHeader);
    const replay = await readEvents(baseUrl, runId, ctx.authHeader);
    expect(first.response.headers.get('content-type')).toContain('text/event-stream');
    expect(replay.events).toEqual(first.events);
    expect(first.events.map((event) => event.sequence)).toEqual(first.events.map((_, index) => index + 1));
    expect(first.events.map((event) => event.stage)).toEqual([
      'created', 'brief_analyzed', 'outline_planned', 'slides_planned', 'rendered', 'quality_checked', 'persisted', 'completed',
    ]);
    expect(first.events.filter((event) => ['completed', 'failed', 'cancelled'].includes(event.stage))).toHaveLength(1);
    expect(first.events.every((event) => Object.keys(event).sort().join(',') === 'kind,runId,sequence,stage,timestamp')).toBe(true);
    expect(pptAgentMock.createPptAgentDelivery).toHaveBeenCalledTimes(1);
    expect(pptAgentMock.createPptAgentDelivery).toHaveBeenCalledWith(expect.objectContaining({ visualSystemId: 'clean-geometric' }));
    expect(projectFiles(ctx.projectId)).toEqual(['design-run-deck-preview.html', 'design-run-deck.pptx']);
    expect(revisionCount(ctx.projectId)).toBe(1);
    expect(consumes(ctx.userId)).toEqual([{ amount: -7 }]);

    const audit = listAgentRunAuditEvents(getDb(), runId);
    expect(new Set(audit.map((event) => event.category))).toEqual(new Set([
      'lifecycle', 'boundary', 'sop', 'tool_permission', 'model_call', 'artifact', 'billing',
    ]));
    expect(JSON.stringify(audit)).not.toContain(prompt);
    expect(audit.every((event) => event.traceId === 'trace_client_safe_1')).toBe(true);
    const modelCall = getDb().prepare(`SELECT decision, input_tokens, output_tokens, cached_tokens, metadata_json
      FROM agent_run_events WHERE run_id = ? AND event_name = 'model_call.ppt_planner'`).get(runId) as {
      decision: string;
      input_tokens: number | null;
      output_tokens: number | null;
      cached_tokens: number | null;
      metadata_json: string;
    };
    expect(modelCall).toMatchObject({
      decision: 'skipped', input_tokens: null, output_tokens: null, cached_tokens: null,
    });
    expect(JSON.parse(modelCall.metadata_json)).toMatchObject({ provider: null, model: null });
  });

  it('returns a stable 409 for a second project owned by the same active user without second business work', async () => {
    const ctx = seedProjectWithUser(20);
    const secondProjectId = seedProjectForUser(ctx);
    seedAiConfig();
    let resolveDelivery: ((value: ReturnType<typeof mockDelivery>) => void) | null = null;
    pptAgentMock.createPptAgentDelivery.mockImplementationOnce(() => new Promise((resolve) => { resolveDelivery = resolve; }));
    const first = await startRun(baseUrl, ctx, {
      agentId: 'ppt', action: 'generate', prompt: 'First active deck.', ticketId: 'ticket_active_first',
    });
    const firstBody = await first.json() as { runId: string };
    await vi.waitFor(() => expect(pptAgentMock.createPptAgentDelivery).toHaveBeenCalledOnce());

    const blockedBody = {
      agentId: 'ppt', action: 'generate', prompt: 'Blocked second deck.', ticketId: 'ticket_user_blocked',
    };
    const blocked = await startRun(baseUrl, { ...ctx, projectId: secondProjectId }, blockedBody);
    expect(blocked.status).toBe(409);
    const rejected = await blocked.json() as { runId: string };
    const retry = await startRun(baseUrl, { ...ctx, projectId: secondProjectId }, blockedBody);
    expect(retry.status).toBe(409);
    await expect(retry.json()).resolves.toMatchObject({ runId: rejected.runId });
    expect(pptAgentMock.createPptAgentDelivery).toHaveBeenCalledOnce();
    expect(projectFiles(secondProjectId)).toEqual([]);
    expect(revisionCount(secondProjectId)).toBe(0);
    expect(consumes(ctx.userId)).toEqual([]);

    resolveDelivery?.(mockDelivery('first-active-deck'));
    await readEvents(baseUrl, firstBody.runId, ctx.authHeader);
    expect(consumes(ctx.userId)).toEqual([{ amount: -7 }]);
    expect(revisionCount(ctx.projectId)).toBe(1);
  });

  it('reuses a ticketed run without a second generation or charge', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig();
    let resolveDelivery: ((value: ReturnType<typeof mockDelivery>) => void) | null = null;
    pptAgentMock.createPptAgentDelivery.mockImplementationOnce(() => new Promise((resolve) => { resolveDelivery = resolve; }));
    const body = { agentId: 'ppt', action: 'generate', prompt: 'Create a short executive deck.', ticketId: 'ticket_retry_1' };
    const first = await startRun(baseUrl, ctx, body);
    const firstBody = await first.json() as { runId: string; ticketId: string; traceId: string };
    await vi.waitFor(() => expect(pptAgentMock.createPptAgentDelivery).toHaveBeenCalledOnce());
    const retry = await startRun(baseUrl, ctx, body);
    expect(retry.status).toBe(202);
    await expect(retry.json()).resolves.toMatchObject({ runId: firstBody.runId, ticketId: 'ticket_retry_1', traceId: firstBody.traceId });
    expect(pptAgentMock.createPptAgentDelivery).toHaveBeenCalledOnce();
    resolveDelivery?.(mockDelivery('ticketed-deck'));
    await readEvents(baseUrl, firstBody.runId, ctx.authHeader);
    const completed = await getRun(baseUrl, firstBody.runId, ctx.authHeader).then((response) => response.json()) as {
      runId: string; status: string; ticketId: string; traceId: string; output?: { artifactId: string; revisionId: string };
    };
    expect(completed).toMatchObject({ runId: firstBody.runId, status: 'completed', ticketId: 'ticket_retry_1', traceId: firstBody.traceId, output: { artifactId: expect.any(String), revisionId: expect.any(String) } });
    await expect(getRunByTicket(baseUrl, ctx.projectId, 'ticket_retry_1', ctx.authHeader).then((response) => response.json())).resolves.toMatchObject(completed);
    const artifactList = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(ctx.projectId)}/ppt-artifacts`, { headers: { Authorization: ctx.authHeader } });
    await expect(artifactList.json()).resolves.toMatchObject({ artifacts: [{ id: completed.output!.artifactId, currentRevision: { id: completed.output!.revisionId } }] });
    expect(consumes(ctx.userId)).toEqual([{ amount: -7 }]);
    expect(revisionCount(ctx.projectId)).toBe(1);
  });

  it('emits a safe failed terminal event for insufficient points or provider failure without artifacts, revisions, or a charge', async () => {
    const insufficient = seedProjectWithUser(3);
    seedAiConfig();
    const insufficientStart = await startRun(baseUrl, insufficient);
    const insufficientRun = (await insufficientStart.json() as { runId: string }).runId;
    const insufficientEvents = (await readEvents(baseUrl, insufficientRun, insufficient.authHeader)).events;
    expect(insufficientEvents.at(-1)?.stage).toBe('failed');
    expect(pptAgentMock.createPptAgentDelivery).not.toHaveBeenCalled();
    expect(projectFiles(insufficient.projectId)).toEqual([]);
    expect(revisionCount(insufficient.projectId)).toBe(0);
    expect(consumes(insufficient.userId)).toEqual([]);

    const failure = seedProjectWithUser(20);
    pptAgentMock.createPptAgentDelivery.mockRejectedValueOnce(new Error('provider raw failure'));
    const failureStart = await startRun(baseUrl, failure);
    const failureRun = (await failureStart.json() as { runId: string }).runId;
    const failureEvents = (await readEvents(baseUrl, failureRun, failure.authHeader)).events;
    expect(failureEvents.at(-1)).toMatchObject({ stage: 'failed', kind: 'failed' });
    expect(JSON.stringify(failureEvents)).not.toContain('provider raw failure');
    expect(projectFiles(failure.projectId)).toEqual([]);
    expect(revisionCount(failure.projectId)).toBe(0);
    expect(consumes(failure.userId)).toEqual([]);
  });

  it('rejects a 41-slide delivery before persistence, revision creation, or charging', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig();
    pptAgentMock.createPptAgentDelivery.mockResolvedValueOnce({
      ...mockDelivery('oversized-deck'),
      checks: { slideCount: 41 },
    });
    const started = await startRun(baseUrl, ctx);
    const runId = (await started.json() as { runId: string }).runId;
    const events = (await readEvents(baseUrl, runId, ctx.authHeader)).events;

    expect(events.at(-1)).toMatchObject({ stage: 'failed', kind: 'failed' });
    expect(projectFiles(ctx.projectId)).toEqual([]);
    expect(revisionCount(ctx.projectId)).toBe(0);
    expect(consumes(ctx.userId)).toEqual([]);
    expect(listAgentRunAuditEvents(getDb(), runId)).toContainEqual(expect.objectContaining({
      category: 'boundary',
      eventName: 'boundary.slide_count.rejected',
      decision: 'rejected',
      metadata: expect.objectContaining({ slideCount: 41, reason: 'slide_count_out_of_range' }),
    }));
  });

  it('cancels idempotently before persistence and never creates an artifact, revision, or charge', async () => {
    const ctx = seedProjectWithUser(20);
    seedAiConfig();
    let resolveDelivery: ((value: ReturnType<typeof mockDelivery>) => void) | null = null;
    pptAgentMock.createPptAgentDelivery.mockImplementationOnce(() => new Promise((resolve) => { resolveDelivery = resolve; }));
    const started = await startRun(baseUrl, ctx);
    const runId = (await started.json() as { runId: string }).runId;
    await vi.waitFor(() => expect(pptAgentMock.createPptAgentDelivery).toHaveBeenCalledOnce());

    const firstCancel = await cancelRun(baseUrl, runId, ctx.authHeader);
    const secondCancel = await cancelRun(baseUrl, runId, ctx.authHeader);
    expect(await firstCancel.json()).toMatchObject({ runId, status: 'running' });
    expect(await secondCancel.json()).toMatchObject({ runId, status: 'running' });
    resolveDelivery?.(mockDelivery());

    const events = (await readEvents(baseUrl, runId, ctx.authHeader)).events;
    expect(events.at(-1)).toMatchObject({ stage: 'cancelled', kind: 'cancelled' });
    expect(projectFiles(ctx.projectId)).toEqual([]);
    expect(revisionCount(ctx.projectId)).toBe(0);
    expect(consumes(ctx.userId)).toEqual([]);
  });

  it('cleans generated files and the initial revision when post-write point consumption races', async () => {
    const ctx = seedProjectWithUser(7);
    seedAiConfig();
    pptAgentMock.createPptAgentDelivery.mockImplementationOnce(async () => {
      getDb().prepare(`UPDATE users SET points_balance = 0 WHERE id = ?`).run(ctx.userId);
      return mockDelivery('consume-race-design-run');
    });
    const started = await startRun(baseUrl, ctx);
    const runId = (await started.json() as { runId: string }).runId;
    const events = (await readEvents(baseUrl, runId, ctx.authHeader)).events;

    expect(events.at(-1)).toMatchObject({ stage: 'failed', kind: 'failed' });
    expect(projectFiles(ctx.projectId)).toEqual([]);
    expect(revisionCount(ctx.projectId)).toBe(0);
    expect(consumes(ctx.userId)).toEqual([]);
    const failedRun = await getRun(baseUrl, runId, ctx.authHeader).then((response) => response.json()) as { status: string; output?: unknown };
    expect(failedRun.status).toBe('failed');
    expect(failedRun.output).toBeUndefined();
  });
});
