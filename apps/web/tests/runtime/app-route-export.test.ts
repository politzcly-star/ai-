import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';
import * as homePage from '../../app/page';

describe('SPA shell export route', () => {
  it('stays compatible with static export builds', () => {
    expect(nextConfig.output).toBe('export');
    // The marketing homepage (app/page.tsx) exports a default component and
    // handles the / route. SPA navigation for /projects and deeper routes is
    // served by the daemon's SPA fallback middleware (server.ts:2271-2279),
    // which returns index.html for any non-API GET request.
    expect(typeof homePage.default).toBe('function');
  });
});
