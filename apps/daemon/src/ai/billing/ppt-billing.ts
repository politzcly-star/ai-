import {
  consumePointsTracked as dbConsumePointsTracked,
  getUserById as dbGetUserById,
  type AiConfig,
  type DbUser,
  type SqliteDb,
} from '../../db.js';

const PPT_AGENT_DESCRIPTION = 'ppt agent deck';
const INSUFFICIENT_POINTS_MESSAGE = '\u79ef\u5206\u4e0d\u8db3\uff0c\u8bf7\u5145\u503c\u540e\u518d\u8bd5';

type ConsumedPoints = { ok: true; txId: string } | { ok: false };

type UnauthorizedBody = {
  error: { code: 'UNAUTHORIZED'; message: 'User not found' };
};

type InsufficientPointsBody = {
  error: { code: 'INSUFFICIENT_POINTS'; message: typeof INSUFFICIENT_POINTS_MESSAGE };
};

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
  preflight: (
    userId: string,
    cfg: Pick<AiConfig, 'costPerCall'> | null | undefined,
  ) => PptBillingPreflightResult;
  consumeAfterArtifacts: (
    userId: string,
    cost: number,
    metadata: PptBillingMetadata,
  ) => PptBillingConsumeResult;
}

interface PptBillingDeps {
  db: SqliteDb;
  getUserById?: (db: SqliteDb, userId: string) => Pick<DbUser, 'pointsBalance'> | null;
  consumePointsTracked?: (
    db: SqliteDb,
    userId: string,
    amount: number,
    description: string,
    metadata?: Record<string, unknown>,
  ) => ConsumedPoints;
}

export function resolvePptAgentCost(
  cfg: Pick<AiConfig, 'costPerCall'> | null | undefined,
): number {
  return Math.max(0, Math.round(Number(cfg?.costPerCall ?? 1)));
}

export function createPptBillingPort(deps: PptBillingDeps): PptBillingPort {
  const {
    db,
    getUserById = dbGetUserById,
    consumePointsTracked = dbConsumePointsTracked,
  } = deps;

  return {
    preflight(userId, cfg) {
      const cost = resolvePptAgentCost(cfg);
      const userRow = getUserById(db, userId);
      if (!userRow) {
        return {
          ok: false,
          status: 401,
          body: { error: { code: 'UNAUTHORIZED', message: 'User not found' } },
        };
      }
      if (cost > 0 && userRow.pointsBalance < cost) {
        return insufficientPointsResult();
      }
      return { ok: true, cost };
    },

    consumeAfterArtifacts(userId, cost, metadata) {
      if (cost <= 0) {
        return { ok: true, consumed: null };
      }
      const consumed = consumePointsTracked(db, userId, cost, PPT_AGENT_DESCRIPTION, {
        surface: 'ppt-agent',
        projectId: metadata.projectId,
        pptxFile: metadata.pptxFile,
        previewFile: metadata.previewFile,
        slideCount: metadata.slideCount,
        language: metadata.language,
      });
      if (!consumed.ok) {
        return insufficientPointsResult();
      }
      return { ok: true, consumed };
    },
  };
}

function insufficientPointsResult(): { ok: false; status: 402; body: InsufficientPointsBody } {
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
