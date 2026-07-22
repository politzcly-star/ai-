import type http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../src/server.js';

describe('template media static routes', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const started = await startServer({ port: 0, returnServer: true }) as {
      url: string;
      server: http.Server;
    };
    baseUrl = started.url;
    server = started.server;
  });

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it('serves the local audio preview with cache and byte-range support', async () => {
    const res = await fetch(`${baseUrl}/template-media/audio/coffee-shop-jingle-original.wav`, {
      headers: { Range: 'bytes=0-63' },
    });

    expect(res.status).toBe(206);
    expect(res.headers.get('content-type')).toContain('audio/wav');
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect(res.headers.get('cache-control')).toContain('max-age=31536000');
    expect(res.headers.get('content-range')).toMatch(/^bytes 0-63\/\d+$/);
    expect((await res.arrayBuffer()).byteLength).toBe(64);
  });

  it('serves migrated image previews from the same origin', async () => {
    const res = await fetch(
      `${baseUrl}/template-media/prompt-templates/image/game-ui-ancient-china-open-world-mmo-hud.jpg`,
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/jpeg');
    expect(Number(res.headers.get('content-length'))).toBeGreaterThan(0);
    expect(res.headers.get('cache-control')).toContain('immutable');
  });
});
