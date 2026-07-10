import {
  consumePointsTracked as dbConsumePointsTracked,
  getAiConfig as dbGetAiConfig,
  getUserById as dbGetUserById,
  refundPoints as dbRefundPoints,
  type AiConfig,
  type DbUser,
  type SqliteDb,
} from '../../db.js';
import { triggerLowPointsNotification as notifyLowPoints } from '../tasks/media-notifications.js';

const MEDIA_TASK_DESCRIPTION = 'media task (image/video/audio)';
const INSUFFICIENT_POINTS_MESSAGE = '\u79ef\u5206\u4e0d\u8db3\uff0c\u8bf7\u5145\u503c\u540e\u518d\u8bd5';

type ConsumedPoints = { ok: true; txId: string } | { ok: false };

type RouteErrorBody =
  | { error: { code: 'UNAUTHORIZED'; message: 'User not found' } }
  | { error: { code: 'INSUFFICIENT_POINTS'; message: typeof INSUFFICIENT_POINTS_MESSAGE } };

export type MediaBillingPreflightResult =
  | { ok: true; cost: number; consumed: ConsumedPoints }
  | { ok: false; status: 401 | 402; body: RouteErrorBody };

export interface MediaBillingPort {
  resolveCost: () => number;
  preflightAndConsume: (userId: string) => MediaBillingPreflightResult;
  refundOnFailure: (userId: string, cost: number, consumed: ConsumedPoints) => void;
  notifyLowPointsIfNeeded: (userId: string) => void;
}

interface MediaBillingDeps {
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
  triggerLowPointsNotification?: (db: SqliteDb, userId: string, pointsBalance: number) => void;
  logger?: Pick<typeof console, 'error'>;
}

export function createMediaBillingPort(deps: MediaBillingDeps): MediaBillingPort {
  const {
    db,
    getAiConfig = dbGetAiConfig,
    getUserById = dbGetUserById,
    consumePointsTracked = dbConsumePointsTracked,
    refundPoints = dbRefundPoints,
    triggerLowPointsNotification = notifyLowPoints,
    logger = console,
  } = deps;

  const resolveCost = (): number => {
    const cfg = getAiConfig(db);
    return cfg?.costPerCall ?? 1;
  };

  return {
    resolveCost,

    preflightAndConsume(userId: string): MediaBillingPreflightResult {
      const cost = resolveCost();
      const userRow = getUserById(db, userId);
      if (!userRow) {
        return {
          ok: false,
          status: 401,
          body: { error: { code: 'UNAUTHORIZED', message: 'User not found' } },
        };
      }
      if (userRow.pointsBalance < cost) {
        return {
          ok: false,
          status: 402,
          body: {
            error: {
              code: 'INSUFFICIENT_POINTS',
              message: INSUFFICIENT_POINTS_MESSAGE,
            },
          },
        };
      }
      const consumed = consumePointsTracked(db, userId, cost, MEDIA_TASK_DESCRIPTION);
      return { ok: true, cost, consumed };
    },

    refundOnFailure(userId: string, cost: number, consumed: ConsumedPoints): void {
      if (!consumed.ok) return;
      try {
        refundPoints(db, userId, cost, 'media_task_failed', { refTxId: consumed.txId });
      } catch (refundErr) {
        logger.error(`[media/generate] refund failed: ${(refundErr as Error).message}`);
      }
    },

    notifyLowPointsIfNeeded(userId: string): void {
      const updatedUser = getUserById(db, userId);
      if (updatedUser && updatedUser.pointsBalance < 10) {
        triggerLowPointsNotification(db, userId, updatedUser.pointsBalance);
      }
    },
  };
}
