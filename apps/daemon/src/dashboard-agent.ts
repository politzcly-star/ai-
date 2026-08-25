import type { BoundedJsonObject, LiveArtifactCreateInput, LiveArtifactProvenance, LiveArtifactProvenanceSourceType } from './live-artifacts/schema.js';
import { validateBoundedJsonObject } from './live-artifacts/schema.js';

export type DashboardLocale = 'en-US' | 'zh-CN';

export type DashboardScenario =
  | 'saas-growth'
  | 'finance-ops'
  | 'ecommerce-marketing'
  | 'support-quality'
  | 'github-repository'
  | 'executive-ops';

export type DashboardQuality = 'actual' | 'estimated' | 'synthetic';
export type DashboardTone = 'good' | 'warning' | 'bad' | 'neutral';
export type DashboardMetricDirection = 'up' | 'down' | 'flat';
export type DashboardTableColumnType = 'text' | 'number' | 'currency' | 'percent' | 'status';
export type DashboardSourceType = 'fixture' | 'public-api' | 'user-input' | 'derived';

export interface DashboardPeriod {
  label: string;
  from?: string;
  to?: string;
}

export interface DashboardSource {
  label: string;
  type: DashboardSourceType;
  note?: string;
}

export interface DashboardFilter {
  id: string;
  label: string;
  value: string;
  options: string[];
  disabled?: boolean;
}

export interface DashboardKpi {
  id: string;
  label: string;
  value: number;
  display: string;
  unit?: string;
  tone?: DashboardTone;
  delta?: {
    value: number;
    display: string;
    direction: DashboardMetricDirection;
    period: string;
  };
  quality?: DashboardQuality;
}

export interface DashboardTrend {
  id: string;
  title: string;
  unit?: string;
  kind?: 'line' | 'bar';
  points: Array<{
    label: string;
    value: number;
    display?: string;
  }>;
}

export interface DashboardDistribution {
  id: string;
  title: string;
  unit?: string;
  segments: Array<{
    label: string;
    value: number;
    display?: string;
    tone?: DashboardTone;
  }>;
}

export interface DashboardTableColumn {
  key: string;
  label: string;
  type: DashboardTableColumnType;
}

export interface DashboardTable {
  title: string;
  columns: DashboardTableColumn[];
  rows: Array<Record<string, string | number>>;
  emptyState?: {
    title: string;
    action?: string;
  };
}

export interface DashboardInsight {
  title: string;
  body: string;
  severity?: DashboardTone;
}

export interface DashboardSpec {
  id: string;
  title: string;
  subtitle?: string;
  scenario: DashboardScenario;
  locale: DashboardLocale;
  period: DashboardPeriod;
  sources: DashboardSource[];
  filters: DashboardFilter[];
  kpis: DashboardKpi[];
  trends: DashboardTrend[];
  distribution: DashboardDistribution;
  table: DashboardTable;
  insights: DashboardInsight[];
}

export interface DashboardChecks {
  kpiCount: number;
  trendCount: number;
  tableRows: number;
  sourceCount: number;
  hasFilters: boolean;
  hasLoadingState: boolean;
  hasEmptyState: boolean;
  hasExportState: boolean;
  rawValueCount: number;
  suspiciousNormalizationIssues: string[];
}

export interface DashboardArtifactDelivery {
  artifactInput: LiveArtifactCreateInput;
  templateHtml: string;
  dataJson: BoundedJsonObject;
  provenanceJson: LiveArtifactProvenance;
  checks: DashboardChecks;
}

const DASHBOARD_RENDER_VERSION = 'dashboard-phase1';
const WIDTH = 640;
const HEIGHT = 180;
const CHART_PAD_X = 42;
const CHART_PAD_Y = 26;

