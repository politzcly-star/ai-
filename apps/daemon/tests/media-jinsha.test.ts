import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { generateMedia } from '../src/media.js';

const BASE_URL = 'https://jinsha-gateway.example.test/v1';
const MP4 = Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]);

describe('Jinsha HappyHorse video provider', () => {
  let root: string;
  let projectRoot: string;
  let projectsRoot: string;
  const realFetch = globalThis.fetch;
  const originalMediaConfigDir = process.env.OD_MEDIA_CONFIG_DIR;

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'od-jinsha-'));
    projectRoot = path.join(root, 'project-root');
    projectsRoot = path.join(projectRoot, '.od', 'projects');
    await mkdir(projectsRoot, { recursive: true });
    process.env.OD_MEDIA_CONFIG_DIR = path.join(projectRoot, '.od');
    process.env.OD_JINSHA_API_KEY = 'jinsha-test-key';
    process.env.OD_JINSHA_VIDEO_POLL_INTERVAL_MS = '0';
    await mkdir(path.join(projectRoot, '.od'), { recursive: true });
    await writeFile(path.join(projectRoot, '.od', 'media-config.json'), JSON.stringify({
      providers: { jinsha: { baseUrl: BASE_URL } },
    }), 'utf8');
  });

  afterEach(async () => {
    globalThis.fetch = realFetch;
    delete process.env.OD_JINSHA_API_KEY;
    delete process.env.OD_JINSHA_VIDEO_POLL_INTERVAL_MS;
    delete process.env.OD_JINSHA_VIDEO_MAX_POLL_MS;
    if (originalMediaConfigDir == null) delete process.env.OD_MEDIA_CONFIG_DIR;
    else process.env.OD_MEDIA_CONFIG_DIR = originalMediaConfigDir;
    await rm(root, { recursive: true, force: true });
  });

  function args(signal?: AbortSignal) {
    return {
      projectRoot,
      projectsRoot,
      projectId: 'project-1',
      surface: 'video' as const,
      model: 'happyhorse-1.1-t2v',
      prompt: 'A blue geometric product reveal.',
      aspect: '9:16',
      length: 10,
      output: 'happyhorse.mp4',
      requireRealVideo: true,
      signal,
    };
  }

  it('submits exact multipart fields, polls, and persists returned MP4 content', async () => {
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url === `${BASE_URL}/videos`) {
        expect(init?.method).toBe('POST');
        expect(init?.headers).toMatchObject({ authorization: 'Bearer jinsha-test-key' });
        expect(init?.headers).not.toHaveProperty('content-type');
        expect(init?.body).toBeInstanceOf(FormData);
        const body = init?.body as FormData;
        expect([...body.entries()]).toEqual([
          ['prompt', 'A blue geometric product reveal.'],
          ['model', 'happyhorse-1.1-t2v'],
          ['seconds', '10'],
          ['size', '720x1280'],
        ]);
        return Response.json({ id: 'video_1', status: 'queued' });
      }
      if (url === `${BASE_URL}/videos/video_1`) {
        expect(init?.method).toBeUndefined();
        return Response.json({ id: 'video_1', status: 'succeeded', video_url: `${BASE_URL}/download/video_1` });
      }
      if (url === `${BASE_URL}/download/video_1`) {
        expect(init?.headers).toBeUndefined();
        return new Response(MP4, { headers: { 'content-type': 'video/mp4' } });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateMedia(args());

    expect(result).toMatchObject({ name: 'happyhorse.mp4', providerId: 'jinsha', model: 'happyhorse-1.1-t2v', mime: 'video/mp4', providerRequestId: 'video_1' });
    expect(result.providerNote).toContain('task video_1');
    await expect(readFile(path.join(projectsRoot, 'project-1', 'happyhorse.mp4'))).resolves.toEqual(MP4);
  });

  it('uses the provider content endpoint when completion has no direct artifact URL', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url === `${BASE_URL}/videos`) return Response.json({ id: 'video_2', status: 'queued' });
      if (url === `${BASE_URL}/videos/video_2`) return Response.json({ id: 'video_2', status: 'completed' });
      if (url === `${BASE_URL}/videos/video_2/content`) {
        expect(init?.headers).toMatchObject({ authorization: 'Bearer jinsha-test-key' });
        return new Response(MP4, { headers: { 'content-type': 'video/mp4; charset=binary' } });
      }
      throw new Error(`unexpected fetch ${url}`);
    }));

    await expect(generateMedia(args())).resolves.toMatchObject({ providerId: 'jinsha', size: MP4.length });
  });

  it('uses only canonical authenticated content for Seedance and reads token usage from metadata', async () => {
    const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url === `${BASE_URL}/videos`) return Response.json({ id: 'seedance_1', status: 'queued' });
      if (url === `${BASE_URL}/videos/seedance_1`) {
        return Response.json({
          id: 'seedance_1',
          status: 'succeeded',
          url: 'https://untrusted.example.test/url.mp4',
          video_url: 'https://untrusted.example.test/video-url.mp4',
          video: { url: 'https://untrusted.example.test/video.mp4' },
          output: { url: 'https://untrusted.example.test/output.mp4' },
          metadata: { url: 'https://untrusted.example.test/seedance.mp4', usage: { total_tokens: 2_000 } },
        });
      }
      if (url === `${BASE_URL}/videos/seedance_1/content`) {
        expect(init?.headers).toMatchObject({ authorization: 'Bearer jinsha-test-key' });
        return new Response(MP4, { headers: { 'content-type': 'video/mp4' } });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateMedia({ ...args(), model: 'doubao-seedance-2.0', length: 15, output: 'seedance.mp4' }))
      .resolves.toMatchObject({ providerId: 'jinsha', providerRequestId: 'seedance_1', providerUsageTotalTokens: 2_000 });
    expect(fetchMock.mock.calls.map(([input]) => String(input))).not.toEqual(expect.arrayContaining([
      'https://untrusted.example.test/url.mp4',
      'https://untrusted.example.test/video-url.mp4',
      'https://untrusted.example.test/video.mp4',
      'https://untrusted.example.test/output.mp4',
      'https://untrusted.example.test/seedance.mp4',
    ]));
  });

  it('falls back from a failed direct URL to authenticated gateway content without leaking its bearer token', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      if (url === `${BASE_URL}/videos`) return Response.json({ id: 'video_2b', status: 'succeeded', video_url: 'https://cdn.example.test/video_2b.mp4' });
      if (url === 'https://cdn.example.test/video_2b.mp4') {
        expect(init?.headers).toBeUndefined();
        return new Response('temporary CDN failure', { status: 503 });
      }
      if (url === `${BASE_URL}/videos/video_2b/content`) {
        expect(init?.headers).toMatchObject({ authorization: 'Bearer jinsha-test-key' });
        return new Response(MP4, { headers: { 'content-type': 'video/mp4' } });
      }
      throw new Error(`unexpected fetch ${url}`);
    }));

    await expect(generateMedia(args())).resolves.toMatchObject({ providerId: 'jinsha', providerRequestId: 'video_2b', size: MP4.length });
  });

  it.each([
    ['submit 4xx', [new Response('bad input', { status: 400 })]],
    ['poll 5xx', [Response.json({ id: 'video_3', status: 'queued' }), new Response('upstream error', { status: 503 })]],
    ['malformed JSON', [new Response('{bad json', { status: 200 })]],
  ])('rejects %s without writing a fallback artifact', async (_name, responses) => {
    vi.stubGlobal('fetch', vi.fn(async () => responses.shift()!));
    await expect(generateMedia(args())).rejects.toThrow(/jinsha video/);
    await expect(readFile(path.join(projectsRoot, 'project-1', 'happyhorse.mp4'))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('does not read non-2xx response bodies before returning a fixed provider error', async () => {
    const text = vi.fn(async () => 'UPSTREAM-SENTINEL-MUST-NOT-BE-READ');
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 429, text }) as unknown as Response));

    await expect(generateMedia(args())).rejects.toThrow('jinsha video submit failed with status 429');
    expect(text).not.toHaveBeenCalled();
  });

  it('never exposes upstream task error details in provider errors', async () => {
    const sentinel = 'TASK-SENTINEL-MUST-NOT-LEAK';
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      id: 'video_secret_error', status: 'failed', error: { message: sentinel },
    })));

    await expect(generateMedia(args())).rejects.toThrow('jinsha video task failed: upstream reported a failed video task');
    await expect(generateMedia(args())).rejects.not.toThrow(sentinel);
  });

  it('times out a queued task without a real network call', async () => {
    process.env.OD_JINSHA_VIDEO_MAX_POLL_MS = '0';
    const fetchMock = vi.fn(async () => Response.json({ id: 'video_timeout', status: 'queued' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateMedia(args())).rejects.toThrow('jinsha video timed out waiting for task video_timeout');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['wrong MIME', new Response(MP4, { headers: { 'content-type': 'text/html' } })],
    ['zero body', new Response(Buffer.alloc(0), { headers: { 'content-type': 'video/mp4' } })],
    ['non-MP4 body', new Response('not an mp4', { headers: { 'content-type': 'video/mp4' } })],
  ])('rejects %s from the content endpoint', async (_name, artifact) => {
    vi.stubGlobal('fetch', vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url === `${BASE_URL}/videos`) return Response.json({ id: 'video_4', status: 'succeeded' });
      if (url === `${BASE_URL}/videos/video_4/content`) return artifact;
      throw new Error(`unexpected fetch ${url}`);
    }));
    await expect(generateMedia(args())).rejects.toMatchObject({ code: 'VIDEO_REAL_ARTIFACT_REQUIRED' });
  });

  it('honors an aborted request before a network call', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(generateMedia(args(controller.signal))).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('aborts while waiting to poll without issuing another provider request', async () => {
    process.env.OD_JINSHA_VIDEO_POLL_INTERVAL_MS = '1000';
    const controller = new AbortController();
    const fetchMock = vi.fn(async () => Response.json({ id: 'video_abort', status: 'queued' }));
    vi.stubGlobal('fetch', fetchMock);

    const pending = generateMedia(args(controller.signal));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
