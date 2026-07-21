import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const webRoot = resolve(import.meta.dirname, '..', '..');
const workerSource = readFileSync(resolve(webRoot, 'public/sw.js'), 'utf8');
const legacyWorkerSource = readFileSync(resolve(webRoot, 'public/od-notifications-sw.js'), 'utf8');
const appSource = readFileSync(resolve(webRoot, 'src/App.tsx'), 'utf8');
const notificationSource = readFileSync(resolve(webRoot, 'src/utils/notifications.ts'), 'utf8');

function loadWorker(options: {
  cacheOpenReject?: boolean;
  cachePutReject?: boolean;
  cacheNames?: string[];
  fetch?: typeof fetch;
  match?: (request: Request | string) => Promise<Response | undefined>;
  clients?: {
    matchAll?: ReturnType<typeof vi.fn>;
    openWindow?: ReturnType<typeof vi.fn>;
  };
  showNotification?: ReturnType<typeof vi.fn>;
}, source = workerSource) {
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
  const clients = { claim: vi.fn(), ...options.clients };

  runInNewContext(source, {
    URL,
    Error,
    Promise,
    caches,
    clients,
    fetch: options.fetch ?? vi.fn(),
    self: {
      addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
      clients,
      location: { origin: 'https://app.example.test' },
      registration: { showNotification: options.showNotification ?? vi.fn().mockResolvedValue(undefined) },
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

  it('registers only the root worker without using the HTTP cache', () => {
    expect(appSource).toContain(".register('/sw.js', { updateViaCache: 'none' })");
    expect(notificationSource).toContain("const SERVICE_WORKER_URL = '/sw.js'");
    expect(notificationSource).toContain("updateViaCache: 'none'");
    expect(appSource).not.toContain('/od-notifications-sw.js');
    expect(notificationSource).not.toContain('/od-notifications-sw.js');
  });

  it('shows a safe fallback notification when a push payload is malformed', async () => {
    const showNotification = vi.fn().mockResolvedValue(undefined);
    const worker = loadWorker({ showNotification });
    let push: Promise<unknown> | undefined;

    worker.listener('push')({
      data: { json: () => { throw new Error('malformed payload'); } },
      waitUntil: (promise: Promise<unknown>) => { push = promise; },
    });

    await push;
    expect(showNotification).toHaveBeenCalledWith('\u6dd8\u9f99', expect.objectContaining({
      body: 'New notification',
      data: {},
    }));
  });

  it('never navigates a notification click to a cross-origin URL', async () => {
    const navigate = vi.fn().mockResolvedValue(undefined);
    const focus = vi.fn().mockResolvedValue(undefined);
    const worker = loadWorker({
      clients: { matchAll: vi.fn().mockResolvedValue([{ url: 'https://app.example.test/projects', navigate, focus }]) },
    });
    let click: Promise<unknown> | undefined;

    worker.listener('notificationclick')({
      notification: { close: vi.fn(), data: { url: 'https://untrusted.example/redirect' } },
      waitUntil: (promise: Promise<unknown>) => { click = promise; },
    });

    await click;
    expect(navigate).toHaveBeenCalledWith('https://app.example.test');
  });

  it('keeps legacy-worker notification clicks on the same origin', async () => {
    const navigate = vi.fn().mockResolvedValue(undefined);
    const focus = vi.fn().mockResolvedValue(undefined);
    const worker = loadWorker({
      clients: { matchAll: vi.fn().mockResolvedValue([{ url: 'https://app.example.test/projects', navigate, focus }]) },
    }, legacyWorkerSource);
    let click: Promise<unknown> | undefined;

    worker.listener('notificationclick')({
      notification: { close: vi.fn(), data: { url: 'javascript:alert(1)' } },
      waitUntil: (promise: Promise<unknown>) => { click = promise; },
    });

    await click;
    expect(navigate).toHaveBeenCalledWith('https://app.example.test');
  });
});
