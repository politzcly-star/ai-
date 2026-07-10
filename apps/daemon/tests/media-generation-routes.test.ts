import type http from 'node:http';
import { randomUUID } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hashToken } from '../src/auth.js';
import {
  addPoints,
  closeDatabase,
  createSession,
  createUser,
  getDb,
  getUserById,
  insertProject,
  listPointTransactions,
} from '../src/db.js';
import { startServer } from '../src/server.js';

type StartedServer = {
  url: string;
  server: http.Server;
};

type GenerateResponse = {
  taskId?: string;
  status?: string;
  startedAt?: number;
  error?: { code?: string; message?: string } | string;
};

type WaitResponse = {
  taskId?: string;
  status?: string;
  progress?: string[];
  nextSince?: number;
  file?: {
    name?: string;
    size?: number;
    kind?: string;
    mime?: string;
    model?: string;
    surface?: string;
    providerId?: string;
  };
  error?: { code?: string; message?: string; status?: number };
};

type TasksResponse = {
  tasks?: Array<{ taskId: string; status: string }>;
};

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2uoAAAAASUVORK5CYII=';

const realFetch = globalThis.fetch;
type FetchInput = Parameters<typeof fetch>[0];

describe('media generation route lifecycle', () => {
  let server: http.Server | null = null;
  let baseUrl = '';
  let authHeader = '';
  let userId = '';
  let projectId = '';

  const originalOpenAiKey = process.env.OPENAI_API_KEY;
  const originalOdOpenAiKey = process.env.OD_OPENAI_API_KEY;
  const originalAllowStubs = process.env.OD_MEDIA_ALLOW_STUBS;

  beforeEach(async () => {
    process.env.OPENAI_API_KEY = 'test-openai-media-route-key';
    delete process.env.OD_OPENAI_API_KEY;
    delete process.env.OD_MEDIA_ALLOW_STUBS;

    const started = (await startServer({ port: 0, returnServer: true })) as StartedServer;
    server = started.server;
    baseUrl = started.url;

    const seeded = seedProjectWithUser(100);
    authHeader = seeded.authHeader;
    userId = seeded.userId;
    projectId = seeded.projectId;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();

    if (server) {
      await new Promise<void>((resolve) => server?.close(() => resolve()));
      server = null;
    }
    closeDatabase();

    restoreEnv('OPENAI_API_KEY', originalOpenAiKey);
    restoreEnv('OD_OPENAI_API_KEY', originalOdOpenAiKey);
    restoreEnv('OD_MEDIA_ALLOW_STUBS', originalAllowStubs);
  });

  it('returns 202, then wait returns done with image file metadata', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: FetchInput, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith(baseUrl)) return realFetch(input, init);

      expect(url).toBe('https://api.openai.com/v1/images/generations');
      expect(init?.method).toBe('POST');
      expect(init?.headers).toMatchObject({
        authorization: 'Bearer test-openai-media-route-key',
        'content-type': 'application/json',
      });
      expect(JSON.parse(String(init?.body))).toMatchObject({
        model: 'gpt-image-2',
        prompt: 'A route-level lifecycle test image',
        n: 1,
      });

      return new Response(JSON.stringify({
        data: [{ b64_json: PNG_BASE64 }],
      }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }));

    const accepted = await generate({
      surface: 'image',
      model: 'gpt-image-2',
      prompt: 'A route-level lifecycle test image',
      output: 'route-lifecycle.png',
      aspect: '1:1',
    });

    expect(accepted.statusCode).toBe(202);
    expect(accepted.body).toMatchObject({
      taskId: expect.any(String),
      status: 'running',
      startedAt: expect.any(Number),
    });

    const done = await waitForTask(accepted.body.taskId!);

    expect(done.statusCode).toBe(200);
    expect(done.body).toMatchObject({
      taskId: accepted.body.taskId,
      status: 'done',
      file: {
        name: 'route-lifecycle.png',
        kind: 'image',
        mime: 'image/png',
        model: 'gpt-image-2',
        surface: 'image',
        providerId: 'openai',
      },
    });
    expect(done.body.file?.size).toBeGreaterThan(0);

    const fileResponse = await realFetch(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/raw/${encodeURIComponent(done.body.file!.name!)}`,
      { headers: { Authorization: authHeader } },
    );
    expect(fileResponse.status).toBe(200);
    expect(fileResponse.headers.get('content-type')).toContain('image/png');
  });

  it('marks provider failures failed and refunds the consumed points', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: FetchInput, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith(baseUrl)) return realFetch(input, init);

      return new Response(JSON.stringify({ error: { message: 'provider quota exhausted' } }), {
        status: 429,
        headers: { 'content-type': 'application/json' },
      });
    }));

    const accepted = await generate({
      surface: 'image',
      model: 'gpt-image-2',
      prompt: 'This provider call should fail',
      output: 'failed-image.png',
      aspect: '1:1',
    });
    expect(accepted.statusCode).toBe(202);

    const failed = await waitForTask(accepted.body.taskId!);
    expect(failed.statusCode).toBe(200);
    expect(failed.body).toMatchObject({
      taskId: accepted.body.taskId,
      status: 'failed',
      error: {
        status: 400,
      },
    });
    expect(failed.body.error?.message).toContain('openai 429');
    expect(failed.body.file).toBeUndefined();

    expect(getUserById(getDb(), userId)?.pointsBalance).toBe(100);
    const transactions = listPointTransactions(getDb(), userId, 10);
    const refund = transactions.find((tx) => tx.kind === 'refund');
    const consume = transactions.find((tx) => tx.kind === 'consume');
    expect(transactions.map((tx) => tx.kind).sort()).toEqual(['consume', 'credit', 'refund']);
    expect(refund).toMatchObject({
      kind: 'refund',
      amount: 1,
      description: 'Refund: media_task_failed',
      metadata: expect.objectContaining({
        reason: 'media_task_failed',
        refTxId: expect.stringMatching(/^ptx_/),
      }),
    });
    expect(consume).toMatchObject({
      kind: 'consume',
      amount: -1,
      description: 'media task (image/video/audio)',
    });
  });

  it('returns insufficient points without creating a media task', async () => {
    const empty = seedProjectWithUser(0);
    authHeader = empty.authHeader;
    userId = empty.userId;
    projectId = empty.projectId;

    const response = await generate({
      surface: 'image',
      model: 'gpt-image-2',
      prompt: 'No task should be created',
      output: 'not-created.png',
    });

    expect(response.statusCode).toBe(402);
    expect(response.body).toMatchObject({
      error: {
        code: 'INSUFFICIENT_POINTS',
      },
    });

    const tasksResponse = await realFetch(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/media/tasks?includeDone=1`,
      { headers: { Authorization: authHeader } },
    );
    const tasksBody = (await tasksResponse.json()) as TasksResponse;
    expect(tasksResponse.status).toBe(200);
    expect(tasksBody.tasks).toEqual([]);
    expect(listPointTransactions(getDb(), userId, 10).map((tx) => tx.kind)).toEqual(['credit']);
  });

  function seedProjectWithUser(points: number): {
    authHeader: string;
    projectId: string;
    userId: string;
  } {
    const db = getDb();
    const userId = `usr_media_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const projectId = `proj_media_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const token = `tok_${randomUUID().replace(/-/g, '')}`;
    const now = Date.now();

    createUser(db, {
      id: userId,
      email: `${userId}@x.test`,
      passwordHash: 'h',
      displayName: 'Media route test',
    });
    addPoints(db, userId, points, 'media route test balance');
    createSession(db, {
      id: `sess_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
      userId,
      tokenHash: hashToken(token),
      expiresAt: now + 3_600_000,
    });
    insertProject(db, {
      id: projectId,
      userId,
      name: 'Media route lifecycle project',
      createdAt: now,
      updatedAt: now,
    });

    return { authHeader: `Bearer ${token}`, projectId, userId };
  }

  async function generate(body: Record<string, unknown>): Promise<{
    statusCode: number;
    body: GenerateResponse;
  }> {
    const response = await realFetch(
      `${baseUrl}/api/projects/${encodeURIComponent(projectId)}/media/generate`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify(body),
      },
    );
    return {
      statusCode: response.status,
      body: (await response.json()) as GenerateResponse,
    };
  }

  async function waitForTask(taskId: string): Promise<{
    statusCode: number;
    body: WaitResponse;
  }> {
    const deadline = Date.now() + 5_000;
    let since = 0;
    let last: { statusCode: number; body: WaitResponse } | null = null;

    while (Date.now() < deadline) {
      const response = await realFetch(
        `${baseUrl}/api/media/tasks/${encodeURIComponent(taskId)}/wait`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: authHeader,
          },
          body: JSON.stringify({ since, timeoutMs: 50 }),
        },
      );
      const body = (await response.json()) as WaitResponse;
      last = { statusCode: response.status, body };
      since = body.nextSince ?? since;
      if (body.status === 'done' || body.status === 'failed' || body.status === 'interrupted') {
        return last;
      }
    }

    throw new Error(`Timed out waiting for media task ${taskId}: ${JSON.stringify(last)}`);
  }
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
