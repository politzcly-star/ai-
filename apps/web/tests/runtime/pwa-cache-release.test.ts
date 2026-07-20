import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const webRoot = resolve(import.meta.dirname, '..', '..');
const workerSource = readFileSync(resolve(webRoot, 'public/sw.js'), 'utf8');
const appSource = readFileSync(resolve(webRoot, 'src/App.tsx'), 'utf8');
const notificationSource = readFileSync(resolve(webRoot, 'src/utils/notifications.ts'), 'utf8');

function loadWorker(options: {
  cacheOpenReject?: boolean;
  cachePutReject?: boolean;
  cacheNames?: string[];
  fetch?: typeof fetch;
  match?: (request: Request | string) => Promise<Response | undefined>;
}) {
  const listeners = new Map<string, (event: unknown) => void>();
  const cache = {
    addAll: vi.fn(),
    put: options.cachePutReject
      ? vi.fn().mockRejectedValue(new Error('cache write unavailable'))
      : vi.fn().mockResolvedValue(undefined),
    match: vi.fn(options.match ?? (async () => undefined)),
  };
  const caches = {
    delete: vi.fn().mockResolvedValue(true),
    keys: vi.fn().mockResolvedValue(options.cacheNames ?? []),
    open: options.cacheOpenReject
      ? vi.fn().mockRejectedValue(new Error('cache storage unavailable'))
      : vi.fn().mockResolvedValue(cache),
  };

  runInNewContext(workerSource, {
    URL,
    Error,
    Promise,
    caches,
    fetch: options.fetch ?? vi.fn(),
    self: {
      addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
      clients: { claim: vi.fn() },
      location: { origin: 'https://app.example.test' },
      skipWaiting: vi.fn(),
    },
  });

  return { cache, caches, listener: (type: string) => listeners.get(type)! };
}

describe('PWA cache release hardening', () => {
  it('leaves API requests entirely to the network', () => {
    const worker = loadWorker({});
    const respondWith = vi.fn();

    worker.listener('fetch')({
      request: new Request('https://app.example.test/api/projects'),
      respondWith,
    });

    expect(respondWith).not.toHaveBeenCalled();
    expect(worker.cache.put).not.toHaveBeenCalled();
    expect(worker.cache.match).not.toHaveBeenCalled();
  });

  it('deletes only older taolong application caches during activation', async () => {
    const worker = loadWorker({ cacheNames: ['taolong-v3', 'taolong-v4', 'notification-v1', 'workbox-precache'] });
    let activation: Promise<unknown> | undefined;

    worker.listener('activate')({
      waitUntil: (promise: Promise<unknown>) => { activation = promise; },
    });
    await activation;

    expect(worker.caches.delete).toHaveBeenCalledTimes(1);
    expect(worker.caches.delete).toHaveBeenCalledWith('taolong-v3');
  });

  it('returns a fresh static bundle before a stale cache entry', async () => {
    const fetchFromNetwork = vi.fn().mockResolvedValue(new Response('fresh bundle', { status: 200 }));
    const worker = loadWorker({
      fetch: fetchFromNetwork,
      match: async () => new Response('stale bundle', { status: 200 }),
    });
    let response: Promise<Response> | undefined;

    worker.listener('fetch')({
      request: new Request('https://app.example.test/_next/static/chunks/app.js'),
      respondWith: (promise: Promise<Response>) => { response = promise; },
    });

    expect(response).toBeDefined();
    expect(await response!.then((value) => value.text())).toBe('fresh bundle');
    expect(fetchFromNetwork).toHaveBeenCalledTimes(1);
    expect(worker.cache.match).not.toHaveBeenCalled();
    expect(worker.cache.put).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['cache writes fail', { cachePutReject: true }],
    ['cache storage cannot open', { cacheOpenReject: true }],
  ])('returns a fresh static bundle when %s', async (_description, cacheFailure) => {
    const fetchFromNetwork = vi.fn().mockResolvedValue(new Response('fresh bundle', { status: 200 }));
    const worker = loadWorker({ fetch: fetchFromNetwork, ...cacheFailure });
    let response: Promise<Response> | undefined;

    worker.listener('fetch')({
      request: new Request('https://app.example.test/_next/static/chunks/app.js'),
      respondWith: (promise: Promise<Response>) => { response = promise; },
    });

    expect(response).toBeDefined();
    expect(await response!.then((value) => value.text())).toBe('fresh bundle');
    expect(fetchFromNetwork).toHaveBeenCalledTimes(1);
    expect(worker.cache.match).not.toHaveBeenCalled();
  });

  it('bypasses the HTTP cache when registering the primary worker and preserves the notification path', () => {
    expect(appSource).toContain(".register('/sw.js', { updateViaCache: 'none' })");
    expect(notificationSource).toContain("const SERVICE_WORKER_URL = '/od-notifications-sw.js'");
  });
});
