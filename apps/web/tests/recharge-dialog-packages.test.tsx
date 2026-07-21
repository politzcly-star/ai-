// @vitest-environment jsdom

import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mockFetch = vi.fn();
afterEach(() => { mockFetch.mockReset(); });

vi.mock('../src/state/points', () => ({
  usePoints: () => ({ balance: 1000, refresh: vi.fn() }),
}));

import { RechargeDialog } from '../src/components/RechargeDialog';
import { __resetPointPackagesCache } from '../src/state/point-packages';

describe('RechargeDialog', () => {
  it('shows packages from API not hardcoded', async () => {
    __resetPointPackagesCache();
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      packages: [
        { id: 'pkg_200yuan', points: 20000, bonusPoints: 2000, priceCny: 20000, enabled: true, sortOrder: 20 },
      ],
      currency: 'CNY', pointsPerCny: 100,
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    (globalThis as unknown as { fetch: typeof fetch }).fetch = mockFetch as unknown as typeof fetch;
    render(<RechargeDialog open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByText(/20,000/)).toBeTruthy());
  });
});
