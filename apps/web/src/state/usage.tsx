'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { getQuotas, getUsageSummary, type QuotaInfo, type UsageSummary } from '../api/usage';

/**
 * Global "usage quota" view-model.
 *
 * Lives at app root so the header, settings, and quota warning components
 * all see the same quota data without each one re-fetching.
 */

interface UsageContextValue {
  quotas: QuotaInfo[];
  summary: UsageSummary | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getQuotaByType: (type: QuotaInfo['type']) => QuotaInfo | undefined;
  isQuotaWarning: (type: QuotaInfo['type']) => boolean;
  isQuotaExceeded: (type: QuotaInfo['type']) => boolean;
}

const UsageContext = createContext<UsageContextValue | null>(null);

const WARNING_THRESHOLD = 0.8; // 80%

export function UsageProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [quotas, setQuotas] = useState<QuotaInfo[]>([]);
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [quotasData, summaryData] = await Promise.all([
        getQuotas(),
        getUsageSummary(),
      ]);
      setQuotas(quotasData.quotas);
      setSummary(summaryData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch usage data');
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Initial fetch when authenticated
  useEffect(() => {
    if (!user) {
      setQuotas([]);
      setSummary(null);
      setError(null);
      return;
    }
    void refresh();
  }, [user, refresh]);

  const getQuotaByType = useCallback(
    (type: QuotaInfo['type']): QuotaInfo | undefined => {
      return quotas.find((q) => q.type === type);
    },
    [quotas],
  );

  const isQuotaWarning = useCallback(
    (type: QuotaInfo['type']): boolean => {
      const quota = quotas.find((q) => q.type === type);
      if (!quota || quota.total === 0) return false;
      return quota.used / quota.total >= WARNING_THRESHOLD;
    },
    [quotas],
  );

  const isQuotaExceeded = useCallback(
    (type: QuotaInfo['type']): boolean => {
      const quota = quotas.find((q) => q.type === type);
      if (!quota) return false;
      return quota.remaining <= 0;
    },
    [quotas],
  );

  const value = useMemo<UsageContextValue>(
    () => ({
      quotas,
      summary,
      loading,
      error,
      refresh,
      getQuotaByType,
      isQuotaWarning,
      isQuotaExceeded,
    }),
    [quotas, summary, loading, error, refresh, getQuotaByType, isQuotaWarning, isQuotaExceeded],
  );

  return <UsageContext.Provider value={value}>{children}</UsageContext.Provider>;
}

export function useUsage(): UsageContextValue {
  const ctx = useContext(UsageContext);
  if (!ctx) {
    throw new Error('useUsage must be used within UsageProvider');
  }
  return ctx;
}
