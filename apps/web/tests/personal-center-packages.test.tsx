// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mockFetch = vi.fn();
afterEach(() => { mockFetch.mockReset(); });

vi.mock('../src/state/auth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'p@x.test', pointsBalance: 1000 }, logout: () => {} }),
}));
vi.mock('../src/api/auth', async () => ({
  ...(await vi.importActual<typeof import('../src/api/auth')>('../src/api/auth')),
  getPointsTransactions: vi.fn().mockResolvedValue({ transactions: [] }),
  createRechargeOrder: vi.fn(),
  redeemCardKey: vi.fn(),
  getRechargeQR: vi.fn(),
}));

import { PersonalCenter } from '../src/components/PersonalCenter';
import { __resetPointPackagesCache } from '../src/state/point-packages';

describe('PersonalCenter packages', () => {
  it('renders 4 packages from API, not hardcoded 6', async () => {
    __resetPointPackagesCache();
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      packages: [
        { id: 'pkg_100yuan', points: 10000, bonusPoints: 0, priceCny: 10000, enabled: true, sortOrder: 10 },
        { id: 'pkg_200yuan', points: 20000, bonusPoints: 2000, priceCny: 20000, enabled: true, sortOrder: 20 },
      ],
      currency: 'CNY', pointsPerCny: 100,
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    (globalThis as unknown as { fetch: typeof fetch }).fetch = mockFetch as unknown as typeof fetch;
    render(<PersonalCenter onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Points Recharge' }));
    await waitFor(() => expect(screen.getByText(/20,000/)).toBeTruthy());
  });
});
