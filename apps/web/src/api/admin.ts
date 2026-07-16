const ADMIN_TOKEN_KEY = 'od:admin:token';
const ADMIN_EXPIRES_KEY = 'od:admin:expiresAt';

export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  pointsBalance: number;
  emailVerified: boolean;
  isAdmin: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AdminTransaction {
  id: string;
  userId: string;
  userEmail: string;
  kind: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: number;
}

export interface AdminStats {
  totalUsers: number;
  totalRecharge: number;
  totalConsumption: number;
  totalPointsBalance: number;
  recentRecharges: number;
}

function getAdminToken(): string | null {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

function setAdminToken(token: string, expiresAt: number): void {
  localStorage.setItem(ADMIN_TOKEN_KEY, token);
  localStorage.setItem(ADMIN_EXPIRES_KEY, String(expiresAt));
}

function clearAdminToken(): void {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_EXPIRES_KEY);
}

function isAdminTokenValid(): boolean {
  const token = getAdminToken();
  if (!token) return false;
  const expiresAt = localStorage.getItem(ADMIN_EXPIRES_KEY);
  if (expiresAt && parseInt(expiresAt, 10) < Date.now()) {
    clearAdminToken();
    return false;
  }
  return true;
}

async function adminFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  const token = getAdminToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const resp = await fetch(`${path}`, { ...options, headers });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw Object.assign(new Error(msg), { status: resp.status, code: (body as { error?: { code?: string } }).error?.code });
  }
  return resp.json() as Promise<T>;
}

export function isAdminLoggedIn(): boolean {
  return isAdminTokenValid();
}

export function getStoredAdminToken(): string | null {
  if (!isAdminTokenValid()) return null;
  return getAdminToken();
}

export async function adminLogin(email: string, password: string): Promise<{
  user: AdminUser;
  token: string;
  expiresAt: number;
}> {
  const result = await adminFetch<{ user: AdminUser; token: string; expiresAt: number }>(
    '/api/admin/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
  );
  setAdminToken(result.token, result.expiresAt);
  return result;
}

export async function adminLogout(): Promise<void> {
  try {
    await adminFetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // Ignore
  }
  clearAdminToken();
}

export async function getAdminMe(): Promise<{ user: AdminUser }> {
  return adminFetch<{ user: AdminUser }>('/api/admin/me');
}

export async function getAdminUsers(options?: {
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ users: AdminUser[]; total: number; limit: number; offset: number }> {
  const params = new URLSearchParams();
  if (options?.search) params.set('search', options.search);
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.offset) params.set('offset', String(options.offset));
  const qs = params.toString();
  return adminFetch<{ users: AdminUser[]; total: number; limit: number; offset: number }>(
    `/api/admin/users${qs ? `?${qs}` : ''}`,
  );
}

export async function getAdminUser(id: string): Promise<{ user: AdminUser }> {
  return adminFetch<{ user: AdminUser }>(`/api/admin/users/${id}`);
}

export async function adminAddUserPoints(
  userId: string,
  amount: number,
  description?: string,
): Promise<{ user: AdminUser }> {
  return adminFetch<{ user: AdminUser }>(`/api/admin/users/${userId}/points`, {
    method: 'POST',
    body: JSON.stringify({ amount, description }),
  });
}

export async function adminSetUserAdmin(
  userId: string,
  isAdmin: boolean,
): Promise<{ user: AdminUser }> {
  return adminFetch<{ user: AdminUser }>(`/api/admin/users/${userId}/admin`, {
    method: 'PATCH',
    body: JSON.stringify({ isAdmin }),
  });
}

export async function getAdminTransactions(options?: {
  userId?: string;
  kind?: 'credit' | 'debit';
  limit?: number;
  offset?: number;
}): Promise<{ transactions: AdminTransaction[]; total: number; limit: number; offset: number }> {
  const params = new URLSearchParams();
  if (options?.userId) params.set('userId', options.userId);
  if (options?.kind) params.set('kind', options.kind);
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.offset) params.set('offset', String(options.offset));
  const qs = params.toString();
  return adminFetch<{ transactions: AdminTransaction[]; total: number; limit: number; offset: number }>(
    `/api/admin/transactions${qs ? `?${qs}` : ''}`,
  );
}

export async function getAdminStats(): Promise<AdminStats> {
  return adminFetch<AdminStats>('/api/admin/stats');
}

export interface AdminPaymentConfig {
  alipayAppId: string;
  alipayEnabled: boolean;
  wechatMchId: string;
  wechatAppId: string;
  wechatEnabled: boolean;
  hasAlipayKeys: boolean;
  hasWechatKeys: boolean;
}

export interface AdminCardKey {
  id: string;
  cardKey: string;
  points: number;
  usedBy: string | null;
  usedAt: number | null;
  createdAt: number;
  userEmail: string | null;
}

