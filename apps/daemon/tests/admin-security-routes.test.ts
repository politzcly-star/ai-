import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hashPassword, hashToken } from '../src/auth.js';
import {
  adminSetUserAdmin,
  closeDatabase,
  createSession,
  createUser,
  getAiConfig,
  getDb,
  upsertAiConfig,
} from '../src/db.js';
import { resolveProviderConfig, writeConfig } from '../src/media-config.js';
import { startServer } from '../src/server.js';

const PASSWORD = 'test-password-123';

type SeededUser = { id: string; email: string };

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

describe('admin authority and global provider config safety', () => {
  let server: http.Server | null = null;
  let baseUrl = '';

  beforeEach(async () => {
    const started = await startServer({ port: 0, returnServer: true }) as { url: string; server: http.Server };
    baseUrl = started.url;
    server = started.server;
  });

  afterEach(async () => {
    if (server) {
      await new Promise<void>((resolve) => server?.close(() => resolve()));
      server = null;
    }
    closeDatabase();
    vi.unstubAllEnvs();
    const dataDir = process.env.OD_DATA_DIR;
    if (dataDir) await rm(path.join(dataDir, 'media-config.json'), { force: true });
  });

  async function seedUser(isAdmin: boolean): Promise<SeededUser> {
    const id = `usr_admin_test_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const email = `${id}@example.test`;
    createUser(getDb(), {
      id,
      email,
      passwordHash: await hashPassword(PASSWORD),
      displayName: isAdmin ? 'Admin test' : 'User test',
    });
    if (isAdmin) adminSetUserAdmin(getDb(), id, true);
    return { id, email };
  }

  async function login(pathname: '/api/admin/login' | '/api/auth/login', user: SeededUser): Promise<string> {
    const response = await fetch(`${baseUrl}${pathname}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: PASSWORD }),
    });
    expect(response.status).toBe(200);
    const body = await response.json() as { token: string };
    return body.token;
  }

  it('accepts the raw bearer returned by admin login for /api/admin/me', async () => {
    const admin = await seedUser(true);
    const token = await login('/api/admin/login', admin);

    const response = await fetch(`${baseUrl}/api/admin/me`, { headers: bearer(token) });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ user: { id: admin.id, isAdmin: true } });
  });

  it('fails closed for missing, malformed, invalid, non-admin, expired, and logged-out sessions', async () => {
    const admin = await seedUser(true);
    const user = await seedUser(false);
    const userToken = await login('/api/auth/login', user);

    const missing = await fetch(`${baseUrl}/api/admin/me`);
    const malformed = await fetch(`${baseUrl}/api/admin/me`, { headers: { Authorization: 'Basic abc' } });
    const invalid = await fetch(`${baseUrl}/api/admin/me`, { headers: bearer('not-a-session-token') });
    const nonAdmin = await fetch(`${baseUrl}/api/admin/me`, { headers: bearer(userToken) });

    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
    expect(invalid.status).toBe(401);
    expect(nonAdmin.status).toBe(403);

    const expiredToken = 'expired-admin-token';
    createSession(getDb(), {
      id: `sess_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
      userId: admin.id,
      tokenHash: hashToken(expiredToken),
      expiresAt: Date.now() - 1,
    });
    const expired = await fetch(`${baseUrl}/api/admin/me`, { headers: bearer(expiredToken) });
    expect(expired.status).toBe(401);

    const adminToken = await login('/api/admin/login', admin);
    const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST', headers: bearer(adminToken) });
    expect(logout.status).toBe(200);
    const afterLogout = await fetch(`${baseUrl}/api/admin/me`, { headers: bearer(adminToken) });
    expect(afterLogout.status).toBe(401);
  });

  it('masks AI keys, preserves them when omitted or blank, and clears only explicitly', async () => {
    const admin = await seedUser(true);
    const token = await login('/api/admin/login', admin);
    upsertAiConfig(getDb(), {
      provider: 'openai',
      baseUrl: 'https://provider.example.test/v1',
      apiKey: 'test-secret-tail-6789',
      model: 'before-model',
      costPerCall: 3,
      enabled: true,
    });

    const read = await fetch(`${baseUrl}/api/admin/ai-config`, { headers: bearer(token) });
    const readBody = await read.json() as Record<string, unknown>;
    expect(read.status).toBe(200);
    expect(readBody).not.toHaveProperty('apiKey');
    expect(readBody).toMatchObject({ apiKeyConfigured: true, apiKeyTail: '6789' });
    expect(JSON.stringify(readBody)).not.toContain('test-secret-tail-6789');

    const update = await fetch(`${baseUrl}/api/admin/ai-config`, {
      method: 'PUT', headers: { ...bearer(token), 'content-type': 'application/json' }, body: JSON.stringify({ model: 'after-model' }),
    });
    expect(update.status).toBe(200);
    expect(getAiConfig(getDb())).toMatchObject({ apiKey: 'test-secret-tail-6789', model: 'after-model' });

    const blank = await fetch(`${baseUrl}/api/admin/ai-config`, {
      method: 'PUT', headers: { ...bearer(token), 'content-type': 'application/json' }, body: JSON.stringify({ apiKey: '' }),
    });
    expect(blank.status).toBe(200);
    expect(getAiConfig(getDb())?.apiKey).toBe('test-secret-tail-6789');

    const clear = await fetch(`${baseUrl}/api/admin/ai-config`, {
      method: 'PUT', headers: { ...bearer(token), 'content-type': 'application/json' }, body: JSON.stringify({ clearApiKey: true }),
    });
    expect(clear.status).toBe(200);
    expect(getAiConfig(getDb())?.apiKey).toBeNull();
  });

  it('keeps masked media reads compatible and restricts global media writes to admins', async () => {
    vi.stubEnv('OD_BFL_API_KEY', '');
    vi.stubEnv('BFL_API_KEY', '');
    const admin = await seedUser(true);
    const user = await seedUser(false);
    const adminToken = await login('/api/admin/login', admin);
    const userToken = await login('/api/auth/login', user);
    await writeConfig(process.cwd(), {
      providers: {
        openai: { apiKey: 'stored-media-key-4321', baseUrl: 'https://before.example.test/v1' },
        bfl: { apiKey: 'stored-bfl-key-9876', baseUrl: 'https://bfl.before.example.test/v1' },
      },
    });

    const deniedRead = await fetch(`${baseUrl}/api/media/config`);
    expect(deniedRead.status).toBe(401);
    const read = await fetch(`${baseUrl}/api/media/config`, { headers: bearer(adminToken) });
    const readBody = await read.json() as { providers: { openai: Record<string, unknown> } };
    expect(read.status).toBe(200);
    expect(readBody.providers.openai).toMatchObject({ configured: true, apiKeyTail: '4321' });
    expect(JSON.stringify(readBody)).not.toContain('stored-media-key-4321');

    const payload = { providers: { openai: { apiKey: 'replacement-media-key', baseUrl: 'https://after.example.test/v1' } } };
    const missing = await fetch(`${baseUrl}/api/media/config`, {
      method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    });
    const nonAdmin = await fetch(`${baseUrl}/api/media/config`, {
      method: 'PUT', headers: { ...bearer(userToken), 'content-type': 'application/json' }, body: JSON.stringify(payload),
    });
    expect(missing.status).toBe(401);
    expect(nonAdmin.status).toBe(403);
    await expect(resolveProviderConfig(process.cwd(), 'openai')).resolves.toMatchObject({ apiKey: 'stored-media-key-4321' });

    const allowed = await fetch(`${baseUrl}/api/media/config`, {
      method: 'PUT', headers: { ...bearer(adminToken), 'content-type': 'application/json' }, body: JSON.stringify(payload),
    });
    const allowedBody = await allowed.json() as Record<string, unknown>;
    expect(allowed.status).toBe(200);
    expect(JSON.stringify(allowedBody)).not.toContain('replacement-media-key');
    await expect(resolveProviderConfig(process.cwd(), 'openai')).resolves.toMatchObject({ apiKey: 'replacement-media-key' });

    const nonSecretUpdate = await fetch(`${baseUrl}/api/media/config`, {
      method: 'PUT',
      headers: { ...bearer(adminToken), 'content-type': 'application/json' },
      body: JSON.stringify({ providers: { openai: { baseUrl: 'https://non-secret-update.example.test/v1' } } }),
    });
    expect(nonSecretUpdate.status).toBe(200);
    await expect(resolveProviderConfig(process.cwd(), 'openai')).resolves.toMatchObject({
      apiKey: 'replacement-media-key',
      baseUrl: 'https://non-secret-update.example.test/v1',
    });

    const cleared = await fetch(`${baseUrl}/api/media/config`, {
      method: 'PUT',
      headers: { ...bearer(adminToken), 'content-type': 'application/json' },
      body: JSON.stringify({
        providers: {
          openai: { clearApiKey: true, baseUrl: '', model: '' },
          bfl: { clearApiKey: true, baseUrl: '', model: '' },
        },
      }),
    });
    const clearedBody = await cleared.json() as { providers: { openai: Record<string, unknown>; bfl: Record<string, unknown> } };
    expect(cleared.status).toBe(200);
    // OpenAI may still report an effective OAuth fallback on a developer
    // machine, but the stored secret is gone (no tail). BFL has no OAuth
    // fallback and therefore pins the full masked clear contract.
    expect(clearedBody.providers.openai).toMatchObject({ apiKeyTail: '', baseUrl: '' });
    expect(clearedBody.providers.bfl).toMatchObject({ configured: false, apiKeyTail: '', baseUrl: '' });
    await expect(resolveProviderConfig(process.cwd(), 'bfl')).resolves.toMatchObject({ apiKey: '', baseUrl: '' });
  });
});
