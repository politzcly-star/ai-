import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildPointsRouter } from '../src/auth-routes.js';
import {
  closeDatabase,
  createSession,
  createUser,
  openDatabase,
} from '../src/db.js';
import { hashToken } from '../src/auth.js';

function startServer(db: ReturnType<typeof openDatabase>): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const app = express();
    app.use(express.json());
    const router = buildPointsRouter(db);
    app.use(router);
    const server = http.createServer(app).listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

describe('GET /api/points/packages', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-pkg-route-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
  });
  afterEach(() => { closeDatabase(); });

  it('requires auth (401 without bearer)', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const s = await startServer(db);
    const res = await fetch(`${s.url}/packages`);
    expect(res.status).toBe(401);
    await s.close();
  });

  it('returns 3 recharge packages + currency + rate for an authenticated user', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const u = createUser(db, { email: 'p1@x.test', passwordHash: 'h', displayName: 'P' });
    const tok = `tok_${Math.random().toString(36).slice(2, 20)}`;
    createSession(db, {
      id: `sess_${Math.random().toString(36).slice(2, 10)}`,
      userId: u.id,
      tokenHash: hashToken(tok),
      expiresAt: Date.now() + 3600_000,
    });
    const s = await startServer(db);
    const res = await fetch(`${s.url}/packages`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      packages: Array<{ id: string; points: number; bonusPoints: number; priceCny: number }>;
      currency: string;
      pointsPerCny: number;
    };
    expect(body.currency).toBe('CNY');
    expect(body.pointsPerCny).toBe(10);
    expect(body.packages.map((p) => p.id)).toEqual([
      'pkg_100points', 'pkg_500points', 'pkg_1000points',
    ]);
    expect(body.packages[0]).toMatchObject({ points: 100, bonusPoints: 0, priceCny: 1000 });
    await s.close();
  });
});