export interface AdminRechargeOrder {
  id: string;
  userId: string;
  userEmail: string | null;
  amount: number;
  paymentMethod: string;
  status: string;
  qrCodeUrl: string | null;
  paidAt: number | null;
  createdAt: number;
}

export async function getAdminPaymentConfig(): Promise<AdminPaymentConfig> {
  return adminFetch<AdminPaymentConfig>('/api/admin/payment-config');
}

export async function saveAdminPaymentConfig(config: Partial<{
  alipayAppId: string;
  alipayPrivateKey: string;
  alipayPublicKey: string;
  alipayEnabled: boolean;
  wechatMchId: string;
  wechatApiKey: string;
  wechatAppId: string;
  wechatEnabled: boolean;
}>): Promise<{ ok: boolean }> {
  return adminFetch<{ ok: boolean }>('/api/admin/payment-config', {
    method: 'PUT',
    body: JSON.stringify(config),
  });
}

export interface AdminAiConfig {
  provider: 'openai' | 'anthropic' | 'azure' | 'google' | 'ollama';
  baseUrl: string;
  apiKeyConfigured: boolean;
  apiKeyTail: string;
  model: string;
  costPerCall: number;
  enabled: boolean;
}

export async function getAdminAiConfig(): Promise<AdminAiConfig> {
  return adminFetch<AdminAiConfig>('/api/admin/ai-config');
}

export interface AdminAiConfigUpdate {
  provider: 'openai' | 'anthropic' | 'azure' | 'google' | 'ollama';
  baseUrl: string;
  apiKey: string;
  clearApiKey: boolean;
  model: string;
  costPerCall: number;
  enabled: boolean;
}

export async function saveAdminAiConfig(config: Partial<AdminAiConfigUpdate>): Promise<{ ok: boolean }> {
  return adminFetch<{ ok: boolean }>('/api/admin/ai-config', {
    method: 'PUT',
    body: JSON.stringify(config),
  });
}

export async function getAdminCardKeys(options?: {
  search?: string;
  used?: boolean;
  limit?: number;
  offset?: number;
}): Promise<{ cardKeys: AdminCardKey[]; total: number; limit: number; offset: number }> {
  const params = new URLSearchParams();
  if (options?.search) params.set('search', options.search);
  if (options?.used !== undefined) params.set('used', String(options.used));
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.offset) params.set('offset', String(options.offset));
  const qs = params.toString();
  return adminFetch<{ cardKeys: AdminCardKey[]; total: number; limit: number; offset: number }>(
    `/api/admin/card-keys${qs ? `?${qs}` : ''}`,
  );
}

export async function createAdminCardKey(points: number): Promise<{ cardKey: string; points: number }> {
  return adminFetch<{ cardKey: string; points: number }>('/api/admin/card-keys', {
    method: 'POST',
    body: JSON.stringify({ points }),
  });
}

export async function deleteAdminCardKey(id: string): Promise<{ ok: boolean }> {
  return adminFetch<{ ok: boolean }>(`/api/admin/card-keys/${id}`, {
    method: 'DELETE',
  });
}

export async function getAdminRechargeOrders(options?: {
  status?: string;
  userId?: string;
  limit?: number;
  offset?: number;
}): Promise<{ orders: AdminRechargeOrder[]; total: number; limit: number; offset: number }> {
  const params = new URLSearchParams();
  if (options?.status) params.set('status', options.status);
  if (options?.userId) params.set('userId', options.userId);
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.offset) params.set('offset', String(options.offset));
  const qs = params.toString();
  return adminFetch<{ orders: AdminRechargeOrder[]; total: number; limit: number; offset: number }>(
    `/api/admin/recharge-orders${qs ? `?${qs}` : ''}`,
  );
}

// Audit Logs API
export interface AdminAuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: number;
}

export interface AdminAuditLogStats {
  actionCounts: Record<string, number>;
  total: number;
}

export async function getAdminAuditLogs(options?: {
  actorId?: string;
  action?: string;
  targetType?: string;
  limit?: number;
  offset?: number;
}): Promise<{ logs: AdminAuditLog[]; total: number; limit: number; offset: number }> {
  const params = new URLSearchParams();
  if (options?.actorId) params.set('actorId', options.actorId);
  if (options?.action) params.set('action', options.action);
  if (options?.targetType) params.set('targetType', options.targetType);
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.offset) params.set('offset', String(options.offset));
  const qs = params.toString();
  return adminFetch<{ logs: AdminAuditLog[]; total: number; limit: number; offset: number }>(
    `/api/admin/audit-logs${qs ? `?${qs}` : ''}`,
  );
}

export async function getAdminAuditLogStats(since?: number): Promise<AdminAuditLogStats> {
  const params = new URLSearchParams();
  if (since) params.set('since', String(since));
  const qs = params.toString();
  return adminFetch<AdminAuditLogStats>(`/api/admin/audit-logs/stats${qs ? `?${qs}` : ''}`);
}
