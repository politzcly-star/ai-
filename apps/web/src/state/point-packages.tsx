import { useCallback, useEffect, useState } from 'react';

import type { PointPackage, PointPackageListResponse } from '@taolong/contracts';

const FIVE_MINUTES = 5 * 60 * 1000;

interface Cache {
  fetchedAt: number;
  data: PointPackageListResponse | null;
  inFlight: Promise<PointPackageListResponse> | null;
}

const cache: Cache = { fetchedAt: 0, data: null, inFlight: null };

export function __resetPointPackagesCache(): void {
  cache.fetchedAt = 0;
  cache.data = null;
  cache.inFlight = null;
}

export function usePointPackages(): {
  packages: PointPackage[];
  currency: PointPackageListResponse['currency'];
  pointsPerCny: number;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} {
  const [data, setData] = useState<PointPackageListResponse | null>(cache.data);
  const [isLoading, setIsLoading] = useState<boolean>(cache.data === null);
  const [error, setError] = useState<string | null>(null);

  const fetchOnce = useCallback(async (force = false): Promise<void> => {
    const stale = Date.now() - cache.fetchedAt > FIVE_MINUTES;
    if (!force && cache.data && !stale) {
      setData(cache.data);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const promise = cache.inFlight ?? fetch('/api/points/packages', { credentials: 'include' })
        .then(async (r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return (await r.json()) as PointPackageListResponse;
        });
      cache.inFlight = promise;
      const fresh = await promise;
      cache.data = fresh;
      cache.fetchedAt = Date.now();
      setData(fresh);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      cache.inFlight = null;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void fetchOnce(false); }, [fetchOnce]);

  return {
    packages: data?.packages ?? [],
    currency: data?.currency ?? 'CNY',
    pointsPerCny: data?.pointsPerCny ?? 100,
    isLoading,
    error,
    refresh: () => fetchOnce(true),
  };
}
