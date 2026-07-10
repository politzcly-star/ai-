import type http from 'node:http';
import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { hashToken } from '../src/auth.js';
import {
  closeDatabase,
  createSession,
  createUser,
  getDb,
} from '../src/db.js';
import { startServer } from '../src/server.js';

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];

interface StartedServer {
  url: string;
  server: http.Server;
}

const realFetch = globalThis.fetch;
let baseUrl = '';
let server: http.Server;
let authHeader = '';

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
}

function passThroughOrUpstream(
  handler: (url: string, init?: FetchInit) => Response | Promise<Response>,
) {
  return vi.fn((input: FetchInput, init?: FetchInit) => {
    const url = String(input);
    if (url.startsWith(baseUrl)) return realFetch(input, init);
    return Promise.resolve(handler(url, init));
  });
}

async function postJson(path: string, body: unknown): Promise<Response> {
  return realFetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      authorization: authHeader,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

function compactId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function seedAuthHeader(): string {
  const db = getDb();
  const userId = compactId('usr_provider_diag');
  const token = compactId('tok_provider_diag');

  createUser(db, {
    id: userId,
    email: `${userId}@x.test`,
    passwordHash: 'h',
    displayName: 'Provider diagnostics route test',
  });
  createSession(db, {
    id: compactId('sess_provider_diag'),
    userId,
    tokenHash: hashToken(token),
    expiresAt: Date.now() + 3_600_000,
  });

  return `Bearer ${token}`;
}

describe('provider diagnostics routes', () => {
  beforeAll(async () => {
    const started = (await startServer({ port: 0, returnServer: true })) as StartedServer;
    baseUrl = started.url;
    server = started.server;
    authHeader = seedAuthHeader();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDatabase();
  });

  it('rejects provider model discovery without baseUrl and apiKey', async () => {
    const res = await postJson('/api/provider/models', {
      protocol: 'openai',
    });

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({
      error: {
        code: 'BAD_REQUEST',
        message: 'baseUrl and apiKey are required',
      },
    });
  });

  it('rejects provider connection tests without baseUrl, apiKey, and model', async () => {
    const res = await postJson('/api/test/connection', {
      mode: 'provider',
      protocol: 'openai',
    });

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({
      error: {
        code: 'BAD_REQUEST',
        message: 'baseUrl, apiKey, and model are required',
      },
    });
  });

  it('rejects blank agent ids as malformed requests', async () => {
    const res = await postJson('/api/test/connection', {
      mode: 'agent',
      agentId: '   ',
    });

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({
      error: {
        code: 'BAD_REQUEST',
        message: 'agentId is required',
      },
    });
  });

  it('reports unknown agent ids as agent_not_installed results', async () => {
    const res = await postJson('/api/test/connection', {
      mode: 'agent',
      agentId: 'this-agent-does-not-exist',
    });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      ok: false,
      kind: 'agent_not_installed',
      agentName: 'this-agent-does-not-exist',
      model: 'default',
      detail: 'Unknown agent id: this-agent-does-not-exist',
    });
  });

  it('reports invalid custom agent models before spawning an agent', async () => {
    const res = await postJson('/api/test/connection', {
      mode: 'agent',
      agentId: 'codex',
      model: '--not-a-model',
    });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      ok: false,
      kind: 'invalid_model_id',
      model: '--not-a-model',
      agentName: 'Codex CLI',
      detail: 'Invalid custom model id. Use a model id that starts with a letter or number and contains no spaces.',
    });
  });

  it('lists OpenAI-compatible provider models', async () => {
    const fetchMock = passThroughOrUpstream((url, init) => {
      expect(url).toBe('https://api.openai.com/v1/models');
      expect((init?.headers as Record<string, string>).authorization).toBe(
        'Bearer sk-openai-test',
      );
      return jsonResponse({ data: [{ id: 'gpt-test' }] }, { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await postJson('/api/provider/models', {
      protocol: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-openai-test',
    });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      ok: true,
      kind: 'success',
      models: [{ id: 'gpt-test', label: 'gpt-test' }],
      status: 200,
    });
  });
});
