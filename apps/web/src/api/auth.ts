import type {
  PublicUser,
  PointTransaction,
  RegisterRequest,
  LoginRequest,
  UpdateProfileRequest,
  VerifyEmailRequest,
  ResendVerificationResponse,
  RequestResetRequest,
  ResetPasswordRequest,
} from '@taolong/contracts';

const BASE = '';

export function getToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem('od:auth:token');
}

function setToken(token: string, expiresAt: number): void {
  localStorage.setItem('od:auth:token', token);
  localStorage.setItem('od:auth:expiresAt', String(expiresAt));
}

function clearToken(): void {
  localStorage.removeItem('od:auth:token');
  localStorage.removeItem('od:auth:expiresAt');
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  requireAuth = false,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (requireAuth) {
    const token = getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  const resp = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw Object.assign(new Error(msg), { status: resp.status, code: (body as { error?: { code?: string } }).error?.code });
  }
  return resp.json() as Promise<T>;
}

export interface AuthUser {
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

// ---------- auth ----------

type RegisterInput = RegisterRequest & { inviteCode?: string };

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

export async function register(input: RegisterInput): Promise<{ user: AuthUser; message?: string }> {
  return apiFetch<{ user: AuthUser; message?: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function login(input: LoginRequest): Promise<{ user: AuthUser; token: string; expiresAt: number }> {
  const result = await apiFetch<{ user: AuthUser; token: string; expiresAt: number }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setToken(result.token, result.expiresAt);
  return result;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' }, true);
  } catch {
    // Ignore network errors on logout
  }
  clearToken();
}

export async function getMe(): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/api/auth/me', {}, true);
}

export async function getInviteDetails(limit = 100, offset = 0): Promise<ReferralsResponse> {
  return apiFetch<ReferralsResponse>(
    `/api/auth/referrals?limit=${limit}&offset=${offset}`,
    {},
    true,
  );
}

export async function updateProfile(input: UpdateProfileRequest): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  }, true);
}

export async function verifyEmail(input: VerifyEmailRequest): Promise<{
  user: AuthUser;
  message: string;
  token?: string;
  expiresAt?: number;
}> {
  const result = await apiFetch<{ user: AuthUser; message: string; token?: string; expiresAt?: number }>(
    '/api/auth/verify-email',
    {
      method: 'POST',
      body: JSON.stringify({ ...input, createSession: true }),
    },
  );
  if (result.token && result.expiresAt) {
    setToken(result.token, result.expiresAt);
  }
  return result;
}

export async function resendVerificationEmail(): Promise<ResendVerificationResponse> {
  return apiFetch<ResendVerificationResponse>('/api/auth/resend-verification', {
    method: 'POST',
  }, true);
}

export async function requestReset(input: RequestResetRequest): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/request-reset', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function resetPassword(input: ResetPasswordRequest): Promise<{ user: AuthUser; message: string }> {
  return apiFetch<{ user: AuthUser; message: string }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

// ---------- points ----------

export async function getPointsBalance(): Promise<{ balance: number }> {
  return apiFetch<{ balance: number }>('/api/points/balance', {}, true);
}

export async function getPointsTransactions(limit = 50, offset = 0): Promise<{ transactions: PointTransaction[] }> {
  return apiFetch<{ transactions: PointTransaction[] }>(
    `/api/points/transactions?limit=${limit}&offset=${offset}`,
    {},
    true,
  );
}

export interface RechargeOrderResult {
  orderId: string;
  points: number;
  bonusPoints: number;
  priceCny: number;
  qrCode?: string;
  codeUrl?: string;
  qrImageUrl?: string;
  prepayId?: string;
}

export async function createRechargeOrder(
  packageId: string,
  paymentMethod: 'alipay' | 'wechat',
): Promise<RechargeOrderResult> {
  return apiFetch<RechargeOrderResult>('/api/points/recharge/order', {
    method: 'POST',
    body: JSON.stringify({ packageId, paymentMethod }),
  }, true);
}

export async function getRechargeQR(orderId: string): Promise<{ orderId: string; status: string; qrCodeUrl: string | null }> {
  return apiFetch<{ orderId: string; status: string; qrCodeUrl: string | null }>(
    `/api/points/recharge/qr?orderId=${encodeURIComponent(orderId)}`,
    {},
    true,
  );
}

export async function redeemCardKey(cardKey: string): Promise<{ message: string; points: number }> {
  return apiFetch<{ message: string; points: number }>('/api/points/redeem', {
    method: 'POST',
    body: JSON.stringify({ cardKey }),
  }, true);
}

export interface RefundResult {
  refunded: number;
  balance: number;
  txId: string;
}

