import { describe, expect, it } from 'vitest';
import { renderDashboardFixture } from '../../../src/modules/dashboard/renderer.js';
import { validateDashboardHtml } from '../../../src/modules/dashboard/validator.js';

describe('Dashboard fixture renderer', () => {
  it('emits a self-contained simulated-data artifact with required visual and interactive contracts', () => {
    const html = renderDashboardFixture({
      projectId: 'dashboard-test',
      projectName: '测试仪表盘',
      brief: '验证趋势和渠道占比',
    });
    expect(validateDashboardHtml(html)).toEqual({ ok: true });
    expect(html).toContain('data-dashboard-kpi');
    expect(html).toContain('data-dashboard-trend');
    expect(html).toContain('data-dashboard-category');
    expect(html).toContain('data-dashboard-filter');
    expect(html).toContain("addEventListener('change'");
    expect(html).not.toMatch(/https?:|<\s*(?:link|iframe|img)\b/i);
  });

  it('rejects output that tries to add an external dependency', () => {
    expect(validateDashboardHtml('<!doctype html><html><head><title>模拟数据仪表盘</title><style></style></head><body><script>fetch("https://example.com")</script></body></html>'))
      .toEqual({ ok: false, reason: 'artifact contains an external dependency' });
  });

  it('rejects malformed title/body closures before persistence', () => {
    expect(validateDashboardHtml('<!doctype html><html><head><title>模拟数据仪表盘?/title><style></style></head><body></body></html>'))
      .toEqual({ ok: false, reason: 'artifact has an invalid title or head structure' });
  });
});
