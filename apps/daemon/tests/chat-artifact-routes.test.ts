import fs from 'node:fs';
import type http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import type { Express, Request, RequestHandler, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerChatArtifactRoutes } from '../src/ai/routes/chat-artifact-routes.js';
import { lintArtifact, renderFindingsForAgent } from '../src/lint-artifact.js';
import { startServer } from '../src/server.js';
import { seedRouteTestUser } from './helpers/auth.js';

type RecordedRoute = {
  path: string;
  handlers: RequestHandler[];
};

type MockResponse = Response & {
  body?: unknown;
  statusCode: number;
};

let artifactsDir = '';
let routes: RecordedRoute[] = [];
let uploadMiddleware: RequestHandler;
let upload: { array: ReturnType<typeof vi.fn> };

beforeEach(() => {
  artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-artifact-routes-'));
  routes = [];
  uploadMiddleware = ((_req, _res, next) => next()) as RequestHandler;
  upload = {
    array: vi.fn(() => uploadMiddleware),
  };

  const app = {
    post: (routePath: string, ...handlers: RequestHandler[]) => {
      routes.push({ path: routePath, handlers });
      return app;
    },
  } as unknown as Express;

  registerChatArtifactRoutes(app, {
    artifactsDir,
    upload,
  });
});

afterEach(() => {
  fs.rmSync(artifactsDir, { recursive: true, force: true });
});

describe('chat artifact routes', () => {
  it('saves html artifacts to disk and returns path, url, and lint findings', async () => {
    const html = '<!doctype html><html><body><main><h1>Artifact</h1></main></body></html>';
    const res = createResponse();

    await callRoute('/api/artifacts/save', {
      body: {
        identifier: 'My Artifact',
        html,
      },
    }, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      path: expect.stringMatching(/index\.html$/),
      url: expect.stringMatching(/^\/artifacts\/.+\/index\.html$/),
      lint: lintArtifact(html),
    });

    const body = res.body as { path: string; url: string };
    expect(fs.readFileSync(body.path, 'utf8')).toBe(html);
    expect(path.dirname(body.path).startsWith(artifactsDir)).toBe(true);
    expect(body.url).toBe(`/artifacts/${path.basename(path.dirname(body.path))}/index.html`);
  });

  it.each([
    ['/api/artifacts/save'],
    ['/api/artifacts/lint'],
  ])('returns html required for %s when html is missing', async (routePath) => {
    const res = createResponse();

    await callRoute(routePath, { body: {} }, res);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'html required' });
  });

  it('returns lint findings and the rendered agent message', async () => {
    const html = '<div style="background: linear-gradient(90deg, #6366f1, #ec4899)">Hi</div>';
    const res = createResponse();

    await callRoute('/api/artifacts/lint', { body: { html } }, res);

    const findings = lintArtifact(html);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      findings,
      agentMessage: renderFindingsForAgent(findings),
    });
  });

  it('registers upload middleware and maps uploaded files to name, path, and size', async () => {
    expect(upload.array).toHaveBeenCalledWith('images', 8);
    const route = routeFor('/api/upload');
    expect(route.handlers[0]).toBe(uploadMiddleware);

    const res = createResponse();
    await callRoute('/api/upload', {
      files: [
        { originalname: 'hero.png', path: 'C:\\tmp\\hero.png', size: 123 },
        { originalname: 'wireframe.jpg', path: 'C:\\tmp\\wireframe.jpg', size: 456 },
      ] as unknown as Request['files'],
    }, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      files: [
        { name: 'hero.png', path: 'C:\\tmp\\hero.png', size: 123 },
        { name: 'wireframe.jpg', path: 'C:\\tmp\\wireframe.jpg', size: 456 },
      ],
    });
  });
});

describe('chat artifact routes server registration', () => {
  let server: http.Server | undefined;

  afterEach(async () => {
    if (!server) return;
    await new Promise<void>((resolve) => server!.close(() => resolve()));
    server = undefined;
  });

  it('serves /api/artifacts/lint through startServer', async () => {
    const started = (await startServer({ port: 0, returnServer: true })) as {
      server: http.Server;
      url: string;
    };
    server = started.server;
    const { authHeader } = seedRouteTestUser();
    const html = '<main><h1>Registered</h1></main>';

    const response = await fetch(`${started.url}/api/artifacts/lint`, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ html }),
    });

    expect(response.status).toBe(200);
    const body = await response.json();
    const findings = lintArtifact(html);
    expect(body).toEqual({
      findings,
      agentMessage: renderFindingsForAgent(findings),
    });
  });
});

function routeFor(routePath: string): RecordedRoute {
  const route = routes.find((candidate) => candidate.path === routePath);
  if (!route) throw new Error(`missing route ${routePath}`);
  return route;
}

async function callRoute(
  routePath: string,
  req: Partial<Request>,
  res: MockResponse,
): Promise<void> {
  const route = routeFor(routePath);
  const handler = route.handlers[route.handlers.length - 1];
  await Promise.resolve(handler(req as Request, res, (() => {}) as never));
}

function createResponse(): MockResponse {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status: vi.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
    json: vi.fn((body: unknown) => {
      res.body = body;
      return res;
    }),
  };
  return res as unknown as MockResponse;
}
