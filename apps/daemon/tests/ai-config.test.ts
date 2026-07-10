import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { hashToken } from '../src/auth.js';
import { buildAdminRouter } from '../src/admin-routes.js';
import {
  adminSetUserAdmin,
  closeDatabase,
  createSession,
  createUser,
  getAiConfig,
  openDatabase,
  upsertAiConfig,
} from '../src/db.js';

type TestDb = ReturnType<typeof openDatabase>;

function openTestDb(dataDir: string): TestDb {
  return openDatabase('/tmp/nonexistent-repo', { dataDir });
}

function seedAdminSession(db: TestDb): string {
  const token = 'admin-token-for-ai-config-tests';
  createUser(db, {
    id: 'admin_ai_config',
    email: 'admin-ai-config@example.test',
    passwordHash: 'hash',
    displayName: 'Admin',
  });
  adminSetUserAdmin(db, 'admin_ai_config', true);
  createSession(db, {
    id: 'sess_ai_config_admin',
    userId: 'admin_ai_config',
    tokenHash: hashToken(hashToken(token)),
    expiresAt: Date.now() + 60_000,
  });
  return token;
}

function startAdminServer(db: TestDb): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    app.use('/api/admin', buildAdminRouter(db));
    const server = http.createServer(app).listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

describe('ai config persistence helpers', () => {
  let dataDir: string;

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-ai-config-'));
    openTestDb(dataDir);
  });

  afterEach(() => {
    closeDatabase();
  });

  it('returns null when no AI config has been saved', () => {
    expect(getAiConfig(openTestDb(dataDir))).toBeNull();
  });

  it('upserts default provider, model, cost, and disabled state', () => {
    const cfg = upsertAiConfig(openTestDb(dataDir), {});

    expect(cfg).toMatchObject({
      provider: 'openai',
      baseUrl: null,
      apiKey: null,
      model: 'qwen-plus',
      costPerCall: 1,
      enabled: false,
    });
    expect(getAiConfig(openTestDb(dataDir))).toMatchObject({
      provider: 'openai',
      model: 'qwen-plus',
      costPerCall: 1,
      enabled: false,
    });
  });

  it('preserves existing fields when applying a partial update', () => {
    const first = upsertAiConfig(openTestDb(dataDir), {
      provider: 'anthropic',
      baseUrl: 'https://ai.example.test/v1',
      apiKey: 'stored-secret',
      model: 'claude-test',
      costPerCall: 7,
      enabled: true,
    });

    const updated = upsertAiConfig(openTestDb(dataDir), {
      model: 'claude-updated',
      enabled: false,
    });

    expect(updated.id).toBe(first.id);
    expect(getAiConfig(openTestDb(dataDir))).toMatchObject({
      provider: 'anthropic',
      baseUrl: 'https://ai.example.test/v1',
      apiKey: 'stored-secret',
      model: 'claude-updated',
      costPerCall: 7,
      enabled: false,
    });
  });
});

