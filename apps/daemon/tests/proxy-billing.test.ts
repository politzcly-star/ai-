import { describe, expect, it, vi } from 'vitest';

import {
  createProxyBillingPort,
  PROXY_INSUFFICIENT_POINTS_MESSAGE,
  resolveProxyCost,
} from '../src/ai/billing/proxy-billing.js';
import type { AiConfig, DbUser, SqliteDb } from '../src/db.js';

describe('proxy billing port', () => {
  it('preserves the proxy cost calculation rule', () => {
    expect(resolveProxyCost({ costPerCall: 3 } as Pick<AiConfig, 'costPerCall'>)).toBe(3);
    expect(resolveProxyCost({ costPerCall: 2.5 } as Pick<AiConfig, 'costPerCall'>)).toBe(2.5);
    expect(resolveProxyCost({ costPerCall: -2 } as Pick<AiConfig, 'costPerCall'>)).toBe(0);
    expect(resolveProxyCost({ costPerCall: Number.NaN } as Pick<AiConfig, 'costPerCall'>)).toBe(0);
  });

  it('returns route-compatible auth and config errors without consuming', () => {
    expect(createHarness().port.preflight(null)).toEqual({
      ok: false,
      status: 401,
      body: { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
    });

    expect(createHarness({ userExists: false }).port.preflight('usr_missing')).toEqual({
      ok: false,
      status: 401,
      body: { error: { code: 'UNAUTHORIZED', message: 'User not found' } },
    });

    expect(createHarness({ enabled: false }).port.preflight('usr_disabled')).toEqual({
      ok: false,
      status: 503,
      body: {
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'AI service is not configured by administrator',
        },
      },
    });

    expect(createHarness({ apiKey: '' }).port.preflight('usr_incomplete')).toEqual({
      ok: false,
      status: 503,
      body: { error: { code: 'SERVICE_UNAVAILABLE', message: 'AI configuration is incomplete' } },
    });
  });

  it('returns the existing insufficient points result without consuming', () => {
    const harness = createHarness({ pointsBalance: 1, costPerCall: 2 });

    const result = harness.port.preflight('usr_low');

    expect(result).toEqual({
      ok: false,
      status: 402,
      body: {
        error: {
          code: 'INSUFFICIENT_POINTS',
          message: PROXY_INSUFFICIENT_POINTS_MESSAGE,
        },
      },
    });
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('resolves configured upstream details and consumes with the existing description', () => {
    const harness = createHarness({ costPerCall: 4, pointsBalance: 10 });

    expect(harness.port.preflight('usr_ok')).toEqual({
      ok: true,
      userId: 'usr_ok',
      apiKey: 'proxy-key',
      baseUrl: 'https://api.example.com/v1',
      model: 'model-one',
      costPerCall: 4,
      provider: 'openai',
    });

    const consumed = harness.port.consumeForCall('usr_ok', 4, 'AI design (openai)');

    expect(consumed).toEqual({ ok: true, txId: 'ptx_proxy' });
    expect(harness.consumePointsTracked).toHaveBeenCalledWith(
      harness.db,
      'usr_ok',
      4,
      'AI design (openai)',
    );
  });

  it('allows zero-cost calls without consuming or refunding', () => {
    const harness = createHarness({ costPerCall: 0, pointsBalance: 0 });

    expect(harness.port.preflight('usr_free')).toMatchObject({
      ok: true,
      costPerCall: 0,
    });
    const consumed = harness.port.consumeForCall('usr_free', 0, 'AI design (openai)');
    harness.port.refundIfConsumed('usr_free', 0, consumed, 'upstream_error');

    expect(consumed).toEqual({ ok: true, txId: '' });
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
    expect(harness.refundPoints).not.toHaveBeenCalled();
  });

  it('logs consume errors and returns a failed consume result', () => {
    const consumePointsTracked = vi.fn(() => {
      throw new Error('consume exploded');
    });
    const harness = createHarness({ consumePointsTracked });

    expect(harness.port.consumeForCall('usr_error', 2, 'AI design (openai)')).toEqual({
      ok: false,
    });
    expect(harness.logger.error).toHaveBeenCalledWith('[proxy] consume error: consume exploded');
  });

  it('refunds consumed points with the existing reason metadata and swallows refund errors', () => {
    const refundPoints = vi.fn(() => {
      throw new Error('refund exploded');
    });
    const harness = createHarness({ refundPoints });

    expect(() => {
      harness.port.refundIfConsumed('usr_refund', 5, { ok: true, txId: 'ptx_ref' }, 'upstream_non_2xx');
    }).not.toThrow();
    harness.port.refundIfConsumed('usr_refund', 5, { ok: false }, 'upstream_error');

    expect(refundPoints).toHaveBeenCalledTimes(1);
    expect(refundPoints).toHaveBeenCalledWith(
      harness.db,
      'usr_refund',
      5,
      'upstream_non_2xx',
      { refTxId: 'ptx_ref' },
    );
    expect(harness.logger.error).toHaveBeenCalledWith('[proxy] refund failed: refund exploded');
  });
});

function createHarness(options: {
  pointsBalance?: number;
  userExists?: boolean;
  enabled?: boolean;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  costPerCall?: number;
  consumePointsTracked?: ReturnType<typeof vi.fn>;
  refundPoints?: ReturnType<typeof vi.fn>;
} = {}) {
  const db = {} as SqliteDb;
  const getAiConfig = vi.fn(() => ({
    provider: 'openai',
    apiKey: options.apiKey ?? 'proxy-key',
    baseUrl: options.baseUrl ?? 'https://api.example.com/v1',
    model: options.model ?? 'model-one',
    costPerCall: options.costPerCall ?? 0,
    enabled: options.enabled ?? true,
  } as AiConfig));
  const getUserById = vi.fn((_db: SqliteDb, userId: string) =>
    options.userExists === false
      ? null
      : ({ id: userId, pointsBalance: options.pointsBalance ?? 100 } as Pick<DbUser, 'id' | 'pointsBalance'>),
  );
  const consumePointsTracked = options.consumePointsTracked
    ?? vi.fn(() => ({ ok: true as const, txId: 'ptx_proxy' }));
  const refundPoints = options.refundPoints ?? vi.fn();
  const logger = { error: vi.fn() };
  const port = createProxyBillingPort({
    db,
    getAiConfig,
    getUserById,
    consumePointsTracked,
    refundPoints,
    logger,
  });

  return {
    db,
    port,
    consumePointsTracked,
    refundPoints,
    logger,
  };
}
