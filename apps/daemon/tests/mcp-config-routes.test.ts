import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { McpConfig, McpTemplate } from '../src/mcp-config.js';
import { registerMcpConfigRoutes } from '../src/mcp-config-routes.js';

type StartedServer = {
  url: string;
  server: http.Server;
};

type JsonObject = Record<string, unknown>;

const startedServers: http.Server[] = [];

afterEach(async () => {
  await Promise.all(startedServers.splice(0).map(closeServer));
});

describe('registerMcpConfigRoutes', () => {
  it('GET returns saved servers and templates', async () => {
    const app = createApp({
      readMcpConfig: vi.fn(async () => ({
        servers: [
          {
            id: 'route-server',
            label: 'Route server',
            transport: 'http',
            enabled: true,
            url: 'https://mcp.example.com/mcp',
          },
        ],
      })),
      MCP_TEMPLATES: [{ id: 'template-a', label: 'Template A' } as McpTemplate],
      isLocalSameOrigin: vi.fn(() => true),
    });
    const { url } = await startExpressTestServer(app);

    const res = await fetch(`${url}/api/mcp/servers`);
    const body = await readJson(res);

    expect(res.status).toBe(200);
    expect(body.servers).toEqual([
      {
        id: 'route-server',
        label: 'Route server',
        transport: 'http',
        enabled: true,
        url: 'https://mcp.example.com/mcp',
      },
    ]);
    expect(body.templates).toEqual([{ id: 'template-a', label: 'Template A' }]);
  });

  it('PUT writes request body and returns saved servers and templates', async () => {
    const writeMcpConfig = vi.fn(async (_dataDir: string, body: unknown) => body as McpConfig);
    const app = createApp({
      writeMcpConfig,
      MCP_TEMPLATES: [{ id: 'template-b', label: 'Template B' } as McpTemplate],
      isLocalSameOrigin: vi.fn(() => true),
    });
    const { url } = await startExpressTestServer(app);
    const payload = {
      servers: [
        {
          id: 'write-server',
          label: 'Write server',
          transport: 'stdio',
          enabled: true,
          command: 'node',
          args: ['server.js'],
        },
      ],
    };

    const res = await fetch(`${url}/api/mcp/servers`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await readJson(res);

    expect(res.status).toBe(200);
    expect(writeMcpConfig).toHaveBeenCalledWith('route-test-data-dir', payload);
    expect(body).toEqual({
      servers: payload.servers,
      templates: [{ id: 'template-b', label: 'Template B' }],
    });
  });

  it('rejects cross-origin requests before reading or writing config', async () => {
    const readMcpConfig = vi.fn(async () => ({ servers: [] }));
    const writeMcpConfig = vi.fn(async () => ({ servers: [] }));
    const app = createApp({
      readMcpConfig,
      writeMcpConfig,
      isLocalSameOrigin: vi.fn(() => false),
    });
    const { url } = await startExpressTestServer(app);

    const res = await fetch(`${url}/api/mcp/servers`);
    const body = await readJson(res);

    expect(res.status).toBe(403);
    expect(body).toEqual({ error: 'cross-origin request rejected' });
    expect(readMcpConfig).not.toHaveBeenCalled();
    expect(writeMcpConfig).not.toHaveBeenCalled();
  });

  it('rejects hostile Origin with the real same-origin gate before config IO', async () => {
    const readMcpConfig = vi.fn(async () => ({ servers: [] }));
    const writeMcpConfig = vi.fn(async () => ({ servers: [] }));
    let resolvedPort: number | null = null;
    const app = express();
    app.use(express.json());
    registerMcpConfigRoutes(app, {
      dataDir: 'route-test-data-dir',
      resolvedPort: () => resolvedPort,
      readMcpConfig,
      writeMcpConfig,
    });
    const { url } = await startExpressTestServer(app);
    resolvedPort = Number(new URL(url).port);

    const getRes = await fetch(`${url}/api/mcp/servers`, {
      headers: { Origin: 'https://evil.com' },
    });
    const getBody = await readJson(getRes);
    const putRes = await fetch(`${url}/api/mcp/servers`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.com',
      },
      body: JSON.stringify({ servers: [] }),
    });
    const putBody = await readJson(putRes);

    expect(getRes.status).toBe(403);
    expect(getBody).toEqual({ error: 'cross-origin request rejected' });
    expect(putRes.status).toBe(403);
    expect(putBody).toEqual({ error: 'cross-origin request rejected' });
    expect(readMcpConfig).not.toHaveBeenCalled();
    expect(writeMcpConfig).not.toHaveBeenCalled();
  });

  it('GET returns existing read error message', async () => {
    const app = createApp({
      readMcpConfig: vi.fn(async () => {
        throw new Error('read exploded');
      }),
      isLocalSameOrigin: vi.fn(() => true),
    });
    const { url } = await startExpressTestServer(app);

    const res = await fetch(`${url}/api/mcp/servers`);
    const body = await readJson(res);

    expect(res.status).toBe(500);
    expect(body).toEqual({ error: 'read exploded' });
  });

  it('PUT returns existing write error message', async () => {
    const app = createApp({
      writeMcpConfig: vi.fn(async () => {
        throw new Error('write exploded');
      }),
      isLocalSameOrigin: vi.fn(() => true),
    });
    const { url } = await startExpressTestServer(app);

    const res = await fetch(`${url}/api/mcp/servers`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ servers: [] }),
    });
    const body = await readJson(res);

    expect(res.status).toBe(400);
    expect(body).toEqual({ error: 'write exploded' });
  });
});

function createApp(
  deps: Partial<Parameters<typeof registerMcpConfigRoutes>[1]>,
): express.Express {
  const app = express();
  app.use(express.json());
  registerMcpConfigRoutes(app, {
    dataDir: 'route-test-data-dir',
    resolvedPort: () => 0,
    ...deps,
  });
  return app;
}

async function readJson(res: Response): Promise<JsonObject> {
  return (await res.json()) as JsonObject;
}

async function startExpressTestServer(app: express.Express): Promise<StartedServer> {
  const server = app.listen(0);
  startedServers.push(server);
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${address.port}`, server };
}

async function closeServer(server: http.Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}
