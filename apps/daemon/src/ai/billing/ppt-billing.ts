import {
  consumePointsTracked as dbConsumePointsTracked,
  getUserById as dbGetUserById,
  refundPoints as dbRefundPoints,
  type AiConfig,
  type DbUser,
  type SqliteDb,
} from '../../db.js';

const PPT_AGENT_DESCRIPTION = 'ppt agent deck';
const INSUFFICIENT_POINTS_MESSAGE = '积分不足，请充值后再试';

type ConsumedPoints = { ok: true; txId: string } | { ok: false };
type UnauthorizedBody = { error: { code: 'UNAUTHORIZED'; message: 'User not found' } };
type InsufficientPointsBody = { error: { code: 'INSUFFICIENT_POINTS'; message: typeof INSUFFICIENT_POINTS_MESSAGE } };

export type PptBillingPreflightResult =
  | { ok: true; cost: number }
  | { ok: false; status: 401; body: UnauthorizedBody }
  | { ok: false; status: 402; body: InsufficientPointsBody };
export type PptBillingConsumeResult =
  | { ok: true; consumed: ConsumedPoints | null }
  | { ok: false; status: 402; body: InsufficientPointsBody };

export interface PptBillingMetadata {
  projectId: string;
  pptxFile: string;
  previewFile: string;
  slideCount: number;
  language: string;
}

export interface PptBillingPort {
  preflight: (userId: string, cfg: Pick<AiConfig, 'costPerCall'> | null | undefined) => PptBillingPreflightResult;
  consumeAfterArtifacts: (userId: string, cost: number, metadata: PptBillingMetadata) => PptBillingConsumeResult;
  refundConsumed: (userId: string, cost: number, consumed: Extract<ConsumedPoints, { ok: true }>, metadata: PptBillingMetadata) => void;
}

interface PptBillingDeps {
  db: SqliteDb;
  getUserById?: (db: SqliteDb, userId: string) => Pick<DbUser, 'pointsBalance'> | null;
  consumePointsTracked?: (db: SqliteDb, userId: string, amount: number, description: string, metadata?: Record<string, unknown>) => ConsumedPoints;
  refundPoints?: (db: SqliteDb, userId: string, amount: number, reason: string, metadata?: Record<string, unknown>) => { txId: string; balance: number };
}

export function resolvePptAgentCost(cfg: Pick<AiConfig, 'costPerCall'> | null | undefined): number {
  return Math.max(0, Math.round(Number(cfg?.costPerCall ?? 1)));
}

export function createPptBillingPort(deps: PptBillingDeps): PptBillingPort {
  const { db, getUserById = dbGetUserById, consumePointsTracked = dbConsumePointsTracked, refundPoints = dbRefundPoints } = deps;
  return {
    preflight(userId, cfg) {
      const cost = resolvePptAgentCost(cfg);
      const userRow = getUserById(db, userId);
      if (!userRow) return { ok: false, status: 401, body: { error: { code: 'UNAUTHORIZED', message: 'User not found' } } };
      if (cost > 0 && userRow.pointsBalance < cost) return insufficientPointsResult();
      return { ok: true, cost };
    },
    consumeAfterArtifacts(userId, cost, metadata) {
      if (cost <= 0) return { ok: true, consumed: null };
      const consumed = consumePointsTracked(db, userId, cost, PPT_AGENT_DESCRIPTION, {
        surface: 'ppt-agent', projectId: metadata.projectId, pptxFile: metadata.pptxFile,
        previewFile: metadata.previewFile, slideCount: metadata.slideCount, language: metadata.language,
      });
      return consumed.ok ? { ok: true, consumed } : insufficientPointsResult();
    },
    refundConsumed(userId, cost, consumed, metadata) {
      if (cost <= 0) return;
      refundPoints(db, userId, cost, 'ppt_design_run_deadline', {
        refTxId: consumed.txId,
        surface: 'ppt-design-run',
        projectId: metadata.projectId,
        pptxFile: metadata.pptxFile,
        previewFile: metadata.previewFile,
      });
    },
  };
}

function insufficientPointsResult(): { ok: false; status: 402; body: InsufficientPointsBody } {
  return { ok: false, status: 402, body: { error: { code: 'INSUFFICIENT_POINTS', message: INSUFFICIENT_POINTS_MESSAGE } } };
}
