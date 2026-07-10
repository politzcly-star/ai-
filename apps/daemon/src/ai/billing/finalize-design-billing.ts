import {
  consumePointsTracked as dbConsumePointsTracked,
  getAiConfig as dbGetAiConfig,
  getUserById as dbGetUserById,
  refundPoints as dbRefundPoints,
  type AiConfig,
  type DbUser,
  type SqliteDb,
} from '../../db.js';

export const FINALIZE_DESIGN_DESCRIPTION = 'finalize design package (anthropic)';
export const FINALIZE_INSUFFICIENT_POINTS_MESSAGE =
  '\u79ef\u5206\u4e0d\u8db3\uff0c\u8bf7\u5145\u503c\u540e\u518d\u8bd5';

type ConsumedPoints = { ok: true; txId: string } | { ok: false };

type FinalizeBillingErrorBody =
  | { error: { code: 'UNAUTHORIZED'; message: 'User not found' } }
  | {
      error: {
        code: 'INSUFFICIENT_POINTS';
        message: typeof FINALIZE_INSUFFICIENT_POINTS_MESSAGE;
      };
    };

export type FinalizeBillingPreflightResult =
  | { ok: true; costPerCall: number; consumed: ConsumedPoints }
  | { ok: false; status: 401 | 402; body: FinalizeBillingErrorBody };

export interface FinalizeBillingPort {
  preflightAndConsume: (userId: string) => FinalizeBillingPreflightResult;
  refundOnError: (
    userId: string,
    costPerCall: number,
    consumed: ConsumedPoints,
    reason: string,
  ) => void;
}

interface FinalizeBillingDeps {
  db: SqliteDb;
  getAiConfig?: (db: SqliteDb) => Pick<AiConfig, 'costPerCall'> | null;
  getUserById?: (db: SqliteDb, userId: string) => Pick<DbUser, 'pointsBalance'> | null;
  consumePointsTracked?: (
    db: SqliteDb,
    userId: string,
    amount: number,
    description: string,
  ) => ConsumedPoints;
  refundPoints?: (
    db: SqliteDb,
    userId: string,
    amount: number,
    reason: string,
    metadata?: Record<string, unknown>,
  ) => unknown;
  logger?: Pick<typeof console, 'error'>;
}

export function createFinalizeBillingPort(deps: FinalizeBillingDeps): FinalizeBillingPort {
  const {
    db,
    getAiConfig = dbGetAiConfig,
    getUserById = dbGetUserById,
    consumePointsTracked = dbConsumePointsTracked,
    refundPoints = dbRefundPoints,
    logger = console,
  } = deps;

  return {
    preflightAndConsume(userId: string): FinalizeBillingPreflightResult {
      const cfg = getAiConfig(db);
      const costPerCall = Math.max(0, Number(cfg?.costPerCall ?? 1) || 0);
      const userRow = getUserById(db, userId);
      if (!userRow) {
        return {
          ok: false,
          status: 401,
          body: { error: { code: 'UNAUTHORIZED', message: 'User not found' } },
        };
      }
      if (userRow.pointsBalance < costPerCall) {
        return {
          ok: false,
          status: 402,
          body: {
            error: {
              code: 'INSUFFICIENT_POINTS',
              message: FINALIZE_INSUFFICIENT_POINTS_MESSAGE,
            },
          },
        };
      }
      const consumed = consumePointsTracked(db, userId, costPerCall, FINALIZE_DESIGN_DESCRIPTION);
      return { ok: true, costPerCall, consumed };
    },

    refundOnError(
      userId: string,
      costPerCall: number,
      consumed: ConsumedPoints,
      reason: string,
    ): void {
      if (!consumed.ok) return;
      try {
        refundPoints(db, userId, costPerCall, reason, { refTxId: consumed.txId });
      } catch (refundErr) {
        logger.error(`[finalize/anthropic] refund failed: ${(refundErr as Error).message}`);
      }
    },
  };
}
