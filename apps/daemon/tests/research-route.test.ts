import http from 'node:http';

import type { ResearchFindings } from '@taolong/contracts/api/research';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerResearchRoute } from '../src/ai/routes/research-route.js';
import { ResearchError, searchResearch } from '../src/research/index.js';

vi.mock('../src/research/index.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../src/research/index.js')>();
  return {
    ...actual,
    searchResearch: vi.fn(),
  };
});

const searchResearchMock = vi.mocked(searchResearch);

type ResearchHarness = {
  baseUrl: string;
  deps: {
    projectRoot: string;
    getResolvedPort: ReturnType<typeof vi.fn<() => number>>;
    isLocalSameOrigin: ReturnType<typeof vi.fn<() => boolean>>;
  };
  server: http.Server;
};

const successPayload: ResearchFindings = {
  query: 'latest TypeScript release',
  summary: 'TypeScript has a current stable release.',
  sources: [
    {
      title: 'TypeScript',
      url: 'https://www.typescriptlang.org/',
      snippet: 'Typed JavaScript at Any Scale.',
      provider: 'tavily',
    },
  ],
  provider: 'tavily',
  depth: 'shallow',
  fetchedAt: 123456789,
};

const servers: http.Server[] = [];

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(async () => {
  const closing = servers.splice(0).map(
    (server) =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  );
  await Promise.all(closing);
});

describe('registerResearchRoute', () => {
  it('rejects non-local same-origin requests without calling searchResearch', async () => {
    const harness = await startResearchHarness({ sameOrigin: false });

    const { response, body } = await postResearch(harness.baseUrl, {
      query: 'blocked',
      maxSources: 2,
      providers: ['tavily'],
    });

    expect(response.status).toBe(403);
    expect(body).toEqual({
      error:
        'cross-origin request rejected: research search is restricted to the local UI / CLI',
    });
    expect(harness.deps.getResolvedPort).toHaveBeenCalledTimes(1);
    expect(harness.deps.isLocalSameOrigin).toHaveBeenCalledWith(
      expect.any(Object),
      51234,
    );
    expect(searchResearchMock).not.toHaveBeenCalled();
  });

  it('passes projectRoot and accepted body fields to searchResearch', async () => {
    const harness = await startResearchHarness();
    searchResearchMock.mockResolvedValueOnce(successPayload);

    const { response, body } = await postResearch(harness.baseUrl, {
      query: 'latest TypeScript release',
      maxSources: 4,
      providers: ['tavily'],
    });

    expect(response.status).toBe(200);
    expect(searchResearchMock).toHaveBeenCalledWith({
      projectRoot: 'D:\\projects\\research-target',
      query: 'latest TypeScript release',
      maxSources: 4,
      providers: ['tavily'],
    });
    expect(body).toEqual(successPayload);
  });

  it('passes undefined for maxSources and providers when body types are not accepted', async () => {
    const harness = await startResearchHarness();
    searchResearchMock.mockResolvedValueOnce(successPayload);

    const { response } = await postResearch(harness.baseUrl, {
      query: 'type guards',
      maxSources: '4',
      providers: 'tavily',
    });

    expect(response.status).toBe(200);
    expect(searchResearchMock).toHaveBeenCalledWith({
      projectRoot: 'D:\\projects\\research-target',
      query: 'type guards',
      maxSources: undefined,
      providers: undefined,
    });
  });

  it('maps ResearchError to its status and error payload', async () => {
    const harness = await startResearchHarness();
    searchResearchMock.mockRejectedValueOnce(
      new ResearchError('provider disabled', 422, 'PROVIDER_DISABLED'),
    );

    const { response, body } = await postResearch(harness.baseUrl, {
      query: 'provider',
    });

    expect(response.status).toBe(422);
    expect(body).toEqual({
      error: {
        code: 'PROVIDER_DISABLED',
        message: 'provider disabled',
      },
    });
  });

  it('maps unknown errors to RESEARCH_FAILED with the route message logic', async () => {
    const harness = await startResearchHarness();
    searchResearchMock.mockRejectedValueOnce(new Error('network unavailable'));

    const { response, body } = await postResearch(harness.baseUrl, {
      query: 'unknown failure',
    });

    expect(response.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: 'RESEARCH_FAILED',
        message: 'network unavailable',
      },
    });
  });
});

async function startResearchHarness({
  sameOrigin = true,
}: {
  sameOrigin?: boolean;
} = {}): Promise<ResearchHarness> {
  const app = express();
  const deps = {
    projectRoot: 'D:\\projects\\research-target',
    getResolvedPort: vi.fn(() => 51234),
    isLocalSameOrigin: vi.fn(() => sameOrigin),
  };

  app.use(express.json());
  registerResearchRoute(app, deps);

  const server = await new Promise<http.Server>((resolve) => {
    const started = app.listen(0, '127.0.0.1', () => resolve(started));
  });
  servers.push(server);

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('research route test server did not bind a TCP port');
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    deps,
    server,
  };
}

async function postResearch(
  baseUrl: string,
  body: unknown,
): Promise<{ response: Response; body: unknown }> {
  const response = await fetch(`${baseUrl}/api/research/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  return {
    response,
    body: await response.json(),
  };
}