describe('admin AI config route', () => {
  let dataDir: string;

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-ai-config-route-'));
    openTestDb(dataDir);
  });

  afterEach(() => {
    closeDatabase();
  });

  it('returns safe defaults when no config exists', async () => {
    const db = openTestDb(dataDir);
    const token = seedAdminSession(db);
    const server = await startAdminServer(db);
    try {
      const res = await fetch(`${server.url}/api/admin/ai-config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(res.status).toBe(200);
      await expect(res.json()).resolves.toMatchObject({
        provider: 'openai',
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        apiKey: '',
        model: 'qwen-plus',
        costPerCall: 1,
        enabled: false,
      });
    } finally {
      await server.close();
    }
  });

  it('normalizes invalid provider and non-positive cost through admin upsert', async () => {
    const db = openTestDb(dataDir);
    const token = seedAdminSession(db);
    const server = await startAdminServer(db);
    try {
      const res = await fetch(`${server.url}/api/admin/ai-config`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider: 'unsupported-provider',
          baseUrl: '   ',
          apiKey: '   ',
          model: '   ',
          costPerCall: 0,
          enabled: true,
        }),
      });
      expect(res.status).toBe(200);
      await expect(res.json()).resolves.toEqual({ ok: true });

      expect(getAiConfig(db)).toMatchObject({
        provider: 'openai',
        baseUrl: null,
        apiKey: null,
        model: 'qwen-plus',
        costPerCall: 1,
        enabled: true,
      });
    } finally {
      await server.close();
    }
  });

  it('does not expose the raw API key in the admin read response', async () => {
    const db = openTestDb(dataDir);
    const token = seedAdminSession(db);
    upsertAiConfig(db, {
      provider: 'openai',
      baseUrl: 'https://ai.example.test/v1',
      apiKey: 'raw-admin-secret-key',
      model: 'gpt-test',
      costPerCall: 3,
      enabled: true,
    });
    const server = await startAdminServer(db);
    try {
      const res = await fetch(`${server.url}/api/admin/ai-config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as { apiKey?: string };
      expect(body.apiKey).toBe('');
      expect(body.apiKey).not.toBe('raw-admin-secret-key');
      expect(JSON.stringify(body)).not.toContain('raw-admin-secret-key');
    } finally {
      await server.close();
    }
  });

  it('preserves a stored API key when admin upsert omits or blanks apiKey', async () => {
    const db = openTestDb(dataDir);
    const token = seedAdminSession(db);
    upsertAiConfig(db, {
      provider: 'openai',
      baseUrl: 'https://ai.example.test/v1',
      apiKey: 'raw-admin-secret-key',
      model: 'gpt-test',
      costPerCall: 3,
      enabled: true,
    });
    const server = await startAdminServer(db);
    try {
      const putConfig = async (body: Record<string, unknown>) => {
        const res = await fetch(`${server.url}/api/admin/ai-config`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });
        expect(res.status).toBe(200);
        await expect(res.json()).resolves.toEqual({ ok: true });
      };

      await putConfig({
        provider: 'anthropic',
        baseUrl: 'https://ai.example.test/updated',
        model: 'claude-updated',
        costPerCall: 4,
        enabled: true,
      });
      expect(getAiConfig(db)).toMatchObject({
        provider: 'anthropic',
        baseUrl: 'https://ai.example.test/updated',
        apiKey: 'raw-admin-secret-key',
        model: 'claude-updated',
        costPerCall: 4,
        enabled: true,
      });

      await putConfig({
        provider: 'google',
        baseUrl: 'https://ai.example.test/google',
        apiKey: '   ',
        model: 'gemini-updated',
        costPerCall: 5,
        enabled: false,
      });
      expect(getAiConfig(db)).toMatchObject({
        provider: 'google',
        baseUrl: 'https://ai.example.test/google',
        apiKey: 'raw-admin-secret-key',
        model: 'gemini-updated',
        costPerCall: 5,
        enabled: false,
      });

      await putConfig({
        provider: 'openai',
        baseUrl: 'https://ai.example.test/rotated',
        apiKey: 'rotated-admin-secret-key',
        model: 'gpt-rotated',
        costPerCall: 6,
        enabled: true,
      });
      expect(getAiConfig(db)).toMatchObject({
        provider: 'openai',
        baseUrl: 'https://ai.example.test/rotated',
        apiKey: 'rotated-admin-secret-key',
        model: 'gpt-rotated',
        costPerCall: 6,
        enabled: true,
      });

      const getRes = await fetch(`${server.url}/api/admin/ai-config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(getRes.status).toBe(200);
      const body = (await getRes.json()) as { apiKey?: string };
      expect(body.apiKey).toBe('');
      expect(JSON.stringify(body)).not.toContain('raw-admin-secret-key');
      expect(JSON.stringify(body)).not.toContain('rotated-admin-secret-key');
    } finally {
      await server.close();
    }
  });
});