export function createDashboardArtifactDelivery(spec: DashboardSpec): DashboardArtifactDelivery {
  validateDashboardSpec(spec);
  const suspiciousNormalizationIssues = findSuspiciousNormalizationIssues(spec);
  if (suspiciousNormalizationIssues.length > 0) {
    throw new Error(`dashboard data scale check failed: ${suspiciousNormalizationIssues.join('; ')}`);
  }

  const dataJson = dashboardDataJson(spec);
  const templateHtml = renderDashboardHtml(spec);
  const provenanceJson = dashboardProvenance(spec);
  const artifactInput: LiveArtifactCreateInput = {
    title: spec.title,
    slug: slugify(spec.id || spec.title),
    status: 'active',
    pinned: true,
    preview: {
      type: 'html',
      entry: 'index.html',
    },
    document: {
      format: 'html_template_v1',
      templatePath: 'template.html',
      generatedPreviewPath: 'index.html',
      dataPath: 'data.json',
      dataJson,
      dataSchemaJson: dashboardDataSchemaJson(),
      sourceJson: {
        type: 'daemon_tool',
        toolName: 'dashboard-agent',
        input: toBoundedJsonObject({
          dashboardId: spec.id,
          scenario: spec.scenario,
          period: spec.period.label,
        }),
        refreshPermission: 'none',
      },
    },
  };

  return {
    artifactInput,
    templateHtml,
    dataJson,
    provenanceJson,
    checks: {
      kpiCount: spec.kpis.length,
      trendCount: spec.trends.length,
      tableRows: spec.table.rows.length,
      sourceCount: spec.sources.length,
      hasFilters: spec.filters.length > 0,
      hasLoadingState: true,
      hasEmptyState: true,
      hasExportState: true,
      rawValueCount: collectNumericValues(spec).length,
      suspiciousNormalizationIssues,
    },
  };
}

export function findSuspiciousNormalizationIssues(spec: DashboardSpec): string[] {
  const issues: string[] = [];
  for (const trend of spec.trends) {
    if (isScoreLikeUnit(trend.unit)) continue;
    if (looksLikeNormalizedScale(trend.points.map((point) => point.value))) {
      issues.push(`trend ${trend.id} uses 0-100-like values without a score or percent unit`);
    }
  }

  if (!isScoreLikeUnit(spec.distribution.unit)) {
    if (looksLikeNormalizedScale(spec.distribution.segments.map((segment) => segment.value))) {
      issues.push(`distribution ${spec.distribution.id} uses 0-100-like values without a score or percent unit`);
    }
  }
  return issues;
}

function validateDashboardSpec(spec: DashboardSpec): void {
  if (!spec.id.trim()) throw new Error('dashboard id is required');
  if (!spec.title.trim()) throw new Error('dashboard title is required');
  if (spec.kpis.length < 3) throw new Error('dashboard requires at least 3 KPI cards');
  if (spec.trends.length < 1) throw new Error('dashboard requires at least one trend chart');
  if (spec.distribution.segments.length < 2) throw new Error('dashboard distribution requires at least 2 segments');
  if (spec.table.columns.length < 2) throw new Error('dashboard table requires at least 2 columns');
  if (spec.table.rows.length < 1 && !spec.table.emptyState) throw new Error('dashboard table needs rows or an empty state');
  if (spec.sources.length < 1) throw new Error('dashboard provenance requires at least one source');
  for (const filter of spec.filters) {
    if (filter.options.length < 1) throw new Error(`filter ${filter.id} needs at least one option`);
  }
}

function dashboardDataJson(spec: DashboardSpec): BoundedJsonObject {
  return toBoundedJsonObject({
    renderVersion: DASHBOARD_RENDER_VERSION,
    id: spec.id,
    title: spec.title,
    scenario: spec.scenario,
    locale: spec.locale,
    period: spec.period,
    filters: spec.filters,
    kpis: spec.kpis,
    trends: spec.trends,
    distribution: spec.distribution,
    table: spec.table,
    insights: spec.insights.map((insight) => ({
      title: insight.title,
      text: insight.body,
      severity: insight.severity ?? 'neutral',
    })),
    sources: spec.sources,
  });
}

function dashboardDataSchemaJson(): BoundedJsonObject {
  return toBoundedJsonObject({
    schema: 'taolong.dashboard.v1',
    required: ['id', 'title', 'scenario', 'period', 'kpis', 'trends', 'distribution', 'table', 'sources'],
  });
}

function dashboardProvenance(spec: DashboardSpec): LiveArtifactProvenance {
  return {
    generatedAt: new Date(0).toISOString(),
    generatedBy: 'agent',
    notes: `Dashboard route Phase 1 fixture render for ${spec.scenario}. Values preserve source units; normalized display-only scales are rejected by the renderer.`,
    sources: spec.sources.map((source) => ({
      label: source.label,
      type: provenanceSourceType(source.type),
    })),
  };
}

function provenanceSourceType(sourceType: DashboardSourceType): LiveArtifactProvenanceSourceType {
  if (sourceType === 'public-api') return 'connector';
  if (sourceType === 'user-input') return 'user_input';
  return 'derived';
}

