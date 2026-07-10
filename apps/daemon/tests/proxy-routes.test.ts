import { randomUUID } from 'node:crypto';
import type http from 'node:http';

import { afterEach, beforeAll, afterAll, describe, expect, it, vi } from 'vitest';

import { hashToken } from '../src/auth.js';
import {
  addPoints,
  closeDatabase,
  createSession,
  createUser,
  getDb,
  upsertAiConfig,
  type AiConfig,
} from '../src/db.js';
import { startServer } from '../src/server.js';

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];
type FetchCall = [FetchInput, NonNullable<FetchInit>];
type Provider = AiConfig['provider'];
const realFetch = globalThis.fetch;

interface TestUserSession {
  authHeader: string;
  token: string;
  userId: string;
}

interface SeedConfigOptions {
  provider?: Provider;
  baseUrl?: string | null;
  apiKey?: string | null;
  model?: string;
  costPerCall?: number;
  enabled?: boolean;
}

let testBaseUrl = '';

describe('API proxy routes', () => {
  let server: http.Server;

  beforeAll(async () => {
    const started = await startServer({ port: 0, returnServer: true }) as {
      url: string;
      server: http.Server;
    };
    testBaseUrl = started.url;
    server = started.server;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDatabase();
  });

  it('returns proxy config only to authenticated users and never exposes apiKey', async () => {
    const unauth = await realFetch(`${testBaseUrl}/api/proxy/config`);
    expect(unauth.status).toBe(401);

    const disabledUser = seedUserSession();
    seedAiConfig({
      enabled: false,
      provider: 'openai',
      baseUrl: 'https://api.disabled.example/v1',
      apiKey: 'disabled-test-key',
      model: 'disabled-model',
    });
    const disabled = await realFetch(`${testBaseUrl}/api/proxy/config`, {
      headers: { authorization: disabledUser.authHeader },
    });
    expect(disabled.status).toBe(200);
    await expect(disabled.json()).resolves.toEqual({ enabled: false });

    const enabledUser = seedUserSession();
    seedAiConfig({
      enabled: true,
      provider: 'anthropic',
      baseUrl: 'https://api.anthropic.com',
      apiKey: 'enabled-test-key',
      model: 'claude-test',
    });
    const enabled = await realFetch(`${testBaseUrl}/api/proxy/config`, {
      headers: { authorization: enabledUser.authHeader },
    });
    const body = await enabled.json() as Record<string, unknown>;
    expect(body).toEqual({
      enabled: true,
      provider: 'anthropic',
      model: 'claude-test',
    });
    expect(body).not.toHaveProperty('apiKey');
    expect(body).not.toHaveProperty('baseUrl');
  });

  it('rejects unauthenticated stream requests before fetching upstream', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await realFetch(`${testBaseUrl}/api/proxy/openai/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'hello' }] }),
    });

    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['disabled', { enabled: false, baseUrl: 'https://api.example.com/v1', apiKey: 'test-key' }],
    ['incomplete', { enabled: true, baseUrl: 'https://api.example.com/v1', apiKey: null }],
  ] as const)('returns 503 and skips upstream when AI config is %s', async (_name, config) => {
    const user = seedUserSession();
    seedAiConfig(config);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 402 and skips upstream when the user has insufficient points', async () => {
    const user = seedConfiguredUser({ pointsBalance: 1, costPerCall: 2 });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(402);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(userBalance(user.userId)).toBe(1);
  });

  it('converts OpenAI-compatible CRLF SSE chunks into proxy delta/end events from configured DB values', async () => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'openai-config-key',
      model: 'gpt-configured',
    });
    const fetchMock = vi.fn(() => {
      return Promise.resolve(sseResponse([
        'data: {"choices":[{"delta":',
        'data: {"content":"hi"}}]}',
        '',
        'data: [DONE]',
        '',
      ].join('\r\n')));
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream('openai', user.authHeader, {
      baseUrl: 'https://wrong.example/v1',
      apiKey: 'wrong-body-key',
      model: 'wrong-body-model',
      messages: [{ role: 'user', content: 'hello' }],
    });

    await expect(res.text()).resolves.toContain('event: delta\ndata: {"delta":"hi"}');
    const [upstreamUrl, upstreamInit] = fetchCall(fetchMock);
    expect(String(upstreamUrl)).toBe('https://api.example.com/v1/chat/completions');
    expect(upstreamInit).toEqual(expect.objectContaining({ redirect: 'error' }));
    expect(upstreamInit?.headers).toMatchObject({ Authorization: 'Bearer openai-config-key' });
    expect(JSON.parse(String(upstreamInit?.body))).toMatchObject({ model: 'gpt-configured' });
  });

  it.each([
    [
      'https://api.deepinfra.com/v1/openai',
      'https://api.deepinfra.com/v1/openai/chat/completions',
    ],
    [
      'https://api.deepinfra.com/v1/openai/',
      'https://api.deepinfra.com/v1/openai/chat/completions',
    ],
    [
      'https://openrouter.ai/api/v1',
      'https://openrouter.ai/api/v1/chat/completions',
    ],
    [
      'https://api.openai.com',
      'https://api.openai.com/v1/chat/completions',
    ],
    [
      'https://api.openai.com/',
      'https://api.openai.com/v1/chat/completions',
    ],
  ])('routes OpenAI configured baseUrl %s to %s', async (input, expected) => {
    const user = seedConfiguredUser({ provider: 'openai', baseUrl: input });
    const fetchMock = vi.fn(() => Promise.resolve(sseResponse('data: [DONE]\n\n')));
    vi.stubGlobal('fetch', fetchMock);

    await postStream('openai', user.authHeader);

    expect(String(fetchCall(fetchMock)[0])).toBe(expected);
  });

  it.each([
    [
      'https://api.anthropic.com',
      'https://api.anthropic.com/v1/messages',
    ],
    [
      'https://api.deepseek.com/anthropic',
      'https://api.deepseek.com/anthropic/v1/messages',
    ],
    [
      'https://api.minimaxi.com/anthropic',
      'https://api.minimaxi.com/anthropic/v1/messages',
    ],
    [
      'https://token-plan-cn.xiaomimimo.com/anthropic',
      'https://token-plan-cn.xiaomimimo.com/anthropic/v1/messages',
    ],
  ])('routes Anthropic configured baseUrl %s to %s', async (input, expected) => {
    const user = seedConfiguredUser({ provider: 'anthropic', baseUrl: input, model: 'claude-test' });
    const fetchMock = vi.fn(() => Promise.resolve(sseResponse('event: message_stop\ndata: {"type":"message_stop"}\n\n')));
    vi.stubGlobal('fetch', fetchMock);

    await postStream('anthropic', user.authHeader);

    expect(String(fetchCall(fetchMock)[0])).toBe(expected);
  });

  it('allows loopback API base URLs for local OpenAI-compatible providers', async () => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: 'http://localhost:11434/v1',
      apiKey: 'local-test-key',
      model: 'llama-local',
    });
    const fetchMock = vi.fn(() => Promise.resolve(sseResponse('data: [DONE]\n\n')));
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toContain('event: end');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:11434/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer local-test-key' }),
        redirect: 'error',
      }),
    );
  });

  it('allows IPv4-mapped loopback API base URLs for local OpenAI-compatible providers', async () => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: 'http://[::ffff:127.0.0.1]:11434/v1',
      model: 'llama-local',
    });
    const fetchMock = vi.fn(() => Promise.resolve(sseResponse('data: [DONE]\n\n')));
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toContain('event: end');
    expect(String(fetchCall(fetchMock)[0])).toBe(
      'http://[::ffff:7f00:1]:11434/v1/chat/completions',
    );
  });

  it('blocks private network API base URLs before proxying', async () => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: 'http://192.168.1.50:11434/v1',
      model: 'private-model',
    });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(403);
    await expect(res.text()).resolves.toContain('Internal IPs blocked');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    'http://0.0.0.0:11434/v1',
    'http://100.64.0.1:11434/v1',
    'http://169.254.169.254/latest/meta-data',
    'http://224.0.0.1:11434/v1',
    'http://[::]/v1',
    'http://[::ffff:192.168.1.50]:11434/v1',
    'http://[fd00::1]:11434/v1',
    'http://[fe80::1]:11434/v1',
  ])('blocks local and private API base URL form %s before proxying', async (privateBaseUrl) => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: privateBaseUrl,
      model: 'private-model',
    });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(403);
    await expect(res.text()).resolves.toContain('Internal IPs blocked');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('surfaces OpenAI-compatible in-stream error frames', async () => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: 'https://api.example.com/v1',
      model: 'bad-model',
    });
    vi.stubGlobal('fetch', vi.fn(() => {
      return Promise.resolve(sseResponse('data: {"error":{"message":"bad model"}}\n\n'));
    }));

    const res = await postStream('openai', user.authHeader);

    await expect(res.text()).resolves.toContain('event: error');
  });

  it('uses Azure deployment URLs and api-key auth', async () => {
    const user = seedConfiguredUser({
      provider: 'azure',
      baseUrl: 'https://resource.openai.azure.com',
      apiKey: 'azure-config-key',
      model: 'deployment-one',
    });
    const fetchMock = vi.fn(() => Promise.resolve(sseResponse('data: [DONE]\n\n')));
    vi.stubGlobal('fetch', fetchMock);

    await postStream('azure', user.authHeader, {
      apiVersion: '2024-10-21',
      messages: [{ role: 'user', content: 'hello' }],
    });

    const [upstreamUrl, upstreamInit] = fetchCall(fetchMock);
    expect(String(upstreamUrl)).toBe(
      'https://resource.openai.azure.com/openai/deployments/deployment-one/chat/completions?api-version=2024-10-21',
    );
    expect(upstreamInit?.headers).toMatchObject({ 'api-key': 'azure-config-key' });
    expect(upstreamInit?.redirect).toBe('error');
  });

  it.each([
    ['anthropic', 'https://api.anthropic.com/v1/messages'],
    ['openai', 'https://api.openai.com/v1/chat/completions'],
    [
      'azure',
      'https://resource.openai.azure.com/openai/deployments/model-one/chat/completions?api-version=2024-10-21',
    ],
    [
      'google',
      'https://generativelanguage.googleapis.com/v1beta/models/model-one:streamGenerateContent?alt=sse',
    ],
  ] as const)('disables upstream redirects for %s proxy requests', async (provider, expectedUrl) => {
    const user = seedConfiguredUser({
      provider,
      baseUrl:
        provider === 'azure'
          ? 'https://resource.openai.azure.com'
          : provider === 'google'
            ? 'https://generativelanguage.googleapis.com'
            : provider === 'anthropic'
              ? 'https://api.anthropic.com'
              : 'https://api.openai.com',
      model: 'model-one',
    });
    const fetchMock = vi.fn((input: FetchInput, init?: FetchInit) => {
      const url = String(input);
      if (url === expectedUrl && init?.redirect === 'error') {
        return Promise.reject(new TypeError('fetch failed: redirect blocked'));
      }
      return Promise.resolve(sseResponse('data: [DONE]\n\n'));
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream(provider, user.authHeader, {
      apiVersion: provider === 'azure' ? '2024-10-21' : undefined,
      messages: [{ role: 'user', content: 'hello' }],
    });

    const text = await res.text();
    expect(text).toContain('event: error');
    const [upstreamUrl, upstreamInit] = fetchCall(fetchMock);
    expect(String(upstreamUrl)).toBe(expectedUrl);
    expect(upstreamInit?.redirect).toBe('error');
  });

  it('keeps the default Azure api-version for deployment URLs when the field is blank', async () => {
    const user = seedConfiguredUser({
      provider: 'azure',
      baseUrl: 'https://resource.openai.azure.com',
      model: 'deployment-one',
    });
    const fetchMock = vi.fn(() => Promise.resolve(sseResponse('data: [DONE]\n\n')));
    vi.stubGlobal('fetch', fetchMock);

    await postStream('azure', user.authHeader, {
      apiVersion: '',
      messages: [{ role: 'user', content: 'hello' }],
    });

    const [upstreamUrl] = fetchCall(fetchMock);
    expect(String(upstreamUrl)).toBe(
      'https://resource.openai.azure.com/openai/deployments/deployment-one/chat/completions?api-version=2024-10-21',
    );
  });

  it('omits Azure api-version for OpenAI-compatible v1 paths when the field is blank', async () => {
    const user = seedConfiguredUser({
      provider: 'azure',
      baseUrl: 'https://resource.services.ai.azure.com/api/projects/project/openai/v1',
      model: 'deployment-one',
    });
    const fetchMock = vi.fn(() => Promise.resolve(sseResponse('data: [DONE]\n\n')));
    vi.stubGlobal('fetch', fetchMock);

    await postStream('azure', user.authHeader, {
      apiVersion: '',
      messages: [{ role: 'user', content: 'hello' }],
    });

    const [upstreamUrl, upstreamInit] = fetchCall(fetchMock);
    expect(String(upstreamUrl)).toBe(
      'https://resource.services.ai.azure.com/api/projects/project/openai/v1/chat/completions',
    );
    expect(JSON.parse(String(upstreamInit?.body))).toMatchObject({
      model: 'deployment-one',
    });
  });

  it('removes copied Azure api-version query params for OpenAI-compatible v1 paths when the field is blank', async () => {
    const user = seedConfiguredUser({
      provider: 'azure',
      baseUrl:
        'https://resource.services.ai.azure.com/api/projects/project/openai/v1?api-version=2024-10-21',
      model: 'deployment-one',
    });
    const fetchMock = vi.fn(() => Promise.resolve(sseResponse('data: [DONE]\n\n')));
    vi.stubGlobal('fetch', fetchMock);

    await postStream('azure', user.authHeader, {
      apiVersion: '',
      messages: [{ role: 'user', content: 'hello' }],
    });

    const [upstreamUrl] = fetchCall(fetchMock);
    expect(String(upstreamUrl)).toBe(
      'https://resource.services.ai.azure.com/api/projects/project/openai/v1/chat/completions',
    );
  });

  it('surfaces Gemini safety blocks as proxy errors', async () => {
    const user = seedConfiguredUser({
      provider: 'google',
      baseUrl: 'https://generativelanguage.googleapis.com',
      model: 'gemini-2.0-flash',
    });
    vi.stubGlobal('fetch', vi.fn(() => {
      return Promise.resolve(sseResponse('data: {"promptFeedback":{"blockReason":"SAFETY"}}\n\n'));
    }));

    const res = await postStream('google', user.authHeader);

    await expect(res.text()).resolves.toContain('event: error');
  });

  it('forwards maxTokens to Gemini generation config', async () => {
    const user = seedConfiguredUser({
      provider: 'google',
      baseUrl: 'https://generativelanguage.googleapis.com',
      model: 'gemini-2.0-flash',
    });
    const fetchMock = vi.fn(() => {
      return Promise.resolve(sseResponse('data: {"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}\n\n'));
    });
    vi.stubGlobal('fetch', fetchMock);

    await postStream('google', user.authHeader, {
      maxTokens: 1234,
      messages: [{ role: 'user', content: 'hello' }],
    });

    const [, upstreamInit] = fetchCall(fetchMock);
    expect(upstreamInit?.redirect).toBe('error');
    expect(JSON.parse(String(upstreamInit?.body))).toMatchObject({
      generationConfig: { maxOutputTokens: 1234 },
    });
  });

  it('consumes exactly once and decreases balance for a successful OpenAI configured call', async () => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: 'https://api.example.com/v1',
      model: 'gpt-success',
      pointsBalance: 10,
      costPerCall: 3,
    });
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(sseResponse('data: [DONE]\n\n'))));

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toContain('event: end');
    expect(userBalance(user.userId)).toBe(7);
    const consumes = pointTransactions(user.userId).filter((tx) => tx.kind === 'consume');
    expect(consumes).toHaveLength(1);
    expect(consumes[0]).toMatchObject({ amount: -3, description: 'AI design (openai)' });
  });

  it('refunds consumed points when upstream returns non-2xx', async () => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: 'https://api.example.com/v1',
      model: 'gpt-upstream-error',
      pointsBalance: 10,
      costPerCall: 4,
    });
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('bad upstream', { status: 500 }))));

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toContain('event: error');
    expect(userBalance(user.userId)).toBe(10);
    expect(pointTransactions(user.userId).filter((tx) => tx.kind === 'consume')).toHaveLength(1);
    expect(pointTransactions(user.userId).filter((tx) => tx.kind === 'refund')).toHaveLength(1);
  });

  it('refunds consumed points when an OpenAI stream closes without [DONE]', async () => {
    const user = seedConfiguredUser({
      provider: 'openai',
      baseUrl: 'https://api.example.com/v1',
      model: 'gpt-aborted',
      pointsBalance: 10,
      costPerCall: 5,
    });
    vi.stubGlobal('fetch', vi.fn(() => {
      return Promise.resolve(sseResponse('data: {"choices":[{"delta":{"content":"partial"}}]}\n\n'));
    }));

    const res = await postStream('openai', user.authHeader);

    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('event: delta');
    expect(text).toContain('event: error');
    expect(userBalance(user.userId)).toBe(10);
    expect(pointTransactions(user.userId).filter((tx) => tx.kind === 'consume')).toHaveLength(1);
    expect(pointTransactions(user.userId).filter((tx) => tx.kind === 'refund')).toHaveLength(1);
  });

  it('converts Ollama NDJSON into proxy delta/end events', async () => {
    const user = seedConfiguredUser({
      provider: 'ollama',
      baseUrl: 'http://localhost:11434',
      apiKey: 'ollama-config-key',
      model: 'llama3',
    });
    const fetchMock = vi.fn(() => {
      return Promise.resolve(ndjsonResponse([
        JSON.stringify({ message: { content: 'hel' }, done: false }),
        JSON.stringify({ message: { content: 'lo' }, done: false }),
        JSON.stringify({ done: true }),
        '',
      ].join('\n')));
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await postStream('ollama', user.authHeader);

    const text = await res.text();
    expect(text).toContain('event: delta\ndata: {"delta":"hel"}');
    expect(text).toContain('event: delta\ndata: {"delta":"lo"}');
    expect(text).toContain('event: end');
    const [upstreamUrl, upstreamInit] = fetchCall(fetchMock);
    expect(String(upstreamUrl)).toBe('http://localhost:11434/api/chat');
    expect(upstreamInit?.headers).toMatchObject({ Authorization: 'Bearer ollama-config-key' });
  });
});

async function postStream(
  provider: Provider,
  authHeader: string | undefined,
  body: Record<string, unknown> = { messages: [{ role: 'user', content: 'hello' }] },
): Promise<Response> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (authHeader) headers.authorization = authHeader;
  return await realFetch(`${testBaseUrl}/api/proxy/${provider}/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

function compactId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function seedConfiguredUser(options: SeedConfigOptions & { pointsBalance?: number } = {}): TestUserSession {
  const user = seedUserSession(options.pointsBalance ?? 100);
  seedAiConfig(options);
  return user;
}

function seedUserSession(pointsBalance = 100): TestUserSession {
  const db = getDb();
  const userId = compactId('usr_proxy');
  const token = compactId('tok_proxy');
  const now = Date.now();

  createUser(db, {
    id: userId,
    email: `${userId}@x.test`,
    passwordHash: 'h',
    displayName: 'Proxy route test',
  });
  if (pointsBalance > 0) {
    addPoints(db, userId, pointsBalance, 'proxy route test balance');
  }
  createSession(db, {
    id: compactId('sess_proxy'),
    userId,
    tokenHash: hashToken(token),
    expiresAt: now + 3_600_000,
  });

  return {
    authHeader: `Bearer ${token}`,
    token,
    userId,
  };
}

function seedAiConfig(options: SeedConfigOptions = {}): void {
  upsertAiConfig(getDb(), {
    provider: options.provider ?? 'openai',
    baseUrl: options.baseUrl === undefined ? 'https://api.example.com/v1' : options.baseUrl,
    apiKey: options.apiKey === undefined ? 'proxy-test-key' : options.apiKey,
    model: options.model ?? 'model-one',
    costPerCall: options.costPerCall ?? 0,
    enabled: options.enabled ?? true,
  });
}

function userBalance(userId: string): number {
  const row = getDb()
    .prepare(`SELECT points_balance AS pointsBalance FROM users WHERE id = ?`)
    .get(userId) as { pointsBalance: number };
  return row.pointsBalance;
}

function pointTransactions(userId: string): Array<{ kind: string; amount: number; description: string }> {
  return getDb()
    .prepare(
      `SELECT kind, amount, description
         FROM point_transactions
        WHERE user_id = ?
        ORDER BY created_at ASC, id ASC`,
    )
    .all(userId) as Array<{ kind: string; amount: number; description: string }>;
}

function fetchCall(fetchMock: { mock: { calls: unknown[] } }, index = 0): FetchCall {
  const call = fetchMock.mock.calls[index];
  expect(call).toBeDefined();
  return call as FetchCall;
}

function sseResponse(text: string): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(text));
        controller.close();
      },
    }),
    {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    },
  );
}

function ndjsonResponse(text: string): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(text));
        controller.close();
      },
    }),
    {
      status: 200,
      headers: { 'content-type': 'application/x-ndjson' },
    },
  );
}