export async function refundPoints(
  amount: number,
  reason: 'upstream_error' | 'upstream_non_2xx' | 'sse_stream_aborted' | 'concurrent_dedup' | 'export_failed' | 'media_task_failed' | 'manual_admin',
  options?: { description?: string; refTxId?: string },
): Promise<RefundResult> {
  return apiFetch<RefundResult>('/api/points/refund', {
    method: 'POST',
    body: JSON.stringify({ amount, reason, ...options }),
  }, true);
}

// ---------- user data export ----------

export interface ExportPreviewItem {
  type: string;
  label: string;
  count: number;
}

export async function getExportPreview(): Promise<{ items: ExportPreviewItem[] }> {
  return apiFetch<{ items: ExportPreviewItem[] }>('/api/user/export-preview', {}, true);
}

export async function exportUserData(): Promise<void> {
  const token = getStoredToken();
  if (!token) throw new Error('Not authenticated');

  const resp = await fetch('/api/user/export', {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }

  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const disposition = resp.headers.get('Content-Disposition');
  const filenameMatch = disposition?.match(/filename="(.+)"/);
  a.download = filenameMatch ? (filenameMatch[1] ?? `user-data-${Date.now()}.json`) : `user-data-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function deleteUserAccount(password: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/user/account', {
    method: 'DELETE',
    body: JSON.stringify({ password }),
  }, true);
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  }, true);
}

// ---------- token helpers ----------

export function isLoggedIn(): boolean {
  const token = getToken();
  if (!token) return false;
  const expiresAt = localStorage.getItem('od:auth:expiresAt');
  if (expiresAt && parseInt(expiresAt, 10) < Date.now()) {
    clearToken();
    return false;
  }
  return true;
}

export function getStoredToken(): string | null {
  if (!isLoggedIn()) return null;
  return getToken();
}

/**
 * Fetch wrapper that automatically includes auth token for user isolation.
 * Use this for all daemon API calls that need user context.
 */
export async function authFetch(
  input: RequestInfo,
  init?: RequestInit,
): Promise<Response> {
  const requestInit = init ?? {};
  const headers: Record<string, string> = { ...((requestInit.headers as Record<string, string>) ?? {}) };
  const token = getStoredToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (Object.keys(headers).length > 0) return fetch(input, { ...requestInit, headers });
  return init ? fetch(input, init) : fetch(input);
}

// ---------- share links ----------

export interface CreateShareLinkResult {
  shareUrl: string;
  token: string;
  expiresAt: number | null;
  maxViews: number | null;
}

export interface ShareLinkInfo {
  shareUrl: string;
  token: string;
  expiresAt: number | null;
  maxViews: number | null;
  viewCount: number;
  isActive: boolean;
  hasPassword: boolean;
  createdAt: number;
}

export interface SharedProjectData {
  requiresPassword: boolean;
  projectId?: string;
  project?: {
    id: string;
    name: string;
    userId: string;
    createdAt: number;
    updatedAt: number;
  };
  conversation?: {
    id: string;
    title: string | null;
    messages: unknown[];
  };
}

export async function createShareLink(
  projectId: string,
  options?: {
    password?: string;
    expiresInHours?: number;
    maxViews?: number;
  },
): Promise<CreateShareLinkResult> {
  const resp = await apiFetch<CreateShareLinkResult>(
    `/api/projects/${projectId}/share`,
    {
      method: 'POST',
      body: JSON.stringify(options ?? {}),
    },
    true,
  );
  return resp;
}

export async function getShareLink(projectId: string): Promise<ShareLinkInfo> {
  return apiFetch<ShareLinkInfo>(
    `/api/projects/${projectId}/share`,
    {},
    true,
  );
}

export async function revokeShareLink(projectId: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(
    `/api/projects/${projectId}/share`,
    { method: 'DELETE' },
    true,
  );
}

export async function accessSharedProject(token: string): Promise<SharedProjectData> {
  const resp = await fetch(`/api/shared/${token}`);
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw Object.assign(new Error((body as { error?: { message?: string } }).error?.message ?? resp.statusText), {
      status: resp.status,
      code: (body as { error?: { code?: string } }).error?.code,
    });
  }
  return resp.json() as Promise<SharedProjectData>;
}

export async function verifySharePassword(
  token: string,
  password: string,
): Promise<SharedProjectData & { success: boolean }> {
  const resp = await fetch(`/api/shared/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw Object.assign(new Error((body as { error?: { message?: string } }).error?.message ?? resp.statusText), {
      status: resp.status,
      code: (body as { error?: { code?: string } }).error?.code,
    });
  }
  return resp.json() as Promise<SharedProjectData & { success: boolean }>;
}
