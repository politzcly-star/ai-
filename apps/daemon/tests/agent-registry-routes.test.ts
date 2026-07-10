import type http from 'node:http';
import type { AddressInfo } from 'node:net';

import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const appConfigMock = vi.hoisted(() => ({
  readAppConfig: vi.fn(),
}));

const agentsMock = vi.hoisted(() => ({
  detectAgents: vi.fn(),
}));

vi.mock('../src/app-config.js', () => appConfigMock);
vi.mock('../src/agents.js', () => agentsMock);

import { registerAgentRegistryRoutes } from '../src/ai/routes/agent-registry-routes.js';

type StartedServer = {
  url: string;
  server: http.Server;
};

type JsonObject = Record<string, unknown>;

const startedServers: http.Server[] = [];

beforeEach(() => {
  appConfigMock.readAppConfig.mockReset();
  agentsMock.detectAgents.mockReset();
});

afterEach(async () => {
  await Promise.all(startedServers.splice(0).map(closeServer));
});

describe('registerAgentRegistryRoutes', () => {
  it('GET /api/agents reads app config from deps.dataDir and detects agents with configured env', async () => {
    const agentCliEnv = {
      codex: { CODEX_HOME: 'D:\\codex-home' },
      qwen: { QWEN_BIN: 'D:\\tools\\qwen.exe' },
    };
    const agents = [
      { id: 'codex', name: 'Codex CLI', available: true },
      { id: 'qwen', name: 'Qwen Code', available: false },
    ];
    appConfigMock.readAppConfig.mockResolvedValueOnce({ agentCliEnv });
    agentsMock.detectAgents.mockResolvedValueOnce(agents);
    const { url } = await startExpressTestServer(createApp('registry-data-dir'));

    const res = await fetch(`${url}/api/agents`);
    const body = await readJson(res);

    expect(res.status).toBe(200);
    expect(appConfigMock.readAppConfig).toHaveBeenCalledWith('registry-data-dir');
    expect(agentsMock.detectAgents).toHaveBeenCalledWith(agentCliEnv);
    expect(body).toEqual({ agents });
  });

  it('GET /api/agents detects agents with an empty env when app config has no agentCliEnv', async () => {
    const agents = [{ id: 'claude', name: 'Claude Code', available: true }];
    appConfigMock.readAppConfig.mockResolvedValueOnce({});
    agentsMock.detectAgents.mockResolvedValueOnce(agents);
    const { url } = await startExpressTestServer(createApp('registry-data-dir'));

    const res = await fetch(`${url}/api/agents`);
    const body = await readJson(res);

    expect(res.status).toBe(200);
    expect(agentsMock.detectAgents).toHaveBeenCalledWith({});
    expect(body).toEqual({ agents });
  });

  it('GET /api/agents returns 500 with String(error) when app config loading fails', async () => {
    appConfigMock.readAppConfig.mockRejectedValueOnce(new Error('config exploded'));
    const { url } = await startExpressTestServer(createApp('registry-data-dir'));

    const res = await fetch(`${url}/api/agents`);
    const body = await readJson(res);

    expect(res.status).toBe(500);
    expect(body).toEqual({ error: 'Error: config exploded' });
    expect(agentsMock.detectAgents).not.toHaveBeenCalled();
  });

  it('GET /api/agents returns 500 with String(error) when agent detection fails', async () => {
    appConfigMock.readAppConfig.mockResolvedValueOnce({ agentCliEnv: {} });
    agentsMock.detectAgents.mockRejectedValueOnce('cli unavailable');
    const { url } = await startExpressTestServer(createApp('registry-data-dir'));

    const res = await fetch(`${url}/api/agents`);
    const body = await readJson(res);

    expect(res.status).toBe(500);
    expect(body).toEqual({ error: 'cli unavailable' });
  });
});

function createApp(dataDir: string): express.Express {
  const app = express();
  registerAgentRegistryRoutes(app, { dataDir });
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
