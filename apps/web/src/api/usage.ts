import { authFetch } from './auth';

// ---------- types ----------

export interface QuotaInfo {
  type: string;
  total: number;
  used: number;
  remaining: number;
  resetAt: string | null;
}

export interface UsageLog {
  id: string;
  actionType: string;
  cost: number;
  status: 'success' | 'failed';
  metadata: Record<string, unknown> | null;
  createdAt: number;
}

export interface UsageSummary {
  thisMonth: {
    projectsCreated: number;
    imagesGenerated: number;
    videosGenerated: number;
    exports: number;
    pointsConsumed: number;
  };
  allTime: {
    totalPoints: number;
    actionCounts: Record<string, number>;
  };
}

// ---------- API calls ----------

export async function getUsageQuotas(): Promise<{ quotas: QuotaInfo[] }> {
  const resp = await authFetch('/api/usage/quotas');
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  return resp.json() as Promise<{ quotas: QuotaInfo[] }>;
}

// Alias for compatibility with existing usage state
export const getQuotas = getUsageQuotas;

export async function getUsageLogs(options?: {
  type?: string;
  limit?: number;
  offset?: number;
}): Promise<{ logs: UsageLog[]; total: number }> {
  const params = new URLSearchParams();
  if (options?.type) params.set('type', options.type);
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.offset) params.set('offset', String(options.offset));

  const query = params.toString();
  const resp = await authFetch(`/api/usage/logs${query ? `?${query}` : ''}`);
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  return resp.json() as Promise<{ logs: UsageLog[]; total: number }>;
}

export async function getUsageSummary(): Promise<{ thisMonth: UsageSummary['thisMonth']; allTime: UsageSummary['allTime'] }> {
  const resp = await authFetch('/api/usage/summary');
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    const msg = (body as { error?: { message?: string } }).error?.message ?? resp.statusText;
    throw new Error(msg);
  }
  return resp.json() as Promise<{ thisMonth: UsageSummary['thisMonth']; allTime: UsageSummary['allTime'] }>;
}
