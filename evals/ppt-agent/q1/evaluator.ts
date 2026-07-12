import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { BLIND_REVIEW_CONTRACT, OPENCLIP_V2_CONTRACT, Q1_BASELINE_VERSION, Q1_REFERENCE_VERSION, validateFrozenContract } from './contract.js';

export interface Q1Fixture {
  id: string;
  language: 'zh-CN' | 'en-US';
  seed: { declared: number; runtimeBinding: 'unsupported-by-baseline' };
  model: { identity: string; runtimeBinding: 'observed-only' };
  parameters: { slides: number; temperature: null; canvas: string; runtimeBinding: Record<string, string> };
  projectName: string;
  prompt: string;
  requiredContent: string[];
  assetManifest: string;
}

export interface Q1FixtureSet {
  version: string;
  canvas: { width: number; height: number };
  fontSet: string[];
  replay: { identity: string; providerCalls: boolean; mode: 'normalized-two-run-equality'; runtimeInputs: string[]; unboundFixtureFields: string[] };
  fixtures: Q1Fixture[];
}

export interface BaselinePage {
  fixtureId: string;
  page: number;
  pageId: string;
  file: string;
}

export interface BaselineDeck {
  fixtureId: string;
  structuralHash: string;
  replayHash: string;
  pptxBytes: number;
  previewBytes: number;
  pages: BaselinePage[];
  reproducibility: ReproducibilityEvidence;
  v0: { pass: boolean; checks: Record<string, boolean> };
  v1: { pass: boolean; checks: Record<string, boolean | 'unverified'>; attribution?: string };
}

export interface ReproducibilityEvidence {
  mode: 'raw-structured-replay';
  rawReplayBound: boolean;
  runtimeConfigBinding: { pass: false; actualInputs: ['prompt', 'projectName']; unboundFixtureFields: string[] };
  firstNormalizedHash: string;
  secondNormalizedHash: string;
  firstPreviewHash: string;
  secondPreviewHash: string;
  twoRunEqual: boolean;
}

export function sha256(value: string | Buffer): string {
  return createHash('sha256').update(value).digest('hex');
}

export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function readFixtureSet(root: string): Q1FixtureSet {
  const fixturePath = path.join(root, 'fixtures', `${Q1_BASELINE_VERSION}.json`);
  const fixtureSet = JSON.parse(readFileSync(fixturePath, 'utf8')) as Q1FixtureSet;
  if (fixtureSet.version !== Q1_BASELINE_VERSION || fixtureSet.fixtures.length !== 5) throw new Error('Q1 fixture set must freeze five fixtures');
  if (fixtureSet.canvas.width !== 1280 || fixtureSet.canvas.height !== 720 || fixtureSet.replay.providerCalls || fixtureSet.replay.mode !== 'normalized-two-run-equality') throw new Error('Q1 fixture set has an unsafe replay contract');
  const ids = new Set<string>();
  for (const fixture of fixtureSet.fixtures) {
    if (ids.has(fixture.id) || fixture.parameters.slides !== 10 || fixture.parameters.canvas !== '1280x720' || fixture.seed.runtimeBinding !== 'unsupported-by-baseline' || fixture.model.runtimeBinding !== 'observed-only' || fixture.requiredContent.length !== 5) throw new Error(`invalid Q1 fixture: ${fixture.id}`);
    ids.add(fixture.id);
    const assetPath = path.join(root, 'fixtures', fixture.assetManifest);
    const assetManifest = JSON.parse(readFileSync(assetPath, 'utf8')) as { fixture?: string; assets?: unknown[]; provenance?: string };
    if (assetManifest.fixture !== fixture.id || !Array.isArray(assetManifest.assets) || !assetManifest.provenance?.includes('original')) throw new Error(`invalid asset manifest: ${fixture.id}`);
  }
  return fixtureSet;
}

export function structuralHash(delivery: { spec: unknown; previewHtml: string }): string {
  const visualMarkers = Array.from(delivery.previewHtml.matchAll(/data-(?:layout|scenario|template-pack|composition|visual-system)="([^"]+)"/g)).map((match) => match[1]);
  return sha256(stableJson({ spec: delivery.spec, visualMarkers }));
}

export function replayHash(fixture: Q1Fixture, delivery: { spec: unknown }): string {
  return sha256(stableJson({ fixture, spec: delivery.spec }));
}

/**
 * Preserve all preview content while removing only transport-level differences
 * that do not change an HTML document: a leading BOM, CRLF versus LF, and
 * surrounding file whitespace. In particular, CSS, text, attributes, and
 * intra-document whitespace stay in the hash so a visual/body drift cannot be
 * mistaken for a reproducible structured replay.
 */
