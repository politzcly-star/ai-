import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

import { assertReviewerPackageIsAnonymous, readPngProof, sha256File, writeAnonymousComparisonPack, type ReviewPairInput } from './q1/visual-evidence.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(here, '.artifacts', 'q1', 'Q1-FIXTURE-v1', 'baseline');
const browserCandidates = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

export const Q1_CAPTURE_PROTOCOL = {
  viewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  loopbackHost: '127.0.0.1',
  // Do not inherit a machine proxy. The resolver rule then denies every
  // hostname except the temporary loopback server used by this script.
  browserArguments: [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-color-profile=srgb', '--force-device-scale-factor=1', '--window-size=1920,1080', '--run-all-compositor-stages-before-draw', '--virtual-time-budget=1000',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-sync',
    '--proxy-server=direct://', '--proxy-bypass-list=*', '--host-resolver-rules=MAP * 0.0.0.0, EXCLUDE 127.0.0.1',
  ],
} as const;

type RenderKind = 'first' | 'second';
interface CaptureRecord { pageId: string; kind: RenderKind; sourceFile: string; sourceSha256: string; pngFile: string; png: ReturnType<typeof readPngProof>; }

function browserPath(): string {
  const found = browserCandidates.find(existsSync);
  if (!found) throw new Error(`No approved local browser executable found. Checked: ${browserCandidates.join('; ')}`);
  return found;
}

function mime(file: string): string {
  if (file.endsWith('.svg')) return 'image/svg+xml';
  if (file.endsWith('.html')) return 'text/html; charset=utf-8';
  if (file.endsWith('.css')) return 'text/css; charset=utf-8';
  return 'application/octet-stream';
}

async function localServer(root: string): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const rootReal = realpathSync(root);
  const server = createServer((request, response) => {
    const rawPath = request.url?.split('?')[0] ?? '/';
    const target = path.resolve(rootReal, `.${decodeURIComponent(rawPath)}`);
    if (!target.startsWith(`${rootReal}${path.sep}`) || !existsSync(target) || !statSync(target).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': mime(target), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    response.end(readFileSync(target));
  });
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', () => resolve()); });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('local HTTP server did not bind a TCP port');
  return { baseUrl: `http://127.0.0.1:${address.port}`, close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())) };
}

function run(browser: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(browser, args, { stdio: 'pipe', windowsHide: true });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += String(chunk); });
    child.once('error', reject);
    child.once('close', (code) => code === 0 ? resolve() : reject(new Error(`browser screenshot exited ${code}: ${stderr.trim()}`)));
  });
}

async function browserVersion(browser: string): Promise<string> {
  return await new Promise((resolve, reject) => {
    const child = spawn(browser, ['--version'], { stdio: 'pipe', windowsHide: true });
    let stdout = ''; let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += String(chunk); }); child.stderr.on('data', (chunk) => { stderr += String(chunk); });
    child.once('error', reject); child.once('close', (code) => code === 0 ? resolve(stdout.trim()) : reject(new Error(`browser --version exited ${code}: ${stderr.trim()}`)));
  });
}

async function screenshot(browser: string, url: string, pngFile: string, profile: string): Promise<ReturnType<typeof readPngProof>> {
  await run(browser, [
    ...Q1_CAPTURE_PROTOCOL.browserArguments,
    `--user-data-dir=${profile}`, `--screenshot=${pngFile}`, url,
  ]);
  return readPngProof(pngFile);
}

function pageIds(): string[] { return ['F01', 'F02', 'F03', 'F04', 'F05'].flatMap((fixture) => Array.from({ length: 10 }, (_, index) => `${fixture}-${String(index + 1).padStart(2, '0')}`)); }

