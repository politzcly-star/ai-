import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { assessReproducibility, inspectV0, inspectV1, previewHash, readFixtureSet, replayHash, splitPreviewIntoPages, structuralHash, writeBaselineReport, writeBlindReviewPack, writeContactSheet, type BaselineDeck, type BaselinePage } from './q1/evaluator.js';
import { renderQualitySvg } from './q1/quality-render.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, 'q1');
const agentPath = path.resolve(here, '../../apps/daemon/dist/ppt-agent.js');
const outputRoot = path.join(here, '.artifacts', 'q1', 'Q1-FIXTURE-v1');

async function run() {
  if (!existsSync(agentPath)) throw new Error('Missing apps/daemon/dist/ppt-agent.js. Run the daemon build first.');
  const fixtures = readFixtureSet(root);
  const { createPptAgentDelivery } = await import(pathToFileURL(agentPath).href) as { createPptAgentDelivery: (input: { prompt: string; projectName: string }) => Promise<any> };
  const outputDir = path.join(outputRoot, 'baseline');
  mkdirSync(outputDir, { recursive: true });
  mkdirSync(path.join(outputDir, 'pages'), { recursive: true });
  const decks: BaselineDeck[] = [];
  const pages: BaselinePage[] = [];
  for (const fixture of fixtures.fixtures) {
    const delivery = await createPptAgentDelivery({ prompt: fixture.prompt, projectName: fixture.projectName });
    const replayDelivery = await createPptAgentDelivery({ prompt: fixture.prompt, projectName: fixture.projectName });
    const deckDir = path.join(outputDir, 'decks', fixture.id);
    mkdirSync(deckDir, { recursive: true });
    writeFileSync(path.join(deckDir, 'preview.html'), delivery.previewHtml);
    writeFileSync(path.join(deckDir, 'deck.pptx'), delivery.pptxBuffer);
    const sections = splitPreviewIntoPages(delivery.previewHtml);
    const reproducibility = assessReproducibility(fixture, delivery, replayDelivery);
    const assetManifest = JSON.parse(readFileSync(path.join(root, 'fixtures', fixture.assetManifest), 'utf8')) as { fixture?: string; assets?: unknown[]; provenance?: string };
    writeFileSync(path.join(deckDir, 'raw-structured-replay.json'), JSON.stringify({ fixtureId: fixture.id, actualRuntimeInputs: { prompt: fixture.prompt, projectName: fixture.projectName }, first: { structuralHash: structuralHash(delivery), normalizedReplayHash: replayHash(fixture, delivery), normalizedPreviewHash: previewHash(delivery.previewHtml), spec: delivery.spec }, second: { structuralHash: structuralHash(replayDelivery), normalizedReplayHash: replayHash(fixture, replayDelivery), normalizedPreviewHash: previewHash(replayDelivery.previewHtml), spec: replayDelivery.spec }, reproducibility }, null, 2));
    if (!reproducibility.rawReplayBound) throw new Error(`raw structured replay mismatch: ${fixture.id}`);
    const deckPages = sections.map((section, index) => {
      const file = path.join('pages', `${fixture.id}-${String(index + 1).padStart(2, '0')}.html`).replace(/\\/g, '/');
      writeFileSync(path.join(outputDir, file), section);
      return { fixtureId: fixture.id, page: index + 1, pageId: `${fixture.id}-${String(index + 1).padStart(2, '0')}`, file };
    });
    const svgDir = path.join(deckDir, 'svg-1280x720');
    mkdirSync(svgDir, { recursive: true });
    const svgResults = delivery.spec.slides.map((slide: any, index: number) => {
      const rendered = renderQualitySvg(slide, index);
      writeFileSync(path.join(svgDir, `${String(index + 1).padStart(2, '0')}.svg`), rendered.svg);
      return rendered;
    });
    writeFileSync(path.join(deckDir, 'svg-quality-probes.json'), JSON.stringify(svgResults.map((result, index) => ({ page: index + 1, checks: result.checks, evidence: result.evidence, schema: result.schema })), null, 2));
    pages.push(...deckPages);
    const deck: BaselineDeck = {
      fixtureId: fixture.id,
      structuralHash: structuralHash(delivery),
      replayHash: replayHash(fixture, delivery),
      pptxBytes: delivery.pptxBuffer.length,
      previewBytes: Buffer.byteLength(delivery.previewHtml, 'utf8'),
      pages: deckPages,
      reproducibility,
      v0: inspectV0({ fixture, delivery, pageHtml: sections, assetManifest, reproducibility, normalizedSvgPages1280x720: svgResults.length === 10 && svgResults.every((result) => result.svg.includes('width="1280" height="720"') && result.checks.sanitizedSvg), normalizedPngPages1920x1080: false }),
      v1: inspectV1(delivery.previewHtml, svgResults),
    };
    writeFileSync(path.join(deckDir, 'structural.json'), JSON.stringify(deck, null, 2));
    decks.push(deck);
  }
  if (pages.length !== 50) throw new Error(`Q1 baseline must produce 50 pages, got ${pages.length}`);
  const reportPath = writeBaselineReport(outputDir, decks);
  const contactSheetPath = writeContactSheet(outputDir, pages);
  const blind = writeBlindReviewPack(path.join(outputDir, 'blind-review'), pages);
  console.log(JSON.stringify({ outputDir, reportPath, contactSheetPath, blind, decks: decks.map((deck) => ({ fixtureId: deck.fixtureId, structuralHash: deck.structuralHash, replayHash: deck.replayHash, replayBound: deck.reproducibility.rawReplayBound, v0: deck.v0.pass, v1: deck.v1.pass })) }, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) run().catch((error) => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exit(1); });
