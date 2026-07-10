import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProxyConfigResponse } from '@taolong/contracts';
import { streamProxyEndpoint } from '../../src/providers/api-proxy';
import { streamSharedAiProxy } from '../../src/providers/shared-proxy';

type FetchCall = [RequestInfo | URL, RequestInit];

const lowPoints = vi.hoisted(() => ({
  notify: vi.fn(),
}));

vi.mock('../../src/state/auth', () => ({
  getStoredToken: () => 'test-token',
}));

vi.mock('../../src/state/lowPointsBus', () => ({
  isLowPointsError: (err: Error) => /积分不足/.test(err.message),
  notifyLowPoints: () => lowPoints.notify(),
}));

function sseResponse(frames: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const frame of frames) controller.enqueue(encoder.encode(frame));
        controller.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );
}

describe('streamProxyEndpoint', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    lowPoints.notify.mockClear();
  });

  it('fails instead of completing when the SSE stream ends without an end event', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        sseResponse(['event: delta\ndata: {"delta":"partial"}\n\n']),
      ),
    );

    const deltas: string[] = [];
    const errors: string[] = [];
    let done = false;

    await streamProxyEndpoint(
      '/api/proxy/openai/stream',
      { model: 'test-model' } as never,
      'system',
      [],
      new AbortController().signal,
      {
        onDelta: (delta) => deltas.push(delta),
        onDone: () => {
          done = true;
        },
        onError: (err) => errors.push(err.message),
      },
    );

    expect(deltas).toEqual(['partial']);
    expect(done).toBe(false);
    expect(errors).toEqual(['AI 服务连接中断，本次调用未完成，请稍后重试。']);
  });

  it('posts the current proxy stream contract without BYOK fields', async () => {
    const fetchMock = vi.fn(async () => sseResponse(['event: end\ndata: {}\n\n']));
    vi.stubGlobal('fetch', fetchMock);

    await streamProxyEndpoint(
      '/api/proxy/openai/stream',
      {
        apiKey: 'secret-key',
        baseUrl: 'https://example.test/v1',
        model: 'visible-model',
        apiVersion: '2024-02-15-preview',
      } as never,
      'system',
      [{ role: 'user', content: 'hello' }] as never,
      new AbortController().signal,
      {
        onDelta: () => {},
        onDone: () => {},
        onError: () => {},
      },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchCall(fetchMock);
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: 'visible-model',
      systemPrompt: 'system',
      messages: [{ role: 'user', content: 'hello' }],
      apiVersion: '2024-02-15-preview',
    });
    expect(body).not.toHaveProperty('baseUrl');
    expect(body).not.toHaveProperty('apiKey');
  });

  it('surfaces insufficient points as a friendly terminal error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({ error: { code: 'INSUFFICIENT_POINTS', message: '积分不足，请充值后再试' } }),
          { status: 402, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );

    const errors: string[] = [];

    await streamProxyEndpoint(
      '/api/proxy/openai/stream',
      { model: 'test-model' } as never,
      'system',
      [],
      new AbortController().signal,
      {
        onDelta: () => {},
        onDone: () => {},
        onError: (err) => errors.push(err.message),
      },
    );

    expect(errors).toEqual(['积分不足，请充值后再试']);
    expect(lowPoints.notify).toHaveBeenCalledTimes(1);
  });
});

describe('streamSharedAiProxy', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses the shared config response contract and posts no BYOK fields', async () => {
    const config: ProxyConfigResponse = {
      enabled: true,
      provider: 'openai',
      model: 'db-model',
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/proxy/config') {
        return new Response(JSON.stringify(config), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return sseResponse(['event: end\ndata: {}\n\n']);
    });
    vi.stubGlobal('fetch', fetchMock);

    await streamSharedAiProxy(
      {
        apiKey: 'secret-key',
        baseUrl: 'https://example.test/v1',
        model: 'web-model',
      } as never,
      'system',
      [{ role: 'user', content: 'hello' }] as never,
      new AbortController().signal,
      {
        onDelta: () => {},
        onDone: () => {},
        onError: () => {},
      },
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/proxy/config');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/proxy/openai/stream');
    const [, init] = fetchCall(fetchMock, 1);
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.model).toBe('db-model');
    expect(body).not.toHaveProperty('baseUrl');
    expect(body).not.toHaveProperty('apiKey');
  });
});

function fetchCall(fetchMock: { mock: { calls: unknown[] } }, index = 0): FetchCall {
  const call = fetchMock.mock.calls[index];
  expect(call).toBeDefined();
  return call as FetchCall;
}
