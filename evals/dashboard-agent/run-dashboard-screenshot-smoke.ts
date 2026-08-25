import { spawn } from 'node:child_process';
import { access, mkdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import './run-dashboard-static-smoke.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const artifactRoot = path.join(here, '.artifacts', 'static-smoke');
const screenshotRoot = path.join(here, '.artifacts', 'screenshots');

const samples = [
  'saas-growth',
  'finance-ops',
  'ecommerce-marketing',
  'support-quality',
  'chinese-executive-ops',
];

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'mobile', width: 390, height: 844 },
];

interface DashboardViewport {
  name: string;
  width: number;
  height: number;
}

interface PlaywrightLike {
  chromium: {
    launch(): Promise<{
      newPage(options: { viewport: DashboardViewport }): Promise<{
        goto(url: string): Promise<unknown>;
        waitForSelector(selector: string): Promise<unknown>;
        evaluate<T>(callback: () => T): Promise<T>;
        screenshot(options: { path: string; fullPage: boolean }): Promise<unknown>;
        close(): Promise<unknown>;
      }>;
      close(): Promise<unknown>;
    }>;
  };
}

let playwright: PlaywrightLike | undefined;
try {
  const playwrightPackage = 'playwright';
  playwright = await import(playwrightPackage) as PlaywrightLike;
} catch {
  playwright = undefined;
}

const failures: string[] = [];

if (playwright) {
  const browser = await playwright.chromium.launch();
  try {
    for (const sample of samples) {
      for (const viewport of viewports) {
        const page = await browser.newPage({ viewport });
        const htmlPath = path.join(artifactRoot, `${sample}.json`.replace(/\.json$/, ''), 'index.html');
        await page.goto(pathToFileURL(htmlPath).href);
        await page.waitForSelector('[data-dashboard-root]');
        const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
        if (hasOverflow) failures.push(`${sample}/${viewport.name}: horizontal overflow`);
        const markerCounts = await page.evaluate(() => ({
          kpis: document.querySelectorAll('[data-dashboard-kpi]').length,
          charts: document.querySelectorAll('[data-dashboard-chart]').length,
          tables: document.querySelectorAll('[data-dashboard-table]').length,
          provenance: document.querySelectorAll('[data-dashboard-provenance]').length,
        }));
        checkMarkerCounts(sample, viewport.name, markerCounts);
        const shotDir = path.join(screenshotRoot, sample);
        await mkdir(shotDir, { recursive: true });
        await page.screenshot({
          path: path.join(shotDir, `${viewport.name}.png`),
          fullPage: true,
        });
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
} else {
  const browserPath = await findChromiumExecutable();
  if (!browserPath) {
    throw new Error('Playwright is unavailable and no local Chrome/Edge executable was found for dashboard screenshot smoke.');
  }
  for (const sample of samples) {
    const htmlPath = path.join(artifactRoot, sample, 'index.html');
    const html = await readFile(htmlPath, 'utf8');
    checkMarkerCounts(sample, 'static-html', {
      kpis: countMatches(html, /data-dashboard-kpi=/g),
      charts: countMatches(html, /data-dashboard-chart/g),
      tables: countMatches(html, /data-dashboard-table/g),
      provenance: countMatches(html, /data-dashboard-provenance/g),
    });
    for (const viewport of viewports) {
      const shotDir = path.join(screenshotRoot, sample);
      await mkdir(shotDir, { recursive: true });
      await captureWithChromiumCli(browserPath, htmlPath, path.join(shotDir, `${viewport.name}.png`), viewport);
    }
  }
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`dashboard screenshot smoke passed ${samples.length * viewports.length}/${samples.length * viewports.length} captures`);
  console.log(`screenshots: ${screenshotRoot}`);
  if (!playwright) console.log('mode: local Chrome/Edge headless fallback; overflow checks require Playwright');
}

function checkMarkerCounts(
  sample: string,
  viewportName: string,
  markerCounts: { kpis: number; charts: number; tables: number; provenance: number },
): void {
  if (markerCounts.kpis < 3) failures.push(`${sample}/${viewportName}: missing KPI cards`);
  if (markerCounts.charts < 2) failures.push(`${sample}/${viewportName}: missing charts`);
  if (markerCounts.tables < 1) failures.push(`${sample}/${viewportName}: missing table`);
  if (markerCounts.provenance < 1) failures.push(`${sample}/${viewportName}: missing provenance`);
}

function countMatches(input: string, pattern: RegExp): number {
  return [...input.matchAll(pattern)].length;
}

async function captureWithChromiumCli(
  browserPath: string,
  htmlPath: string,
  screenshotPath: string,
  viewport: DashboardViewport,
): Promise<void> {
  const userDataDir = path.join(os.tmpdir(), `taolong-dashboard-smoke-${process.pid}-${viewport.name}`);
  await mkdir(userDataDir, { recursive: true });
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${viewport.width},${viewport.height}`,
    `--screenshot=${screenshotPath}`,
    pathToFileURL(htmlPath).href,
  ];
  await new Promise<void>((resolve, reject) => {
    const child = spawn(browserPath, args, { stdio: 'ignore' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Chromium screenshot failed with exit code ${code}`));
    });
  });
}

async function findChromiumExecutable(): Promise<string | undefined> {
  const candidates = [
    process.env.CHROME_PATH,
    path.join(process.env.LOCALAPPDATA ?? '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(process.env.ProgramFiles ?? '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['ProgramFiles(x86)'] ?? '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.ProgramFiles ?? '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(process.env['ProgramFiles(x86)'] ?? '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Keep probing common local browser paths.
    }
  }
  return undefined;
}
