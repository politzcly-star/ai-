import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createDashboardArtifactDelivery,
  type DashboardSpec,
} from '../../apps/daemon/src/dashboard-agent.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(here, 'fixtures');
const outputRoot = path.join(here, '.artifacts', 'static-smoke');

const fixtureNames = [
  'saas-growth.json',
  'finance-ops.json',
  'ecommerce-marketing.json',
  'support-quality.json',
  'chinese-executive-ops.json',
];

interface SmokeResult {
  fixture: string;
  title: string;
  htmlBytes: number;
  kpiCount: number;
  trendCount: number;
  tableRows: number;
  outputDir: string;
}
const failures: string[] = [];
const results: SmokeResult[] = [];

function assertCase(condition: boolean, message: string): void {
  if (!condition) failures.push(message);
}

function countMatches(input: string, pattern: RegExp): number {
  return [...input.matchAll(pattern)].length;
}

function hasSuspiciousExecutableHtml(html: string): boolean {
  return /<script\b|<iframe\b|\son[a-z][a-z0-9_-]*\s*=|javascript:/i.test(html);
}

async function readFixture(name: string): Promise<DashboardSpec> {
  return JSON.parse(await readFile(path.join(fixturesDir, name), 'utf8')) as DashboardSpec;
}

async function writeArtifacts(fixtureName: string, spec: DashboardSpec): Promise<SmokeResult> {
  const delivery = createDashboardArtifactDelivery(spec);
  const slug = fixtureName.replace(/\.json$/i, '');
  const outputDir = path.join(outputRoot, slug);
  await mkdir(outputDir, { recursive: true });

  await Promise.all([
    writeFile(path.join(outputDir, 'index.html'), delivery.templateHtml, 'utf8'),
    writeFile(path.join(outputDir, 'template.html'), delivery.templateHtml, 'utf8'),
    writeFile(path.join(outputDir, 'data.json'), JSON.stringify(delivery.dataJson, null, 2), 'utf8'),
    writeFile(path.join(outputDir, 'artifact.json'), JSON.stringify(delivery.artifactInput, null, 2), 'utf8'),
    writeFile(path.join(outputDir, 'provenance.json'), JSON.stringify(delivery.provenanceJson, null, 2), 'utf8'),
  ]);

  const html = delivery.templateHtml;
  assertCase(html.includes('data-dashboard-root'), `${fixtureName}: missing root marker`);
  assertCase(countMatches(html, /data-dashboard-kpi=/g) >= 3, `${fixtureName}: missing KPI markers`);
  assertCase(countMatches(html, /data-dashboard-chart/g) >= 2, `${fixtureName}: missing chart markers`);
  assertCase(html.includes('data-dashboard-table'), `${fixtureName}: missing table marker`);
  assertCase(html.includes('data-dashboard-provenance'), `${fixtureName}: missing provenance marker`);
  assertCase(html.includes('data-dashboard-loading-state'), `${fixtureName}: missing loading state`);
  assertCase(html.includes('data-dashboard-empty-state'), `${fixtureName}: missing empty state`);
  assertCase(html.includes('data-dashboard-export-state'), `${fixtureName}: missing export state`);
  assertCase(!hasSuspiciousExecutableHtml(html), `${fixtureName}: unsafe executable HTML found`);
  assertCase(!/pptx|slide-canvas|data-slide/i.test(html), `${fixtureName}: PPT/deck marker leaked into dashboard`);
  assertCase(delivery.checks.suspiciousNormalizationIssues.length === 0, `${fixtureName}: suspicious normalization issue`);
  assertCase(delivery.checks.rawValueCount >= 20, `${fixtureName}: too few raw numeric values`);
  assertCase(delivery.artifactInput.document.dataJson != null, `${fixtureName}: missing document.dataJson`);

  return {
    fixture: fixtureName,
    title: spec.title,
    htmlBytes: Buffer.byteLength(html, 'utf8'),
    kpiCount: delivery.checks.kpiCount,
    trendCount: delivery.checks.trendCount,
    tableRows: delivery.checks.tableRows,
    outputDir,
  };
}

for (const fixtureName of fixtureNames) {
  try {
    const spec = await readFixture(fixtureName);
    results.push(await writeArtifacts(fixtureName, spec));
  } catch (error) {
    failures.push(`${fixtureName}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const summary = {
  passed: failures.length === 0,
  fixtureCount: fixtureNames.length,
  results,
  failures,
};

await mkdir(outputRoot, { recursive: true });
await writeFile(path.join(outputRoot, 'summary.json'), JSON.stringify(summary, null, 2), 'utf8');

if (failures.length > 0) {
  console.error(JSON.stringify(summary, null, 2));
  process.exitCode = 1;
} else {
  console.log(`dashboard static smoke passed ${fixtureNames.length}/${fixtureNames.length} fixtures`);
  console.log(`artifacts: ${outputRoot}`);
}
