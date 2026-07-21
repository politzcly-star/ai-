import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hashToken } from '../../../src/auth.js';
import { closeDatabase, createSession, createUser, getDb, insertProject } from '../../../src/db.js';
import { writeConfig } from '../../../src/media-config.js';
import { startServer } from '../../../src/server.js';

type Started = { url: string; server: http.Server };

describe('Route B Video Beta', () => {
  let server: http.Server | null = null;

  beforeEach(() => {
    vi.stubEnv('OD_GROK_API_KEY', 'test-grok-key');
    vi.stubEnv('XAI_API_KEY', '');
  });

  afterEach(async () => {
    if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = null;
    closeDatabase();
    vi.unstubAllEnvs();
  });

  function seed(metadata: Record<string, unknown> = {}) {
    const userId = `video-user-${randomUUID()}`;
    const projectId = `video-project-${randomUUID()}`;
    const token = `video-token-${randomUUID()}`;
    const now = Date.now();
    createUser(getDb(), { id: userId, email: `${userId}@example.test`, passwordHash: 'h', displayName: 'Video user' });
    getDb().prepare('UPDATE users SET points_balance = 20 WHERE id = ?').run(userId);
    createSession(getDb(), { id: `session-${randomUUID()}`, userId, tokenHash: hashToken(token), expiresAt: now + 60_000 });
    insertProject(getDb(), { id: projectId, userId, name: 'Video Beta', createdAt: now, updatedAt: now, metadata: { kind: 'video', videoModel: 'grok-imagine-video', videoAspect: '16:9', videoLength: 5, ...metadata } });
    return { userId, projectId, token };
  }

  function request(started: Started, projectId: string, token: string, body: Record<string, unknown>) {
    return fetch(`${started.url}/api/projects/${projectId}/media/generate`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  }

  function validBody(clientRequestId = 'video:req-0001') {
    return { surface: 'video', model: 'grok-imagine-video', resolution: '720p', prompt: 'A blue geometric product reveal.', aspect: '16:9', length: 5, clientRequestId };
  }

  async function wait(started: Started, taskId: string, token: string) {
    const response = await fetch(`${started.url}/api/media/tasks/${taskId}/wait`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ timeoutMs: 25 }) });
    return response.json();
  }

  function transactionCount(userId: string, kind: 'consume' | 'refund') {
    return Number((getDb().prepare('SELECT COUNT(*) AS count FROM point_transactions WHERE user_id = ? AND kind = ?').get(userId, kind) as { count: number }).count);
  }

  it('accepts only the frozen xAI model and publishes a real succeeded artifact contract', async () => {
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'grok-imagine-video', surface: 'video', providerId: 'grok', providerNote: 'fixture real-provider-shaped result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, validBody());
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { taskId: string; videoBeta: { resolution: string; expectedProviderCostUsd: number } };
    expect(body.videoBeta).toEqual(expect.objectContaining({ resolution: '720p', expectedProviderCostUsd: 0.35 }));
    expect(generator).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'A blue geometric product reveal.', requireRealVideo: true, length: 5, model: 'grok-imagine-video' }));
    await expect(wait(started, body.taskId, fixture.token)).resolves.toMatchObject({ status: 'succeeded', file: { mime: 'video/mp4', size: 1024 }, videoBeta: { providerId: 'grok', modelId: 'grok-imagine-video', expectedProviderCostUsd: 0.35 } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
  });

  it('uses a newly stored Video Beta prompt only when the HTTP prompt is absent', async () => {
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'grok-imagine-video', surface: 'video', providerId: 'grok', providerNote: 'fixture real-provider-shaped result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoBetaContractVersion: 1, videoPrompt: 'A stored blue geometric product reveal.' });
    const { prompt: _prompt, ...requestWithoutPrompt } = validBody('video:metadata-0001');

    const accepted = await request(started, fixture.projectId, fixture.token, requestWithoutPrompt);
    expect(accepted.status).toBe(202);
    const { taskId } = await accepted.json() as { taskId: string };
    expect(generator).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'A stored blue geometric product reveal.' }));
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'succeeded' });
  });

  it('gives an explicit HTTP prompt precedence over stored Video Beta metadata', async () => {
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'grok-imagine-video', surface: 'video', providerId: 'grok', providerNote: 'fixture real-provider-shaped result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoBetaContractVersion: 1, videoPrompt: 'Stored prompt must not win.' });

    const accepted = await request(started, fixture.projectId, fixture.token, { ...validBody('video:explicit-0001'), prompt: 'Explicit request prompt wins.' });
    expect(accepted.status).toBe(202);
    expect(generator).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Explicit request prompt wins.' }));
  });

  it('rejects an explicit empty prompt even when new metadata has a fallback', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoBetaContractVersion: 1, videoPrompt: 'Stored fallback must not replace explicit emptiness.' });

    const response = await request(started, fixture.projectId, fixture.token, { ...validBody('video:empty-0001'), prompt: '' });
    expect(response.status).toBe(400);
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks WHERE project_id = ?').get(fixture.projectId)).toMatchObject({ count: 0 });
    expect(generator).not.toHaveBeenCalled();
  });

  it('requires an explicit prompt for a legacy project even if historical metadata contains videoPrompt', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoPrompt: 'Historical metadata is read-only.' });
    const { prompt: _prompt, ...requestWithoutPrompt } = validBody('video:legacy-0001');

    const response = await request(started, fixture.projectId, fixture.token, requestWithoutPrompt);
    expect(response.status).toBe(400);
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks WHERE project_id = ?').get(fixture.projectId)).toMatchObject({ count: 0 });
    expect(generator).not.toHaveBeenCalled();
  });

  it('rejects unlisted models before creating a task or charging points', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const response = await request(started, fixture.projectId, fixture.token, { ...validBody(), model: 'doubao-seedance-2-0-260128' });
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'INVALID_VIDEO_BETA_REQUEST' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(generator).not.toHaveBeenCalled();
  });

  it('rejects forged image, audio, frame, resolution, and extension inputs before provider or billing', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    for (const forged of [
      { image: 'reference.png' },
      { audio: true },
      { firstFrame: 'first.png' },
      { lastFrame: 'last.png' },
      { resolution: '1080p' },
      { aspect: '4:3' },
      { length: 30 },
      { template: 'promo' },
    ]) {
      const response = await request(started, fixture.projectId, fixture.token, { ...validBody(), ...forged });
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: { code: 'INVALID_VIDEO_BETA_REQUEST' } });
    }
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks WHERE project_id = ?').get(fixture.projectId)).toMatchObject({ count: 0 });
    expect(generator).not.toHaveBeenCalled();
  });

  it('fails closed before task creation, billing, or provider startup when xAI is not configured', async () => {
    vi.stubEnv('OD_GROK_API_KEY', '');
    vi.stubEnv('XAI_API_KEY', '');
    await writeConfig(process.cwd(), { providers: { grok: { clearApiKey: true } } });
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const response = await request(started, fixture.projectId, fixture.token, validBody('video:missing-key-0001'));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'VIDEO_PROVIDER_NOT_CONFIGURED' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks WHERE project_id = ?').get(fixture.projectId)).toMatchObject({ count: 0 });
    expect(generator).not.toHaveBeenCalled();
  });

  it('fails and refunds exactly once when a provider-shaped result is a stub or empty artifact', async () => {
    const generator = vi.fn(async () => ({ name: 'placeholder.mp4', size: 0, mime: 'video/mp4', model: 'grok-imagine-video', surface: 'video', providerId: 'grok', usedStubFallback: true })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, validBody());
    const { taskId } = await accepted.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', error: { code: 'VIDEO_REAL_ARTIFACT_REQUIRED' }, billing: { state: 'refunded' } });
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', billing: { state: 'refunded' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
    expect(getDb().prepare('SELECT metadata_json AS metadataJson FROM projects WHERE id = ?').get(fixture.projectId)).toMatchObject({
      metadataJson: expect.stringContaining('"status":"failed"'),
    });
  });
});
