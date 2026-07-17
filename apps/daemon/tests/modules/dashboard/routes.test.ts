import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../../../src/server.js';
import { hashToken } from '../../../src/auth.js';
import { closeDatabase, createSession, createUser, getDb, insertProject, updateProject } from '../../../src/db.js';

describe('Dashboard Beta project route', () => {
  let baseUrl: string;
  let server: http.Server;
  let authorization: Record<string, string>;
  let userId: string;

  beforeAll(async () => {
    const started = await startServer({ port: 0, returnServer: true }) as { url: string; server: http.Server };
    baseUrl = started.url;
    server = started.server;
    userId = `dashboard-user-${randomUUID()}`;
    const token = `dashboard-token-${randomUUID()}`;
    createUser(getDb(), { id: userId, email: `${userId}@example.test`, passwordHash: 'test', displayName: 'Dashboard user' });
    createSession(getDb(), { id: `session-${randomUUID()}`, userId, tokenHash: hashToken(token), expiresAt: Date.now() + 60_000 });
    authorization = { authorization: `Bearer ${token}` };
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDatabase();
  });

  it('creates, persists, reloads, and retries a self-contained dashboard artifact', async () => {
    const id = `dashboard-route-${Date.now()}`;
    const create = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...authorization },
      body: JSON.stringify({ id, name: '季度经营概览', skillId: null, designSystemId: null, metadata: {
        kind: 'dashboard', dashboardBrief: '展示趋势和渠道占比',
      } }),
    });
    expect(create.status).toBe(200);
    const created = await create.json() as { project: { metadata?: { dashboardGeneration?: { status?: string; artifact?: string } } } };
    expect(created.project.metadata?.dashboardGeneration).toEqual({ status: 'succeeded', artifact: 'dashboard.html' });

    const otherUserId = `dashboard-other-${randomUUID()}`;
    const otherToken = `dashboard-other-token-${randomUUID()}`;
    createUser(getDb(), { id: otherUserId, email: `${otherUserId}@example.test`, passwordHash: 'test', displayName: 'Other user' });
    createSession(getDb(), { id: `session-${randomUUID()}`, userId: otherUserId, tokenHash: hashToken(otherToken), expiresAt: Date.now() + 60_000 });
    const denied = await fetch(`${baseUrl}/api/projects/${id}/dashboard/generate`, { method: 'POST', headers: { authorization: `Bearer ${otherToken}` } });
    expect(denied.status).toBe(404);

    const raw = await fetch(`${baseUrl}/api/projects/${id}/raw/dashboard.html`, { headers: authorization });
    expect(raw.status).toBe(200);
    const html = await raw.text();
    expect(html).toContain('模拟数据');
    expect(html).toContain('data-dashboard-filter');
    expect(html).not.toMatch(/https?:|<\s*(?:link|iframe|img)\b/i);

    const retry = await fetch(`${baseUrl}/api/projects/${id}/dashboard/generate`, { method: 'POST', headers: authorization });
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ artifact: 'dashboard.html', metadata: { dashboardGeneration: { status: 'succeeded' } } });
  });

  it('does not generate dashboard artifacts for another project kind', async () => {
    const id = `prototype-route-${Date.now()}`;
    await fetch(`${baseUrl}/api/projects`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...authorization },
      body: JSON.stringify({ id, name: '普通项目', skillId: null, designSystemId: null, metadata: { kind: 'prototype' } }),
    });
    const retry = await fetch(`${baseUrl}/api/projects/${id}/dashboard/generate`, { method: 'POST', headers: authorization });
    expect(retry.status).toBe(400);
    expect(await retry.json()).toMatchObject({ error: { code: 'DASHBOARD_PROJECT_REQUIRED' } });
  });

  it('keeps a failed generation artifact-free and succeeds after an explicit retry', async () => {
    const id = `dashboard-retry-${Date.now()}`;
    const root = mkdtempSync(path.join(tmpdir(), 'dashboard-route-'));
    const invalidBaseDir = path.join(root, 'not-a-directory');
    writeFileSync(invalidBaseDir, 'fixture');
    insertProject(getDb(), {
      id, userId, name: '失败后重试', skillId: null, designSystemId: null,
      metadata: { kind: 'dashboard', dashboardBrief: '测试失败重试', baseDir: invalidBaseDir },
      createdAt: Date.now(), updatedAt: Date.now(),
    });
    try {
      const failed = await fetch(`${baseUrl}/api/projects/${id}/dashboard/generate`, { method: 'POST', headers: authorization });
      expect(failed.status).toBe(500);
      expect(await failed.json()).toMatchObject({ error: { code: 'DASHBOARD_GENERATION_FAILED' } });
      const stored = getDb().prepare('SELECT metadata_json AS metadataJson FROM projects WHERE id = ?').get(id) as { metadataJson: string };
      expect(JSON.parse(stored.metadataJson).dashboardGeneration).toMatchObject({ status: 'failed' });

      updateProject(getDb(), id, userId, { metadata: { kind: 'dashboard', dashboardBrief: '测试失败重试' } });
      const retried = await fetch(`${baseUrl}/api/projects/${id}/dashboard/generate`, { method: 'POST', headers: authorization });
      expect(retried.status).toBe(200);
      expect(await retried.json()).toMatchObject({ artifact: 'dashboard.html', metadata: { dashboardGeneration: { status: 'succeeded' } } });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