function toBoundedJsonObject(value: Record<string, unknown>): BoundedJsonObject {
  const result = validateBoundedJsonObject(value);
  if (result.ok === true) return result.value;
  throw new Error(`dashboard bounded JSON validation failed: ${result.issues.map((issue) => issue.message).join('; ')}`);
}

function renderDashboardHtml(spec: DashboardSpec): string {
  const pageTitle = escapeHtml(spec.title);
  const subtitle = spec.subtitle ? escapeHtml(spec.subtitle) : scenarioLabel(spec.scenario);
  const dir = spec.locale === 'zh-CN' ? 'ltr' : 'ltr';
  const firstTrend = spec.trends[0];
  const secondaryTrend = spec.trends[1];
  const html = `<!doctype html>
<html lang="${spec.locale}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${pageTitle}</title>
<style>
${dashboardCss(themeForScenario(spec.scenario))}
</style>
</head>
<body>
<main class="dashboard-shell" data-dashboard-root data-dashboard-scenario="${escapeAttr(spec.scenario)}" data-render-version="${DASHBOARD_RENDER_VERSION}">
  <aside class="dashboard-rail" aria-label="Dashboard navigation">
    <div class="rail-mark">TL</div>
    <div>
      <p class="rail-kicker">${escapeHtml(scenarioLabel(spec.scenario))}</p>
      <h1>${pageTitle}</h1>
    </div>
    <nav class="rail-nav" aria-label="Sections">
      <span class="active">Overview</span>
      <span>Segments</span>
      <span>Quality</span>
      <span>Exports</span>
    </nav>
    <div class="rail-foot">
      <span>${escapeHtml(spec.period.label)}</span>
      <strong>${escapeHtml(spec.sources[0]?.label ?? 'Fixture')}</strong>
    </div>
  </aside>
  <section class="dashboard-main">
    <header class="dashboard-topbar">
      <div>
        <p class="eyebrow">Operational dashboard</p>
        <h2>${pageTitle}</h2>
        <p class="subtitle">${subtitle}</p>
      </div>
      <div class="topbar-actions" data-dashboard-export-state>
        <button type="button" aria-label="Refresh data">Refresh</button>
        <button type="button" class="primary" aria-label="Export dashboard">Export</button>
      </div>
    </header>
    <section class="filter-row" aria-label="Filters">
      ${spec.filters.map(renderFilter).join('')}
    </section>
    <section class="kpi-grid" aria-label="Key metrics">
      ${spec.kpis.map(renderKpi).join('')}
    </section>
    <section class="content-grid">
      <article class="panel panel-large" data-dashboard-chart>
        <div class="panel-head">
          <div>
            <p class="panel-kicker">Trend</p>
            <h3>${escapeHtml(firstTrend?.title ?? 'Trend')}</h3>
          </div>
          <span class="unit-pill">${escapeHtml(firstTrend?.unit ?? 'units')}</span>
        </div>
        ${firstTrend ? renderTrendChart(firstTrend) : ''}
      </article>
      <article class="panel" data-dashboard-chart>
        <div class="panel-head">
          <div>
            <p class="panel-kicker">Distribution</p>
            <h3>${escapeHtml(spec.distribution.title)}</h3>
          </div>
          <span class="unit-pill">${escapeHtml(spec.distribution.unit ?? 'value')}</span>
        </div>
        ${renderDistribution(spec.distribution)}
      </article>
      ${secondaryTrend ? `<article class="panel" data-dashboard-chart>
        <div class="panel-head">
          <div>
            <p class="panel-kicker">Secondary signal</p>
            <h3>${escapeHtml(secondaryTrend.title)}</h3>
          </div>
          <span class="unit-pill">${escapeHtml(secondaryTrend.unit ?? 'units')}</span>
        </div>
        ${renderBarChart(secondaryTrend)}
      </article>` : ''}
      <article class="panel panel-table" data-dashboard-table>
        <div class="panel-head">
          <div>
            <p class="panel-kicker">Detail table</p>
            <h3>${escapeHtml(spec.table.title)}</h3>
          </div>
          <span class="unit-pill">${spec.table.rows.length} rows</span>
        </div>
        ${renderTable(spec.table)}
      </article>
      <article class="panel panel-insights">
        <div class="panel-head">
          <div>
            <p class="panel-kicker">Evidence notes</p>
            <h3>What changed</h3>
          </div>
        </div>
        ${renderInsights(spec.insights)}
      </article>
    </section>
    <section class="state-strip" aria-label="UI states">
      <div class="state-card" data-dashboard-loading-state>
        <span class="state-title">Loading</span>
        <span class="skeleton"></span><span class="skeleton short"></span>
      </div>
      <div class="state-card" data-dashboard-empty-state>
        <span class="state-title">${escapeHtml(spec.table.emptyState?.title ?? 'No rows for this filter')}</span>
        <span>${escapeHtml(spec.table.emptyState?.action ?? 'Try a broader segment')}</span>
      </div>
      <div class="state-card" data-dashboard-provenance>
        <span class="state-title">Sources</span>
        <span>${spec.sources.map((source) => escapeHtml(source.label)).join(' / ')}</span>
      </div>
    </section>
  </section>
</main>
</body>
</html>`;
  return html;
}

