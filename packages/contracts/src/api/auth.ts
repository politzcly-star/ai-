import type { JsonValue } from '../common.js';

// ---------- user types ----------

export interface PublicUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  pointsBalance: number;
  emailVerified: boolean;
  isAdmin: boolean;
  inviteCode: string;
  createdAt: number;
}

export interface PointTransaction {
  id: string;
  kind: PointTransactionKind;
  amount: number;
  balanceAfter: number;
  description: string | null;
  metadata: JsonValue | null;
  createdAt: number;
}

/**
 * Discriminator union for `point_transactions.kind`.
 *
 * Daemon writes one of these values (see `apps/daemon/src/db.ts`):
 *   - `credit`     — `addPoints()` for amount > 0
 *   - `debit`      — `addPoints()` for amount < 0 (legacy path)
 *   - `recharge`   — Alipay / WeChat / card-key top-ups (`addRechargePoints()`)
 *   - `consume`    — AI proxy call, export, media generation (r_p0_02)
 *   - `refund`     — refund for failed / cancelled calls (r_p0_02)
 *
 * Frontend reads via `PointTransaction.kind`; rendering helpers in
 * `apps/web/src/components/PersonalCenter.tsx` filter on these exact strings.
 */
export type PointTransactionKind =
  | 'credit'
  | 'debit'
  | 'recharge'
  | 'consume'
  | 'refund';

/**
 * Why a refund was issued. Surfaced in the audit trail via
 * `point_transactions.metadata_json.reason`. Free-form for `manual_admin`
 * (operator-triggered), structured for the proxy failure paths.
 */
export type RefundReason =
  | 'upstream_error'
  | 'upstream_non_2xx'
  | 'sse_stream_aborted'
  | 'concurrent_dedup'
  | 'export_failed'
  | 'media_task_failed'
  | 'manual_admin';

export interface RefundRequest {
  amount: number;
  reason: RefundReason;
  description?: string;
  metadata?: JsonValue;
  refTxId?: string;
}

export interface RefundResponse {
  refunded: number;
  balance: number;
  txId: string;
}

// ---------- auth request/response ----------

export interface RegisterRequest {
  email: string;
  password: string;
  displayName?: string;
  inviteCode?: string;
}

export interface RegisterResponse {
  user: PublicUser;
  message?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: PublicUser;
  token: string;
  expiresAt: number;
}

export interface ProfileResponse {
  user: PublicUser;
}

export interface UpdateProfileRequest {
  displayName?: string | null;
  avatarUrl?: string | null;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface VerifyEmailResponse {
  user: PublicUser;
  message: string;
  token?: string;
  expiresAt?: number;
}

export interface ResendVerificationResponse {
  message: string;
  expiresAt: number;
}

export interface RequestResetRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface ResetPasswordResponse {
  user: PublicUser;
  message: string;
}

export interface PointsBalanceResponse {
  balance: number;
}

export interface PointsTransactionsResponse {
  transactions: PointTransaction[];
}

export interface ReferralRecord {
  id: string;
  inviteeName: string;
  createdAt: number;
}

export interface ReferralsResponse {
  inviteCode: string;
  inviteCount: number;
  referrals: ReferralRecord[];
}

export interface PointsDeductRequest {
  amount: number;
  description?: string;
  metadata?: JsonValue;
}

export interface PointsDeductResponse {
  deducted: number;
  balance: number;
}
