import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/payments.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/payments.js')>();
  return {
    ...actual,
    createAlipayTrade: vi.fn(actual.createAlipayTrade),
    createWechatPayTrade: vi.fn(actual.createWechatPayTrade),
  };
});

import { buildPointsRouter } from '../src/auth-routes.js';
import {
  closeDatabase,
  createRechargeOrder,
  createSession,
  createUser,
  openDatabase,
  upsertPaymentConfig,
} from '../src/db.js';
import { hashToken } from '../src/auth.js';
import {
  createAlipayTrade,
  createWechatPayTrade,
  PaymentGatewayError,
} from '../src/payments.js';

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

function makeAuthedRequest(db: ReturnType<typeof openDatabase>, email: string) {
  const u = createUser(db, { email, passwordHash: 'h', displayName: 'U' });
  const tok = `tok_${Math.random().toString(36).slice(2, 20)}`;
  createSession(db, {
    id: `sess_${Math.random().toString(36).slice(2, 10)}`,
    userId: u.id,
    tokenHash: hashToken(tok),
    expiresAt: Date.now() + 3600_000,
  });
  return tok;
}

describe('POST /api/points/recharge/order with packageId', () => {
  let dataDir: string;
  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'od-order-route-'));
    openDatabase('/tmp/nonexistent-repo', { dataDir });
    vi.mocked(createAlipayTrade).mockReset();
    vi.mocked(createWechatPayTrade).mockReset();
  });
  afterEach(() => { closeDatabase(); });

  it('400 on missing packageId', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const tok = makeAuthedRequest(db, 'm1@x.test');
    const s = await startServer(db);
    const res = await fetch(`${s.url}/recharge/order`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${tok}` },
      body: JSON.stringify({ paymentMethod: 'alipay' }),
    });
    expect(res.status).toBe(400);
    await s.close();
  });

  it('400 on unknown packageId', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const tok = makeAuthedRequest(db, 'm2@x.test');
    const s = await startServer(db);
    const res = await fetch(`${s.url}/recharge/order`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${tok}` },
      body: JSON.stringify({ packageId: 'pkg_nope', paymentMethod: 'alipay' }),
    });
    expect(res.status).toBe(400);
    await s.close();
  });

  it('401 without bearer', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    const s = await startServer(db);
    const res = await fetch(`${s.url}/recharge/order`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ packageId: 'pkg_100points', paymentMethod: 'alipay' }),
    });
    expect(res.status).toBe(401);
    await s.close();
  });

  it('502 with clear Alipay permission message on ACCESS_FORBIDDEN', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    upsertPaymentConfig(db, {
      alipayEnabled: true,
      alipayAppId: 'test-app-id',
      alipayPrivateKey: 'test-private-key',
      alipayPublicKey: 'test-public-key',
    });
    vi.mocked(createAlipayTrade).mockRejectedValue(new PaymentGatewayError('alipay', {
      code: '40004',
      msg: 'Business Failed',
      sub_code: 'ACQ.ACCESS_FORBIDDEN',
      sub_msg: 'access forbidden',
    }, 'Alipay precreate failed'));
    const tok = makeAuthedRequest(db, 'm3@x.test');
    const s = await startServer(db);
    const res = await fetch(`${s.url}/recharge/order`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${tok}` },
      body: JSON.stringify({ packageId: 'pkg_100points', paymentMethod: 'alipay' }),
    });
    const body = await res.json() as { error: { code: string; message: string } };
    expect(res.status).toBe(502);
    expect(body.error.code).toBe('ALIPAY_ACCESS_FORBIDDEN');
    expect(body.error.message).toBe('支付宝当面付/接口权限未开通或未授权，请联系管理员处理。');
    await s.close();
  });

  it('502 with clear WeChat permission message on NOAUTH', async () => {
    const db = openDatabase('/tmp/x', { dataDir });
    upsertPaymentConfig(db, {
      wechatEnabled: true,
      wechatMchId: 'test-mch-id',
      wechatApiKey: 'test-api-key',
      wechatAppId: 'test-app-id',
    });
    vi.mocked(createWechatPayTrade).mockRejectedValue(new PaymentGatewayError('wechat', {
      return_code: 'SUCCESS',
      result_code: 'FAIL',
      err_code: 'NOAUTH',
      err_code_des: 'no auth',
      return_msg: 'OK',
    }, 'WeChat unifiedorder failed'));
    const tok = makeAuthedRequest(db, 'm4@x.test');
    const s = await startServer(db);
    const res = await fetch(`${s.url}/recharge/order`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${tok}` },
      body: JSON.stringify({ packageId: 'pkg_100points', paymentMethod: 'wechat' }),
    });
    const body = await res.json() as { error: { code: string; message: string } };
    expect(res.status).toBe(502);
    expect(body.error.code).toBe('WECHAT_NOAUTH');
    expect(body.error.message).toBe('微信商户收款功能受限，请联系管理员处理。');
    await s.close();
  });
});
