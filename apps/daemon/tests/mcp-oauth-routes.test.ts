import type http from 'node:http';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readMcpConfig, type McpServerConfig } from '../src/mcp-config.js';
import { hashToken } from '../src/auth.js';
import { closeDatabase, createSession, createUser, getDb } from '../src/db.js';
import { startServer } from '../src/server.js';
import { PendingAuthCache } from '../src/mcp-oauth.js';
import { registerMcpOAuthRoutes } from '../src/mcp-oauth-routes.js';
import { clearToken, getToken, setToken, type StoredMcpToken } from '../src/mcp-tokens.js';

const mcpConfigMockState = vi.hoisted(() => ({
  servers: [] as Array<Record<string, unknown>>,
}));

vi.mock('../src/mcp-config.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/mcp-config.js')>();
  return {
    ...actual,
    readMcpConfig: vi.fn(async () => ({ servers: mcpConfigMockState.servers })),
  };
});

type StartedServer = {
  url: string;
  server: http.Server;
};

type JsonObject = Record<string, unknown>;
type FetchInput = Parameters<typeof fetch>[0];

const realFetch = globalThis.fetch;
const dataDir = process.env.OD_DATA_DIR;

function requireDataDir(): string {
  if (!dataDir) throw new Error('OD_DATA_DIR is required for daemon route tests');
  return dataDir;
}

function setMcpServers(servers: McpServerConfig[]): void {
  mcpConfigMockState.servers = servers as unknown as Array<Record<string, unknown>>;
}

function compactId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function seedAuthHeader(): string {
  const db = getDb();
  const userId = compactId('usr_mcp_oauth');
  const token = compactId('tok_mcp_oauth');
  createUser(db, {
    id: userId,
    email: `${userId}@x.test`,
    passwordHash: 'h',
    displayName: 'MCP OAuth route test',
  });
  createSession(db, {
    id: compactId('sess_mcp_oauth'),
    userId,
    tokenHash: hashToken(token),
    expiresAt: Date.now() + 3_600_000,
  });
  return `Bearer ${token}`;
}

