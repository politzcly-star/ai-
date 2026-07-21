// @vitest-environment jsdom

import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { __resetPointPackagesCache, usePointPackages } from '../src/state/point-packages';

const mockFetch = vi.fn();

beforeEach(() => {
  mockFetch.mockReset();
  __resetPointPackagesCache();
  (globalThis as unknown as { fetch: typeof fetch }).fetch = mockFetch as unknown as typeof fetch;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('usePointPackages', () => {
  it('fetches /api/points/packages once and caches', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({
        packages: [{ id: 'pkg_100yuan', points: 10000, bonusPoints: 0, priceCny: 10000, enabled: true, sortOrder: 10 }],
        currency: 'CNY', pointsPerCny: 100,
      }), { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    const { result, rerender } = renderHook(() => usePointPackages());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.packages).toHaveLength(1);
    expect(result.current.pointsPerCny).toBe(100);
    expect(result.current.currency).toBe('CNY');
    rerender();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('refresh() forces a refetch', async () => {
    mockFetch.mockResolvedValue(
      new Response(JSON.stringify({ packages: [], currency: 'CNY', pointsPerCny: 100 }), { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    const { result } = renderHook(() => usePointPackages());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await result.current.refresh();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('returns error on 500', async () => {
    mockFetch.mockResolvedValueOnce(new Response('boom', { status: 500 }));
    const { result } = renderHook(() => usePointPackages());
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.packages).toEqual([]);
  });
});
