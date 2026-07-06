import { afterEach, describe, expect, it, vi } from 'vitest';
import { streamProxyEndpoint } from '../../src/providers/api-proxy';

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