function jsonResponse(body: JsonObject, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function readJson(res: Response): Promise<JsonObject> {
  return (await res.json()) as JsonObject;
}

async function startExpressTestServer(app: express.Express): Promise<StartedServer> {
  const server = await new Promise<http.Server>((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const addr = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${addr.port}` };
}

function urlOf(input: FetchInput): string {
  return typeof input === 'string'
    ? input
    : input instanceof URL
      ? input.toString()
      : input.url;
}

describe('/api/mcp/oauth routes', () => {
  let server: http.Server | null = null;
  let baseUrl = '';
  let authHeader = '';

  beforeEach(async () => {
    setMcpServers([]);
    const dir = requireDataDir();
    await Promise.all([
      clearToken(dir, 'route-status-token'),
      clearToken(dir, 'route-disconnect-token'),
      clearToken(dir, 'route-no-token'),
    ]);

    const started = (await startServer({ port: 0, returnServer: true })) as StartedServer;
    server = started.server;
    baseUrl = started.url;
    authHeader = seedAuthHeader();
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();

    if (server) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => (error ? reject(error) : resolve()));
      });
      server = null;
    }
    closeDatabase();
  });

  function sameOriginHeaders(extra: Record<string, string> = {}): Record<string, string> {
    return { origin: baseUrl, authorization: authHeader, ...extra };
  }

  async function postJson(path: string, body: unknown): Promise<Response> {
    return fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: sameOriginHeaders({ 'content-type': 'application/json' }),
      body: JSON.stringify(body),
    });
  }

  it('rejects hostile Origin before protected route helpers in the real server', async () => {
    const readMcpConfigMock = vi.mocked(readMcpConfig);
    readMcpConfigMock.mockClear();
    const hostileJsonHeaders = {
      origin: 'https://evil.com',
      authorization: authHeader,
      'content-type': 'application/json',
    };

    const startRes = await fetch(`${baseUrl}/api/mcp/oauth/start`, {
      method: 'POST',
      headers: hostileJsonHeaders,
      body: JSON.stringify({ serverId: 'route-http-server' }),
    });
    const statusRes = await fetch(
      `${baseUrl}/api/mcp/oauth/status?serverId=route-status-token`,
      {
        headers: {
          origin: 'https://evil.com',
          authorization: authHeader,
        },
      },
    );
    const disconnectRes = await fetch(`${baseUrl}/api/mcp/oauth/disconnect`, {
      method: 'POST',
      headers: hostileJsonHeaders,
      body: JSON.stringify({ serverId: 'route-disconnect-token' }),
    });

    expect(startRes.status).toBe(403);
    expect(await readJson(startRes)).toEqual({
      error: 'Cross-origin requests are not allowed',
    });
    expect(statusRes.status).toBe(403);
    expect(await readJson(statusRes)).toEqual({
      error: 'Cross-origin requests are not allowed',
    });
    expect(disconnectRes.status).toBe(403);
    expect(await readJson(disconnectRes)).toEqual({
      error: 'Cross-origin requests are not allowed',
    });
    expect(readMcpConfigMock).not.toHaveBeenCalled();
  });

  it('rejects hostile Origin at the OAuth route same-origin gate before helpers', async () => {
    const app = express();
    app.use(express.json());
    let resolvedPort: number | null = null;
    const readConfig = vi.fn(async () => ({ servers: [] }));
    const beginAuth = vi.fn(async () => {
      throw new Error('beginAuth should not be called');
    });
    const getTokenMock = vi.fn(async () => null);
    const clearTokenMock = vi.fn(async () => undefined);
    registerMcpOAuthRoutes(app, {
      dataDir: 'route-test-data-dir',
      resolvedPort: () => resolvedPort,
      readMcpConfig: readConfig,
      beginAuth,
      getToken: getTokenMock,
      clearToken: clearTokenMock,
    });
    const direct = await startExpressTestServer(app);
    resolvedPort = Number(new URL(direct.url).port);
    try {
      const hostileJsonHeaders = {
        origin: 'https://evil.com',
        authorization: authHeader,
        'content-type': 'application/json',
      };

      const startRes = await fetch(`${direct.url}/api/mcp/oauth/start`, {
        method: 'POST',
        headers: hostileJsonHeaders,
        body: JSON.stringify({ serverId: 'route-http-server' }),
      });
      const statusRes = await fetch(
        `${direct.url}/api/mcp/oauth/status?serverId=route-status-token`,
        {
          headers: {
            origin: 'https://evil.com',
            authorization: authHeader,
          },
        },
      );
      const disconnectRes = await fetch(`${direct.url}/api/mcp/oauth/disconnect`, {
        method: 'POST',
        headers: hostileJsonHeaders,
        body: JSON.stringify({ serverId: 'route-disconnect-token' }),
      });

      expect(startRes.status).toBe(403);
      expect(await readJson(startRes)).toEqual({
        error: 'cross-origin request rejected',
      });
      expect(statusRes.status).toBe(403);
      expect(await readJson(statusRes)).toEqual({
        error: 'cross-origin request rejected',
      });
      expect(disconnectRes.status).toBe(403);
      expect(await readJson(disconnectRes)).toEqual({
        error: 'cross-origin request rejected',
      });
      expect(readConfig).not.toHaveBeenCalled();
      expect(beginAuth).not.toHaveBeenCalled();
      expect(getTokenMock).not.toHaveBeenCalled();
      expect(clearTokenMock).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve, reject) => {
        direct.server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  describe('GET /api/mcp/oauth/status', () => {
    it('returns 400 when serverId is missing', async () => {
      const res = await fetch(`${baseUrl}/api/mcp/oauth/status`, {
        headers: sameOriginHeaders(),
      });

      expect(res.status).toBe(400);
      expect(await readJson(res)).toEqual({ error: 'serverId is required' });
    });

    it('returns connected:false when no token exists', async () => {
      const res = await fetch(`${baseUrl}/api/mcp/oauth/status?serverId=route-no-token`, {
        headers: sameOriginHeaders(),
      });

      expect(res.status).toBe(200);
      expect(await readJson(res)).toEqual({ connected: false });
    });

    it('returns token metadata without exposing the access token', async () => {
      const savedAt = 1_700_000_000_000;
      const expiresAt = savedAt + 3_600_000;
      await setToken(requireDataDir(), 'route-status-token', {
        accessToken: 'dummy-access-token',
        refreshToken: 'dummy-refresh-token',
        tokenType: 'Bearer',
        scope: 'read write',
        expiresAt,
        savedAt,
      });

      const res = await fetch(
        `${baseUrl}/api/mcp/oauth/status?serverId=route-status-token`,
        { headers: sameOriginHeaders() },
      );

      expect(res.status).toBe(200);
      const body = await readJson(res);
      expect(body).toEqual({
        connected: true,
        expiresAt,
        scope: 'read write',
        savedAt,
      });
      expect(body).not.toHaveProperty('accessToken');
      expect(body).not.toHaveProperty('refreshToken');
    });
  });

  describe('POST /api/mcp/oauth/disconnect', () => {
    it('returns 400 when serverId is missing', async () => {
      const res = await postJson('/api/mcp/oauth/disconnect', {});

      expect(res.status).toBe(400);
      expect(await readJson(res)).toEqual({ error: 'serverId is required' });
    });

    it('clears the stored token and returns ok:true', async () => {
      await setToken(requireDataDir(), 'route-disconnect-token', {
        accessToken: 'dummy-access-token',
        tokenType: 'Bearer',
        savedAt: 1_700_000_000_000,
      });

      const res = await postJson('/api/mcp/oauth/disconnect', {
        serverId: 'route-disconnect-token',
      });

      expect(res.status).toBe(200);
      expect(await readJson(res)).toEqual({ ok: true });
      expect(await getToken(requireDataDir(), 'route-disconnect-token')).toBeNull();
    });
  });

  describe('POST /api/mcp/oauth/start', () => {
    it('returns 404 for an unknown serverId', async () => {
      setMcpServers([]);

      const res = await postJson('/api/mcp/oauth/start', { serverId: 'missing-server' });

      expect(res.status).toBe(404);
      expect(await readJson(res)).toEqual({ error: 'unknown serverId missing-server' });
    });

    it('returns 400 for non-http/sse transports', async () => {
      setMcpServers([
        {
          id: 'stdio-server',
          transport: 'stdio',
          enabled: true,
          command: 'node',
        },
      ]);

      const res = await postJson('/api/mcp/oauth/start', { serverId: 'stdio-server' });

      expect(res.status).toBe(400);
      expect(await readJson(res)).toEqual({
        error: 'OAuth flow only applies to http/sse transports',
      });
    });

    it('returns 400 when the configured http/sse server has no URL', async () => {
      setMcpServers([
        {
          id: 'missing-url-server',
          transport: 'http',
          enabled: true,
        } as McpServerConfig,
      ]);

      const res = await postJson('/api/mcp/oauth/start', {
        serverId: 'missing-url-server',
      });

      expect(res.status).toBe(400);
      expect(await readJson(res)).toEqual({ error: 'server has no URL configured' });
    });

    it('returns authorizeUrl, state, and redirectUri on a mocked successful start', async () => {
      setMcpServers([
        {
          id: 'route-http-server',
          transport: 'http',
          enabled: true,
          url: 'https://mcp.example.com/mcp',
        },
      ]);

      vi.stubGlobal('fetch', vi.fn(async (input: FetchInput, init?: RequestInit) => {
        const url = urlOf(input);
        if (url.startsWith(baseUrl)) return realFetch(input, init);

        if (url === 'https://mcp.example.com/.well-known/oauth-protected-resource/mcp') {
          return jsonResponse({
            resource: 'https://mcp.example.com/mcp',
            authorization_servers: ['https://auth.example.com'],
            scopes_supported: ['mcp:tools'],
          });
        }
        if (url === 'https://auth.example.com/.well-known/oauth-authorization-server') {
          return jsonResponse({
            issuer: 'https://auth.example.com',
            authorization_endpoint: 'https://auth.example.com/authorize',
            token_endpoint: 'https://auth.example.com/token',
            registration_endpoint: 'https://auth.example.com/register',
          });
        }
        if (url === 'https://auth.example.com/register') {
          expect(init?.method).toBe('POST');
          const body = JSON.parse(String(init?.body)) as { redirect_uris?: string[] };
          expect(body.redirect_uris).toEqual([
            `${baseUrl}/api/mcp/oauth/callback`,
          ]);
          return jsonResponse({ client_id: 'route-client-id' }, 201);
        }
        return new Response(`unexpected fetch ${url}`, { status: 404 });
      }));

      const res = await postJson('/api/mcp/oauth/start', {
        serverId: 'route-http-server',
      });

      expect(res.status).toBe(200);
      const body = await readJson(res);
      expect(body.redirectUri).toBe(`${baseUrl}/api/mcp/oauth/callback`);
      expect(typeof body.state).toBe('string');
      expect(String(body.state).length).toBeGreaterThan(20);
      expect(typeof body.authorizeUrl).toBe('string');

      const authorizeUrl = new URL(String(body.authorizeUrl));
      expect(authorizeUrl.origin + authorizeUrl.pathname).toBe(
        'https://auth.example.com/authorize',
      );
      expect(authorizeUrl.searchParams.get('client_id')).toBe('route-client-id');
      expect(authorizeUrl.searchParams.get('state')).toBe(body.state);
      expect(authorizeUrl.searchParams.get('redirect_uri')).toBe(body.redirectUri);
      expect(authorizeUrl.searchParams.get('scope')).toBe('mcp:tools');
      expect(authorizeUrl.searchParams.get('resource')).toBe('https://mcp.example.com/mcp');
      expect(authorizeUrl.searchParams.get('code_challenge_method')).toBe('S256');
      expect(authorizeUrl.searchParams.get('code_challenge')).toBeTruthy();
    });
  });

  describe('GET /api/mcp/oauth/callback', () => {
    it('returns 400 HTML when code or state is missing', async () => {
      const res = await fetch(`${baseUrl}/api/mcp/oauth/callback`, {
        headers: { authorization: authHeader },
      });
      const html = await res.text();

      expect(res.status).toBe(400);
      expect(res.headers.get('content-type')).toContain('text/html');
      expect(html).toContain('Authorization failed');
      expect(html).toContain('Missing code or state');
    });

    it('returns 400 HTML for unknown or expired state', async () => {
      const res = await fetch(
        `${baseUrl}/api/mcp/oauth/callback?code=dummy-code&state=expired-state`,
        { headers: { authorization: authHeader } },
      );
      const html = await res.text();

      expect(res.status).toBe(400);
      expect(res.headers.get('content-type')).toContain('text/html');
      expect(html).toContain('Authorization failed');
      expect(html).toContain('Auth state expired or already used');
    });

    it('exchanges a valid callback code, stores the token, and reports connected status', async () => {
      const app = express();
      app.use(express.json());
      const pendingAuthCache = new PendingAuthCache();
      const state = 'route-callback-state';
      pendingAuthCache.put(state, {
        serverId: 'route-callback-server',
        authServerIssuer: 'https://auth.example.com',
        tokenEndpoint: 'https://auth.example.com/token',
        clientId: 'route-client-id',
        clientSecret: 'route-client-secret',
        redirectUri: 'http://127.0.0.1/callback',
        codeVerifier: 'route-code-verifier',
        scope: 'mcp:tools',
        resourceUrl: 'https://mcp.example.com/mcp',
        createdAt: Date.now(),
      });
      const tokens = new Map<string, StoredMcpToken>();
      const exchangeCodeForToken = vi.fn(async (input) => {
        expect(input).toEqual({
          tokenEndpoint: 'https://auth.example.com/token',
          clientId: 'route-client-id',
          clientSecret: 'route-client-secret',
          redirectUri: 'http://127.0.0.1/callback',
          code: 'route-auth-code',
          codeVerifier: 'route-code-verifier',
          resource: 'https://mcp.example.com/mcp',
        });
        return {
          access_token: 'mock-access-token',
          refresh_token: 'mock-refresh-token',
          token_type: 'Bearer',
          expires_in: 3600,
          scope: 'mcp:tools',
        };
      });
      const setTokenMock = vi.fn(async (_dataDir: string, serverId: string, token: StoredMcpToken) => {
        tokens.set(serverId, token);
      });
      const getTokenMock = vi.fn(async (_dataDir: string, serverId: string) => tokens.get(serverId) ?? null);

      registerMcpOAuthRoutes(app, {
        dataDir: 'route-test-data-dir',
        resolvedPort: 0,
        pendingAuthCache,
        exchangeCodeForToken,
        setToken: setTokenMock,
        getToken: getTokenMock,
        isLocalSameOrigin: () => true,
      });

      const direct = await startExpressTestServer(app);
      try {
        const callbackRes = await fetch(
          `${direct.url}/api/mcp/oauth/callback?code=route-auth-code&state=${state}`,
        );
        const html = await callbackRes.text();

        expect(callbackRes.status).toBe(200);
        expect(callbackRes.headers.get('content-type')).toContain('text/html');
        expect(html).toContain('Connected');
        expect(html).toContain('route-callback-server');
        expect(html).not.toContain('mock-access-token');
        expect(html).not.toContain('mock-refresh-token');

        expect(exchangeCodeForToken).toHaveBeenCalledTimes(1);
        expect(setTokenMock).toHaveBeenCalledTimes(1);
        expect(setTokenMock.mock.calls[0]?.[0]).toBe('route-test-data-dir');
        expect(setTokenMock.mock.calls[0]?.[1]).toBe('route-callback-server');
        expect(setTokenMock.mock.calls[0]?.[2]).toMatchObject({
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          tokenType: 'Bearer',
          scope: 'mcp:tools',
          tokenEndpoint: 'https://auth.example.com/token',
          clientId: 'route-client-id',
          clientSecret: 'route-client-secret',
          authServerIssuer: 'https://auth.example.com',
          redirectUri: 'http://127.0.0.1/callback',
          resourceUrl: 'https://mcp.example.com/mcp',
        });

        const statusRes = await fetch(
          `${direct.url}/api/mcp/oauth/status?serverId=route-callback-server`,
          { headers: { origin: direct.url } },
        );
        expect(statusRes.status).toBe(200);
        const statusBody = await readJson(statusRes);
        expect(statusBody.connected).toBe(true);
        expect(statusBody.scope).toBe('mcp:tools');
        expect(typeof statusBody.expiresAt).toBe('number');
        expect(typeof statusBody.savedAt).toBe('number');
        expect(statusBody).not.toHaveProperty('accessToken');
        expect(statusBody).not.toHaveProperty('refreshToken');
      } finally {
        pendingAuthCache.stop();
        await new Promise<void>((resolve, reject) => {
          direct.server.close((error) => (error ? reject(error) : resolve()));
        });
      }
    });
  });
});
