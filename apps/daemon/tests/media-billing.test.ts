import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMediaBillingPort } from '../src/ai/billing/media-billing.js';
import type { AiConfig, DbUser, SqliteDb } from '../src/db.js';

describe('media billing port', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the route-compatible insufficient points result without consuming', () => {
    const harness = createHarness({ costPerCall: 7, pointsBalance: 6 });

    const result = harness.port.preflightAndConsume('usr_1');

    expect(result).toEqual({
      ok: false,
      status: 402,
      body: {
        error: {
          code: 'INSUFFICIENT_POINTS',
          message: '\u79ef\u5206\u4e0d\u8db3\uff0c\u8bf7\u5145\u503c\u540e\u518d\u8bd5',
        },
      },
    });
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('returns the route-compatible unauthorized result when the user is missing', () => {
    const harness = createHarness({ userExists: false });

    const result = harness.port.preflightAndConsume('usr_missing');

    expect(result).toEqual({
      ok: false,
      status: 401,
      body: { error: { code: 'UNAUTHORIZED', message: 'User not found' } },
    });
    expect(harness.consumePointsTracked).not.toHaveBeenCalled();
  });

  it('consumes the resolved media task cost with the existing transaction description', () => {
    const harness = createHarness({ costPerCall: 3, pointsBalance: 10 });

    const result = harness.port.preflightAndConsume('usr_2');

    expect(result).toEqual({
      ok: true,
      cost: 3,
      consumed: { ok: true, txId: 'ptx_media' },
    });
    expect(harness.consumePointsTracked).toHaveBeenCalledWith(
      harness.db,
      'usr_2',
      3,
      'media task (image/video/audio)',
    );
  });

  it('refunds failed tasks only when points were consumed', () => {
    const harness = createHarness();

    harness.port.refundOnFailure('usr_3', 5, { ok: true, txId: 'ptx_ref' });
    harness.port.refundOnFailure('usr_3', 5, { ok: false });

    expect(harness.refundPoints).toHaveBeenCalledTimes(1);
    expect(harness.refundPoints).toHaveBeenCalledWith(
      harness.db,
      'usr_3',
      5,
      'media_task_failed',
      { refTxId: 'ptx_ref' },
    );
  });

  it('swallows refund errors and preserves the existing log message', () => {
    const refundPoints = vi.fn(() => {
      throw new Error('refund exploded');
    });
    const harness = createHarness({ refundPoints });

    expect(() => {
      harness.port.refundOnFailure('usr_4', 2, { ok: true, txId: 'ptx_fail' });
    }).not.toThrow();

    expect(harness.logger.error).toHaveBeenCalledWith('[media/generate] refund failed: refund exploded');
  });

  it('triggers low points notification after success when balance is below ten', () => {
    const harness = createHarness({ pointsBalance: 9 });

    harness.port.notifyLowPointsIfNeeded('usr_5');

    expect(harness.triggerLowPointsNotification).toHaveBeenCalledWith(harness.db, 'usr_5', 9);
  });

  it('does not trigger low points notification when balance is ten or higher', () => {
    const harness = createHarness({ pointsBalance: 10 });

    harness.port.notifyLowPointsIfNeeded('usr_6');

    expect(harness.triggerLowPointsNotification).not.toHaveBeenCalled();
  });
});

function createHarness(options: {
  costPerCall?: number;
  pointsBalance?: number;
  userExists?: boolean;
  refundPoints?: ReturnType<typeof vi.fn>;
} = {}) {
  const db = {} as SqliteDb;
  const getAiConfig = vi.fn(() =>
    options.costPerCall === undefined
      ? null
      : ({ costPerCall: options.costPerCall } as Pick<AiConfig, 'costPerCall'>),
  );
  const getUserById = vi.fn(() =>
    options.userExists === false
      ? null
      : ({ pointsBalance: options.pointsBalance ?? 100 } as Pick<DbUser, 'pointsBalance'>),
  );
  const consumePointsTracked = vi.fn(() => ({ ok: true as const, txId: 'ptx_media' }));
  const refundPoints = options.refundPoints ?? vi.fn();
  const triggerLowPointsNotification = vi.fn();
  const logger = { error: vi.fn() };
  const port = createMediaBillingPort({
    db,
    getAiConfig,
    getUserById,
    consumePointsTracked,
    refundPoints,
    triggerLowPointsNotification,
    logger,
  });

  return {
    db,
    port,
    consumePointsTracked,
    refundPoints,
    triggerLowPointsNotification,
    logger,
  };
}