function dashboardCss(theme: DashboardTheme): string {
  return `
:root {
  --canvas: ${theme.canvas};
  --panel: ${theme.panel};
  --panel-2: ${theme.panelAlt};
  --ink: ${theme.ink};
  --muted: ${theme.muted};
  --line: ${theme.line};
  --accent: ${theme.accent};
  --accent-2: ${theme.accentAlt};
  --good: #15803d;
  --warning: #a16207;
  --bad: #b91c1c;
  --radius: 8px;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  background: var(--canvas);
  color: var(--ink);
  font-family: Aptos, "Segoe UI", "IBM Plex Sans", "Noto Sans SC", sans-serif;
  letter-spacing: 0;
}
button { font: inherit; }
.dashboard-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  gap: 0;
}
.dashboard-rail {
  background: #101010;
  color: #f7f7f5;
  padding: 28px 22px;
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  gap: 22px;
}
.rail-mark {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255,255,255,.18);
  border-radius: 8px;
  background: var(--accent);
  color: #fff;
  font-weight: 800;
}
.rail-kicker, .eyebrow, .panel-kicker {
  margin: 0 0 7px;
  color: var(--muted);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .08em;
  font-weight: 700;
}
.rail-kicker { color: rgba(255,255,255,.55); }
.dashboard-rail h1 {
  margin: 0;
  font-size: 20px;
  line-height: 1.18;
  font-weight: 760;
}
.rail-nav {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rail-nav span {
  padding: 9px 10px;
  border-radius: 7px;
  color: rgba(255,255,255,.68);
}
.rail-nav .active {
  background: rgba(255,255,255,.11);
  color: #fff;
}
.rail-foot {
  display: grid;
  gap: 5px;
  color: rgba(255,255,255,.62);
  font-size: 12px;
}
.rail-foot strong { color: #fff; font-size: 13px; }
.dashboard-main {
  padding: 24px;
  display: grid;
  gap: 16px;
}
.dashboard-topbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  min-width: 0;
}
.dashboard-topbar h2 {
  margin: 0;
  font-size: 28px;
  line-height: 1.12;
  font-weight: 760;
}
.subtitle {
  margin: 8px 0 0;
  color: var(--muted);
  max-width: 760px;
  font-size: 14px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.topbar-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
  min-width: 0;
}
.topbar-actions button {
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 9px 12px;
  background: var(--panel);
  color: var(--ink);
}
.topbar-actions .primary {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.filter-chip {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--panel);
  padding: 7px 10px;
  font-size: 12px;
  color: var(--muted);
}
.filter-chip strong { color: var(--ink); font-weight: 720; }
.filter-chip[data-disabled="true"] { opacity: .55; }
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.kpi-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 15px;
  min-height: 132px;
  display: grid;
  align-content: space-between;
  gap: 12px;
  box-shadow: 0 1px 2px rgba(12,12,12,.04);
}
.kpi-label {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.3;
}
.kpi-value {
  font-size: 28px;
  line-height: 1;
  font-weight: 780;
  font-variant-numeric: tabular-nums;
}
.kpi-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: var(--muted);
  font-size: 12px;
}
.delta[data-direction="up"] { color: var(--good); }
.delta[data-direction="down"] { color: var(--bad); }
.delta[data-direction="flat"] { color: var(--muted); }
.quality {
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--panel-2);
}
.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(280px, .75fr);
  gap: 12px;
}
.panel {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 16px;
  min-width: 0;
  box-shadow: 0 1px 2px rgba(12,12,12,.04);
}
.panel-large { min-height: 315px; }
.panel-table { grid-column: 1 / span 1; }
.panel-insights { grid-column: 2 / span 1; }
.panel-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 12px;
}
.panel h3 {
  margin: 0;
  font-size: 16px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.unit-pill {
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 4px 8px;
  color: var(--muted);
  font-size: 11px;
  white-space: nowrap;
}
.chart-svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}
.axis-label, .point-label {
  fill: var(--muted);
  font-size: 11px;
}
.chart-line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 3;
}
.chart-area {
  fill: ${theme.area};
}
.chart-dot { fill: var(--accent); }
.bar { fill: var(--accent-2); }
.bar-label {
  fill: var(--ink);
  font-size: 11px;
  font-weight: 700;
}
.distribution-list {
  display: grid;
  gap: 12px;
}
.distribution-row {
  display: grid;
  gap: 6px;
}
.distribution-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.distribution-track {
  height: 9px;
  border-radius: 999px;
  background: var(--panel-2);
  overflow: hidden;
}
.distribution-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
th {
  color: var(--muted);
  text-align: left;
  text-transform: uppercase;
  font-size: 10px;
  letter-spacing: .08em;
  border-bottom: 1px solid var(--line);
  padding: 9px 8px;
}
td {
  border-bottom: 1px solid var(--line);
  padding: 10px 8px;
  vertical-align: top;
}
td[data-type="number"], td[data-type="currency"], td[data-type="percent"] {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.status-pill {
  display: inline-flex;
  border-radius: 999px;
  background: var(--panel-2);
  padding: 3px 7px;
  font-size: 11px;
}
.insight-list {
  display: grid;
  gap: 10px;
}
.insight {
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 10px;
  background: var(--panel-2);
}
.insight strong { display: block; margin-bottom: 4px; }
.insight p { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.42; }
.state-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.state-card {
  border: 1px dashed var(--line);
  border-radius: var(--radius);
  padding: 12px;
  background: rgba(255,255,255,.5);
  display: grid;
  gap: 7px;
  color: var(--muted);
  font-size: 12px;
}
.state-title { color: var(--ink); font-weight: 760; }
.skeleton {
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--panel-2), #fff, var(--panel-2));
}
.skeleton.short { width: 58%; }
@media (max-width: 980px) {
  .dashboard-shell { grid-template-columns: 1fr; }
  .dashboard-rail { grid-template-columns: auto 1fr; grid-template-rows: auto auto; }
  .rail-nav { grid-column: 1 / -1; flex-direction: row; flex-wrap: wrap; }
  .rail-foot { grid-column: 1 / -1; }
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .content-grid { grid-template-columns: 1fr; }
  .panel-table, .panel-insights { grid-column: auto; }
  .state-strip { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .dashboard-main { padding: 14px; }
  .dashboard-topbar { display: grid; }
  .dashboard-topbar h2 { font-size: 22px; }
  .topbar-actions {
    justify-content: flex-start;
    width: 100%;
  }
  .kpi-grid { grid-template-columns: 1fr; }
  .kpi-card { min-height: 112px; }
  .content-grid { gap: 10px; }
  .panel { padding: 12px; }
  table { font-size: 11px; }
  th, td { padding: 8px 6px; }
}
`;
}

