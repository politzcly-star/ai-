import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  createDashboardArtifactDelivery,
  findSuspiciousNormalizationIssues,
  type DashboardSpec,
} from '../src/dashboard-agent.js';

const here = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(here, '../../../evals/dashboard-agent/fixtures');

function readFixture(name: string): DashboardSpec {
  return JSON.parse(readFileSync(join(fixturesDir, name), 'utf8')) as DashboardSpec;
}

const fixtureNames = [
  'saas-growth.json',
  'finance-ops.json',
  'ecommerce-marketing.json',
  'support-quality.json',
  'chinese-executive-ops.json',
];

describe('dashboard-agent', () => {
  it.each(fixtureNames)('renders dashboard live artifact output for %s', (fixtureName) => {
    const spec = readFixture(fixtureName);
    const delivery = createDashboardArtifactDelivery(spec);

    expect(delivery.artifactInput.preview).toEqual({ type: 'html', entry: 'index.html' });
    expect(delivery.artifactInput.document.format).toBe('html_template_v1');
    expect(delivery.artifactInput.document.templatePath).toBe('template.html');
    expect(delivery.artifactInput.document.generatedPreviewPath).toBe('index.html');
    expect(delivery.artifactInput.document.dataPath).toBe('data.json');
    expect(delivery.artifactInput.document.dataJson).toMatchObject({
      id: spec.id,
      scenario: spec.scenario,
      renderVersion: 'dashboard-phase1',
    });
    expect(delivery.artifactInput.document.dataSchemaJson).toMatchObject({
      schema: 'taolong.dashboard.v1',
    });
    expect(delivery.artifactInput.document.sourceJson).toMatchObject({
      type: 'daemon_tool',
      toolName: 'dashboard-agent',
      refreshPermission: 'none',
    });

    expect(delivery.provenanceJson.sources).toHaveLength(spec.sources.length);
    expect(delivery.checks.kpiCount).toBeGreaterThanOrEqual(3);
    expect(delivery.checks.trendCount).toBeGreaterThanOrEqual(1);
    expect(delivery.checks.tableRows).toBeGreaterThanOrEqual(1);
    expect(delivery.checks.hasFilters).toBe(true);
    expect(delivery.checks.hasLoadingState).toBe(true);
    expect(delivery.checks.hasEmptyState).toBe(true);
    expect(delivery.checks.hasExportState).toBe(true);
    expect(delivery.checks.suspiciousNormalizationIssues).toEqual([]);

    expect(delivery.templateHtml).toContain('data-dashboard-root');
    expect(delivery.templateHtml).toContain('data-dashboard-kpi');
    expect(delivery.templateHtml).toContain('data-dashboard-chart');
    expect(delivery.templateHtml).toContain('data-dashboard-table');
    expect(delivery.templateHtml).toContain('data-dashboard-provenance');
    expect(delivery.templateHtml).toContain('data-dashboard-loading-state');
    expect(delivery.templateHtml).toContain('data-dashboard-empty-state');
    expect(delivery.templateHtml).toContain('data-dashboard-export-state');
    expect(delivery.templateHtml).not.toMatch(/<script\b|<iframe\b|\son[a-z][a-z0-9_-]*\s*=|javascript:/i);
    expect(delivery.templateHtml).not.toMatch(/pptx|slide-canvas|data-slide/i);
  });

  it('preserves raw source values instead of normalizing charts to 0/100', () => {
    const spec = readFixture('saas-growth.json');
    const delivery = createDashboardArtifactDelivery(spec);

    expect(delivery.templateHtml).toContain('data-value="18400000"');
    expect(delivery.templateHtml).toContain('$18.4M');
    expect(delivery.templateHtml).toContain('$1.64M');
    expect(JSON.stringify(delivery.dataJson)).toContain('1642000');
  });

  it('rejects suspicious 0-100 normalization for non-score chart values', () => {
    const spec = readFixture('saas-growth.json');
    spec.trends[0] = {
      id: 'bad-normalized-revenue',
      title: 'Normalized revenue',
      unit: 'USD',
      kind: 'line',
      points: [
        { label: 'W1', value: 0 },
        { label: 'W2', value: 45 },
        { label: 'W3', value: 78 },
        { label: 'W4', value: 100 },
      ],
    };

    expect(findSuspiciousNormalizationIssues(spec)).toEqual([
      'trend bad-normalized-revenue uses 0-100-like values without a score or percent unit',
    ]);
    expect(() => createDashboardArtifactDelivery(spec)).toThrow(/data scale check failed/);
  });

  it('allows true percentage series while still rendering component markers', () => {
    const spec = readFixture('support-quality.json');
    spec.trends[0] = {
      id: 'sla-rate',
      title: 'SLA rate',
      unit: '%',
      kind: 'line',
      points: [
        { label: 'Mon', value: 88 },
        { label: 'Tue', value: 91 },
        { label: 'Wed', value: 100 },
      ],
    };

    const delivery = createDashboardArtifactDelivery(spec);
    expect(delivery.checks.suspiciousNormalizationIssues).toEqual([]);
    expect(delivery.templateHtml).toContain('data-dashboard-chart');
  });

  it('renders Chinese labels without dropping long business terms', () => {
    const spec = readFixture('chinese-executive-ops.json');
    const delivery = createDashboardArtifactDelivery(spec);

    expect(delivery.artifactInput.document.dataJson.locale).toBe('zh-CN');
    expect(delivery.templateHtml).toContain('经营驾驶舱');
    expect(delivery.templateHtml).toContain('线索到成交转化率');
    expect(delivery.templateHtml).toContain('西南及其他区域');
  });
});
