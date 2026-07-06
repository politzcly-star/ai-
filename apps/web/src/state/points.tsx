'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { getPointsBalance, getPointsTransactions } from '../api/auth';
import type { PointTransaction } from '@taolong/contracts';

/**
 * Global "credit balance" view-model.
 *
 * Lives at app root so the header, settings, and the insufficient-balance gate
 * all see the same number without each one re-fetching from /api/points/balance.
 *
 * The backend is authoritative: the daemon deducts costPerCall on every AI
 * invocation, so we refresh after each successful generation round-trip.
 * Optimistic local updates are avoided on purpose — racing the daemon leads
 * to "I had 100 credits, why did the second tab say I had 60?" reports.
 *
 * Transactions are a separate, manually-refreshed view: the header chip never
 * needs them, the settings dialog needs them only when the user opens it,
 * and PersonalCenter has its own fetcher. Centralising them here means
 * Settings never has to think about pagination while it builds its list.
 */

interface PointsContextValue {
  balance: number;
  loading: boolean;
  refresh: () => Promise<void>;
  transactions: PointTransaction[];
  transactionsLoading: boolean;
  loadTransactions: () => Promise<void>;
}

const PointsContext = createContext<PointsContextValue | null>(null);

const BALANCE_POLL_INTERVAL_MS = 30_000;
const TRANSACTIONS_LIMIT = 20;

export function PointsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [balance, setBalance] = useState<number>(user?.pointsBalance ?? 0);
  const [loading, setLoading] = useState<boolean>(false);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState<boolean>(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { balance: next } = await getPointsBalance();
      setBalance(next);
    } catch {
      // Surface silently — the header chip will keep the last-known number.
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadTransactions = useCallback(async () => {
    if (!user) {
      setTransactions([]);
      return;
    }
    setTransactionsLoading(true);
    try {
      const { transactions: rows } = await getPointsTransactions(TRANSACTIONS_LIMIT, 0);
      setTransactions(rows);
    } catch {
      // Surface silently — the settings section will show its empty state
      // until the next manual refresh succeeds.
    } finally {
      setTransactionsLoading(false);
    }
  }, [user]);

  // Initial fetch + soft polling while authenticated.
  useEffect(() => {
    if (!user) {
      setBalance(0);
      setTransactions([]);
      return;
    }
    setBalance(user.pointsBalance ?? 0);
    void refresh();
    const handle = window.setInterval(() => {
      void refresh();
    }, BALANCE_POLL_INTERVAL_MS);
    return () => window.clearInterval(handle);
  }, [user, refresh]);

  const value = useMemo<PointsContextValue>(
    () => ({ balance, loading, refresh, transactions, transactionsLoading, loadTransactions }),
    [balance, loading, refresh, transactions, transactionsLoading, loadTransactions],
  );

  return <PointsContext.Provider value={value}>{children}</PointsContext.Provider>;
}

export function usePoints(): PointsContextValue {
  const ctx = useContext(PointsContext);
  if (!ctx) {
    throw new Error('usePoints must be used within PointsProvider');
  }
  return ctx;
}
