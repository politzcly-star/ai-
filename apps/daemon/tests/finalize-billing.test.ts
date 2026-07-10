import { describe, expect, it } from 'vitest';

import { createFinalizeBillingPort } from '../src/ai/billing/finalize-billing.js';

describe('finalize billing compatibility export', () => {
  it('re-exports the finalize design billing port', () => {
    expect(typeof createFinalizeBillingPort).toBe('function');
  });
});