export function normalizedPreviewHtml(previewHtml: string): string {
  return previewHtml.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
}

export function previewHash(previewHtml: string): string {
  return sha256(normalizedPreviewHtml(previewHtml));
}

export function assessReproducibility(fixture: Q1Fixture, first: { spec: unknown; previewHtml: string }, second: { spec: unknown; previewHtml: string }): ReproducibilityEvidence {
  const firstNormalizedHash = replayHash(fixture, first);
  const secondNormalizedHash = replayHash(fixture, second);
  const firstPreviewHash = previewHash(first.previewHtml);
  const secondPreviewHash = previewHash(second.previewHtml);
  const twoRunEqual = firstNormalizedHash === secondNormalizedHash
    && structuralHash(first) === structuralHash(second)
    && firstPreviewHash === secondPreviewHash;
  return {
    mode: 'raw-structured-replay',
    rawReplayBound: twoRunEqual,
    runtimeConfigBinding: { pass: false, actualInputs: ['prompt', 'projectName'], unboundFixtureFields: ['seed', 'model', 'temperature', 'canvas'] },
    firstNormalizedHash,
    secondNormalizedHash,
    firstPreviewHash,
    secondPreviewHash,
    twoRunEqual,
  };
}

export function splitPreviewIntoPages(previewHtml: string): string[] {
  const head = previewHtml.match(/<!doctype html>[\s\S]*?<\/head>/i)?.[0];
  const sections = previewHtml.match(/<section class="slide\b[\s\S]*?<\/section>/g) ?? [];
  if (!head || sections.length !== 10) throw new Error('preview did not yield ten renderable slide sections');
  return sections.map((section) => `${head}<body><main>${section}</main></body></html>`);
}

export function inspectV0(input: { fixture: Q1Fixture; delivery: { spec: { slides?: unknown[] }; previewHtml: string; pptxBuffer: Buffer }; pageHtml: string[]; assetManifest: { fixture?: string; assets?: unknown[]; provenance?: string }; reproducibility: ReproducibilityEvidence; normalizedSvgPages1280x720?: boolean; normalizedPngPages1920x1080?: boolean }): BaselineDeck['v0'] {
  const html = input.delivery.previewHtml;
  const pageHashes = input.pageHtml.map((page) => sha256(page));
  const checks = {
    tenPages: input.delivery.spec.slides?.length === 10,
    requiredFormats: input.delivery.pptxBuffer.length > 0 && html.includes('<section class="slide'),
    noBlankPages: (html.match(/<section class="slide\b/g) ?? []).length === 10,
    noGarbledReplacement: !html.includes('\uFFFD'),
    noDuplicatePlaceholderLeakage: !/\b(?:placeholder|to be filled)\b|待补充|占位词/i.test(html),
    noJsonLeakage: !/<pre\b|```|"slides"\s*:/i.test(html),
    noDuplicatePages: new Set(pageHashes).size === pageHashes.length,
    completeAssetProvenance: input.assetManifest.fixture === input.fixture.id && Array.isArray(input.assetManifest.assets) && Boolean(input.assetManifest.provenance?.includes('original')),
    normalizedSvgPages1280x720: input.normalizedSvgPages1280x720 === true,
    normalizedPngPages1920x1080: input.normalizedPngPages1920x1080 === true,
    rawStructuredReplayBound: input.reproducibility.rawReplayBound,
  };
  return { pass: Object.values(checks).every(Boolean), checks };
}

export function inspectV1(previewHtml: string, probe?: Record<string, boolean>): BaselineDeck['v1'] {
  const svgFragments = Array.from(previewHtml.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)).map((match) => match[0]);
  const sanitizedSvg = svgFragments.every((svg) => !/<(?:script|foreignObject)\b|\son\w+\s*=|(?:href|xlink:href)\s*=\s*["'](?:https?:|data:|file:|javascript:)/i.test(svg));
  const checks = {
    safeMargin48px: probe?.safeMargin48px ?? 'unverified' as const,
    cardGap20px: probe?.cardGap20px ?? (previewHtml.includes('gap:22px') || previewHtml.includes('gap:20px')),
    noOverlapOrClipping: probe?.noOverlapOrClipping ?? 'unverified' as const,
    bodyText18px: /font-size:clamp\(13px,4vw,18px\)|font-size:18px/.test(previewHtml),
    footnote14px: /font-size:1[45]px/.test(previewHtml),
    contrastThreshold: probe?.contrastThreshold ?? 'unverified' as const,
    onePrimaryFocalPoint: probe?.onePrimaryFocalPoint ?? 'unverified' as const,
    hierarchy: previewHtml.includes('<h2>') && previewHtml.includes('font-weight:900'),
    sanitizedSvg,
  };
  const pass = Object.values(checks).every((value) => value === true);
  return { pass, checks, attribution: pass ? undefined : 'design-rules: geometry, contrast, and focal-point evidence require a deterministic page-layout probe in Q1-B; no visual quality pass is claimed.' };
}

export function evaluateV2Availability(explicitWeights?: string): { status: '缺模型' | 'ready'; contract: typeof OPENCLIP_V2_CONTRACT; reason?: string } {
  if (!explicitWeights || !existsSync(explicitWeights)) {
    return { status: '缺模型', contract: OPENCLIP_V2_CONTRACT, reason: 'Exact frozen OpenCLIP weights are not available locally; evaluator did not download, substitute, or score V2.' };
  }
  if (sha256(readFileSync(explicitWeights)) !== OPENCLIP_V2_CONTRACT.weightsSha256) {
    return { status: '缺模型', contract: OPENCLIP_V2_CONTRACT, reason: 'Local weights do not match the frozen SHA-256; evaluator did not score V2.' };
  }
  return { status: 'ready', contract: OPENCLIP_V2_CONTRACT };
}

export function writeBlindReviewPack(outputDir: string, pages: readonly BaselinePage[]): { manifestPath: string; rubricPath: string } {
  mkdirSync(outputDir, { recursive: true });
  const anonymized = pages.map((page, index) => ({
    pageId: `P-${sha256(`${page.pageId}:blind`).slice(0, 10).toUpperCase()}`,
    pairOrder: Number.parseInt(sha256(`${page.pageId}:order`).slice(0, 2), 16) % 2 === 0 ? 'left-right' : 'right-left',
  }));
  const manifest = { instruction: 'Q1-A emits randomized anonymous review slots only; comparison material is not emitted in this milestone.', slots: anonymized };
  const rubric = { reviewers: BLIND_REVIEW_CONTRACT.reviewers, scale: BLIND_REVIEW_CONTRACT.scale, dimensions: BLIND_REVIEW_CONTRACT.dimensions, forcedChoice: BLIND_REVIEW_CONTRACT.forcedChoice, passRules: BLIND_REVIEW_CONTRACT.passRules, collection: 'not collected in Q1-A' };
  const manifestPath = path.join(outputDir, 'blind-review-manifest.json');
  const rubricPath = path.join(outputDir, 'blind-review-rubric.json');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  writeFileSync(rubricPath, JSON.stringify(rubric, null, 2));
  return { manifestPath, rubricPath };
}

export function writeContactSheet(outputDir: string, pages: readonly BaselinePage[]): string {
  const html = `<!doctype html><meta charset="utf-8"><title>Q1-A local contact sheet</title><style>body{margin:0;background:#0f172a;color:#fff;font-family:system-ui}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;padding:18px}.page{margin:0}.page figcaption{font-size:12px;margin:0 0 6px;color:#cbd5e1}iframe{width:100%;aspect-ratio:16/9;border:0;background:#fff}</style><main>${pages.map((page) => `<figure class="page"><figcaption>${page.pageId}</figcaption><iframe src="${page.file}"></iframe></figure>`).join('')}</main>`;
  const result = path.join(outputDir, 'contact-sheet.html');
  writeFileSync(result, html);
  return result;
}

export function writeBaselineReport(outputDir: string, decks: readonly BaselineDeck[]): string {
  validateFrozenContract();
  const report = {
    baselineVersion: Q1_BASELINE_VERSION,
    referenceVersion: Q1_REFERENCE_VERSION,
    generatedAt: new Date().toISOString(),
    V0: { pass: decks.every((deck) => deck.v0.pass), decks: decks.map((deck) => ({ fixtureId: deck.fixtureId, ...deck.v0, reproducibility: deck.reproducibility })) },
    V1: { pass: decks.every((deck) => deck.v1.pass), decks: decks.map((deck) => ({ fixtureId: deck.fixtureId, ...deck.v1 })) },
    V2: evaluateV2Availability(),
    attribution: 'Q1-B emits deterministic sanitized 1280x720 SVG evidence and V1 layout probes. V0 remains false until normalized 1920x1080 PNG pages are emitted by installed local tooling. It does not claim a public-case visual quality pass or collect blind ratings.',
  };
  const result = path.join(outputDir, 'baseline-report.json');
  writeFileSync(result, JSON.stringify(report, null, 2));
  return result;
}