function renderFilter(filter: DashboardFilter): string {
  return `<span class="filter-chip" data-dashboard-filter="${escapeAttr(filter.id)}" data-disabled="${filter.disabled ? 'true' : 'false'}"><span>${escapeHtml(filter.label)}</span><strong>${escapeHtml(filter.value)}</strong></span>`;
}

function renderKpi(kpi: DashboardKpi): string {
  return `<article class="kpi-card" data-dashboard-kpi="${escapeAttr(kpi.id)}" data-value="${escapeAttr(String(kpi.value))}">
  <div class="kpi-label">${escapeHtml(kpi.label)}</div>
  <div class="kpi-value">${escapeHtml(kpi.display)}</div>
  <div class="kpi-meta">
    <span class="delta" data-direction="${escapeAttr(kpi.delta?.direction ?? 'flat')}">${escapeHtml(kpi.delta?.display ?? 'No change')}</span>
    <span class="quality">${escapeHtml(kpi.quality ?? 'actual')}</span>
  </div>
</article>`;
}

function renderTrendChart(trend: DashboardTrend): string {
  const points = trend.points;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const plotWidth = WIDTH - CHART_PAD_X * 2;
  const plotHeight = HEIGHT - CHART_PAD_Y * 2;
  const coords = points.map((point, index) => {
    const x = CHART_PAD_X + (points.length === 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
    const y = CHART_PAD_Y + (1 - (point.value - min) / range) * plotHeight;
    return { x, y, point };
  });
  const path = coords.map((coord, index) => `${index === 0 ? 'M' : 'L'}${round(coord.x)},${round(coord.y)}`).join(' ');
  const area = `${path} L${round(coords[coords.length - 1]?.x ?? CHART_PAD_X)},${HEIGHT - CHART_PAD_Y} L${CHART_PAD_X},${HEIGHT - CHART_PAD_Y} Z`;
  return `<svg class="chart-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeAttr(trend.title)}">
  <path class="chart-area" d="${area}"></path>
  <path class="chart-line" d="${path}"></path>
  ${coords.map((coord) => `<circle class="chart-dot" cx="${round(coord.x)}" cy="${round(coord.y)}" r="4"></circle>`).join('')}
  ${coords.map((coord, index) => (index % Math.ceil(coords.length / 6) === 0 || index === coords.length - 1)
    ? `<text class="axis-label" x="${round(coord.x)}" y="${HEIGHT - 6}" text-anchor="middle">${escapeHtml(coord.point.label)}</text>`
    : '').join('')}
  <text class="point-label" x="${CHART_PAD_X}" y="16">${escapeHtml(points[0]?.display ?? String(points[0]?.value ?? ''))}</text>
  <text class="point-label" x="${WIDTH - CHART_PAD_X}" y="16" text-anchor="end">${escapeHtml(points[points.length - 1]?.display ?? String(points[points.length - 1]?.value ?? ''))}</text>
</svg>`;
}

function renderBarChart(trend: DashboardTrend): string {
  const values = trend.points.map((point) => point.value);
  const max = Math.max(...values, 1);
  const barGap = 10;
  const plotWidth = WIDTH - CHART_PAD_X * 2;
  const barWidth = Math.max(14, (plotWidth - barGap * Math.max(0, trend.points.length - 1)) / trend.points.length);
  const plotHeight = HEIGHT - CHART_PAD_Y * 2;
  return `<svg class="chart-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeAttr(trend.title)}">
  ${trend.points.map((point, index) => {
    const h = Math.max(4, (point.value / max) * plotHeight);
    const x = CHART_PAD_X + index * (barWidth + barGap);
    const y = HEIGHT - CHART_PAD_Y - h;
    return `<rect class="bar" x="${round(x)}" y="${round(y)}" width="${round(barWidth)}" height="${round(h)}" rx="4"></rect>
    <text class="axis-label" x="${round(x + barWidth / 2)}" y="${HEIGHT - 6}" text-anchor="middle">${escapeHtml(point.label)}</text>`;
  }).join('')}
</svg>`;
}

function renderDistribution(distribution: DashboardDistribution): string {
  const max = Math.max(...distribution.segments.map((segment) => segment.value), 1);
  return `<div class="distribution-list">
  ${distribution.segments.map((segment) => {
    const width = Math.max(4, Math.min(100, (segment.value / max) * 100));
    return `<div class="distribution-row" data-value="${escapeAttr(String(segment.value))}">
      <div class="distribution-meta"><span>${escapeHtml(segment.label)}</span><strong>${escapeHtml(segment.display ?? formatNumber(segment.value))}</strong></div>
      <div class="distribution-track"><div class="distribution-fill" style="width:${round(width)}%"></div></div>
    </div>`;
  }).join('')}
</div>`;
}

function renderTable(table: DashboardTable): string {
  if (table.rows.length === 0) {
    return `<div class="empty-table"><strong>${escapeHtml(table.emptyState?.title ?? 'No data')}</strong><span>${escapeHtml(table.emptyState?.action ?? 'Adjust filters')}</span></div>`;
  }

  return `<table>
  <thead><tr>${table.columns.map((column) => `<th>${escapeHtml(column.label)}</th>`).join('')}</tr></thead>
  <tbody>
    ${table.rows.map((row) => `<tr>${table.columns.map((column) => renderTableCell(column, row[column.key])).join('')}</tr>`).join('')}
  </tbody>
</table>`;
}

function renderTableCell(column: DashboardTableColumn, value: string | number | undefined): string {
  const raw = value ?? '';
  const display = typeof raw === 'number' ? formatNumber(raw) : raw;
  const content = column.type === 'status'
    ? `<span class="status-pill">${escapeHtml(String(display))}</span>`
    : escapeHtml(String(display));
  return `<td data-type="${escapeAttr(column.type)}">${content}</td>`;
}

function renderInsights(insights: DashboardInsight[]): string {
  return `<div class="insight-list">${insights.map((insight) => `<div class="insight" data-severity="${escapeAttr(insight.severity ?? 'neutral')}"><strong>${escapeHtml(insight.title)}</strong><p>${escapeHtml(insight.body)}</p></div>`).join('')}</div>`;
}

function collectNumericValues(spec: DashboardSpec): number[] {
  return [
    ...spec.kpis.map((kpi) => kpi.value),
    ...spec.trends.flatMap((trend) => trend.points.map((point) => point.value)),
    ...spec.distribution.segments.map((segment) => segment.value),
    ...spec.table.rows.flatMap((row) => Object.values(row).filter((value): value is number => typeof value === 'number')),
  ];
}

function looksLikeNormalizedScale(values: number[]): boolean {
  if (values.length < 3) return false;
  const finite = values.filter(Number.isFinite);
  if (finite.length !== values.length) return false;
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const allWithinPercentScale = finite.every((value) => value >= 0 && value <= 100);
  const hasScaleEdge = min === 0 || max === 100;
  const hasOnlyRoundDisplayHeights = finite.every((value) => Number.isInteger(value));
  return allWithinPercentScale && hasScaleEdge && hasOnlyRoundDisplayHeights;
}

function isScoreLikeUnit(unit: string | undefined): boolean {
  if (!unit) return false;
  const normalized = unit.trim().toLowerCase();
  return normalized === '%' || normalized.includes('percent') || normalized.includes('score') || normalized.includes('rate');
}

interface DashboardTheme {
  canvas: string;
  panel: string;
  panelAlt: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentAlt: string;
  area: string;
}

function themeForScenario(scenario: DashboardScenario): DashboardTheme {
  if (scenario === 'finance-ops') {
    return {
      canvas: '#eef2ef',
      panel: '#ffffff',
      panelAlt: '#f4f7f4',
      ink: '#172019',
      muted: '#647067',
      line: '#d8ded8',
      accent: '#0f766e',
      accentAlt: '#ca8a04',
      area: 'rgba(15,118,110,.12)',
    };
  }
  if (scenario === 'ecommerce-marketing') {
    return {
      canvas: '#f4f2ee',
      panel: '#ffffff',
      panelAlt: '#faf7ef',
      ink: '#261d16',
      muted: '#75695e',
      line: '#e4ddd2',
      accent: '#b45309',
      accentAlt: '#0e7490',
      area: 'rgba(180,83,9,.12)',
    };
  }
  if (scenario === 'support-quality') {
    return {
      canvas: '#eef3f6',
      panel: '#ffffff',
      panelAlt: '#f4f8fa',
      ink: '#16212a',
      muted: '#60717d',
      line: '#d9e2e7',
      accent: '#2563eb',
      accentAlt: '#7c3aed',
      area: 'rgba(37,99,235,.12)',
    };
  }
  if (scenario === 'executive-ops') {
    return {
      canvas: '#f2f1ec',
      panel: '#fffefa',
      panelAlt: '#f7f5ec',
      ink: '#20201b',
      muted: '#6f6b5f',
      line: '#dfdbcd',
      accent: '#365314',
      accentAlt: '#9a3412',
      area: 'rgba(54,83,20,.12)',
    };
  }
  return {
    canvas: '#eff2f5',
    panel: '#ffffff',
    panelAlt: '#f5f7f9',
    ink: '#14181f',
    muted: '#657080',
    line: '#dbe1e8',
    accent: '#0f5d8f',
    accentAlt: '#0f766e',
    area: 'rgba(15,93,143,.12)',
  };
}

function scenarioLabel(scenario: DashboardScenario): string {
  switch (scenario) {
    case 'finance-ops':
      return 'Finance operations';
    case 'ecommerce-marketing':
      return 'Commerce growth';
    case 'support-quality':
      return 'Support quality';
    case 'github-repository':
      return 'Repository health';
    case 'executive-ops':
      return 'Executive operations';
    default:
      return 'SaaS growth';
  }
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'dashboard';
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value);
}

function round(value: number): string {
  return String(Math.round(value * 10) / 10);
}