function isNormalizedSvg(file: string): boolean {
  const svg = readFileSync(file, 'utf8');
  return /<svg\b[^>]*\bviewBox=["']0\s+0\s+1280\s+720["']/i.test(svg)
    && /<svg\b[^>]*\bwidth=["']1280["']/i.test(svg)
    && /<svg\b[^>]*\bheight=["']720["']/i.test(svg);
}

function updateV0(records: readonly CaptureRecord[]): void {
  const byFixture = new Map<string, CaptureRecord[]>();
  for (const record of records.filter((record) => record.kind === 'first')) {
    const fixture = record.pageId.slice(0, 3); const bucket = byFixture.get(fixture) ?? []; bucket.push(record); byFixture.set(fixture, bucket);
  }
  for (const fixture of ['F01', 'F02', 'F03', 'F04', 'F05']) {
    const structuralPath = path.join(outputDir, 'decks', fixture, 'structural.json');
    const structural = JSON.parse(readFileSync(structuralPath, 'utf8')) as { v0: { pass: boolean; checks: Record<string, boolean> } };
    const evidence = byFixture.get(fixture) ?? [];
    structural.v0.checks.normalizedPngPages1920x1080 = evidence.length === 10 && evidence.every((record) => record.png.width === 1920 && record.png.height === 1080);
    structural.v0.checks.normalizedSvgPages1280x720 = evidence.length === 10 && evidence.every((record) => isNormalizedSvg(path.join(outputDir, record.sourceFile)));
    structural.v0.pass = Object.values(structural.v0.checks).every(Boolean);
    writeFileSync(structuralPath, JSON.stringify(structural, null, 2));
  }
  const reportPath = path.join(outputDir, 'baseline-report.json');
  const report = JSON.parse(readFileSync(reportPath, 'utf8')) as { V0: { pass: boolean; decks: Array<{ fixtureId: string; pass: boolean; checks: Record<string, boolean> }> }; attribution: string; generatedAt: string };
  report.V0.decks = report.V0.decks.map((deck) => {
    const structural = JSON.parse(readFileSync(path.join(outputDir, 'decks', deck.fixtureId, 'structural.json'), 'utf8')) as { v0: typeof deck };
    return { ...deck, ...structural.v0 };
  });
  report.V0.pass = report.V0.decks.every((deck) => deck.pass);
  report.generatedAt = new Date().toISOString();
  report.attribution = 'Q1-C adds reproducible local Edge 1920x1080 PNG proof for all 50 sanitized SVG candidate pages and corresponding legacy HTML screenshots. V0 records only verified candidate PNG output. This does not claim a public-case visual quality pass or collect blind ratings.';
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
}

async function main(): Promise<void> {
  if (!existsSync(path.join(outputDir, 'baseline-report.json'))) throw new Error('Missing Q1 baseline artifacts. Run run-q1-baseline.ts after daemon build first.');
  const browser = browserPath(); const version = await browserVersion(browser);
  const visualDir = path.join(outputDir, 'visual-evidence');
  rmSync(visualDir, { recursive: true, force: true });
  mkdirSync(path.join(visualDir, 'first'), { recursive: true }); mkdirSync(path.join(visualDir, 'second'), { recursive: true });
  const server = await localServer(outputDir); const profile = path.join(visualDir, '.edge-profile'); const records: CaptureRecord[] = [];
  try {
    for (const pageId of pageIds()) {
      const fixture = pageId.slice(0, 3); const number = pageId.slice(-2);
      const sources: Array<{ kind: RenderKind; file: string }> = [
        { kind: 'first', file: path.join('decks', fixture, 'svg-1280x720', `${number}.svg`) },
        { kind: 'second', file: path.join('pages', `${pageId}.html`) },
      ];
      for (const source of sources) {
        const sourcePath = path.join(outputDir, source.file); if (!existsSync(sourcePath)) throw new Error(`missing source for ${pageId}: ${source.file}`);
        const pngFile = path.join(visualDir, source.kind, `${pageId}.png`);
        const png = await screenshot(browser, `${server.baseUrl}/${source.file.replace(/\\/g, '/')}`, pngFile, profile);
        records.push({ pageId, kind: source.kind, sourceFile: source.file.replace(/\\/g, '/'), sourceSha256: sha256File(sourcePath), pngFile: path.relative(outputDir, pngFile).replace(/\\/g, '/'), png });
      }
    }
  } finally { await server.close(); rmSync(profile, { recursive: true, force: true }); }
  if (records.length !== 100) throw new Error(`expected 100 screenshots, got ${records.length}`);
  const pairs: ReviewPairInput[] = pageIds().map((pageId) => ({ pageId, firstPath: path.join(visualDir, 'first', `${pageId}.png`), secondPath: path.join(visualDir, 'second', `${pageId}.png`) }));
  const reviewDir = path.join(visualDir, 'human-blind-review'); const blind = writeAnonymousComparisonPack(reviewDir, pairs); assertReviewerPackageIsAnonymous(reviewDir);
  updateV0(records);
  const command = [...Q1_CAPTURE_PROTOCOL.browserArguments, '--user-data-dir=<temporary-profile>', '--screenshot=<output>', '<loopback-http-url>'];
  const proof = {
    generatedAt: new Date().toISOString(),
    browser: { executable: browser, version },
    viewport: Q1_CAPTURE_PROTOCOL.viewport,
    server: { scheme: 'http', host: Q1_CAPTURE_PROTOCOL.loopbackHost, temporary: true, externalNetworkBlocked: true },
    captureProtocol: { directProxyDisabled: true, temporaryProfile: true, command },
    command,
    records,
    blindReview: { directory: path.relative(outputDir, reviewDir).replace(/\\/g, '/'), reviewerPackage: { manifest: path.relative(outputDir, blind.manifestPath).replace(/\\/g, '/'), rubric: path.relative(outputDir, blind.rubricPath).replace(/\\/g, '/') } },
    reconciliationKey: path.relative(outputDir, blind.reconciliationKeyPath).replace(/\\/g, '/'),
  };
  const proofPath = path.join(visualDir, 'png-proof.json'); writeFileSync(proofPath, JSON.stringify(proof, null, 2));
  console.log(JSON.stringify({ proofPath, browser: proof.browser, screenshots: records.length, candidateScreenshots: records.filter((record) => record.kind === 'first').length, legacyScreenshots: records.filter((record) => record.kind === 'second').length, blindReview: proof.blindReview }, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((error) => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exit(1); });
