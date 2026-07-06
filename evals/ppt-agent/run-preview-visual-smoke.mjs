import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const agentPath = path.resolve(__dirname, '../../apps/daemon/dist/ppt-agent.js');

const CASES = [
  {
    name: 'zh pitch deck',
    prompt: '\u8bf7\u4e3a\u6dd8\u9f99 AI \u751f\u6210\u4e00\u4efd 10 \u9875\u4e2d\u6587\u878d\u8d44\u8def\u6f14 PPT\uff0c\u7a81\u51fa\u5e73\u53f0\u80fd\u529b\u3001\u5546\u4e1a\u5316\u8def\u5f84\u548c\u672a\u6765 12 \u4e2a\u6708\u8ba1\u5212\u3002',
    projectName: '\u6dd8\u9f99 AI',
    expectedLanguage: 'zh-CN',
    expectedSlides: 10,
    expectedScenario: 'pitch',
  },
  {
    name: 'en product deck',
    prompt: 'Create a 10-slide English product introduction deck for Taolong AI, covering user pain, core capabilities, rollout, and a pilot ask.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'product',
  },
];

function countMatches(text, pattern) {
  return Array.from(text.matchAll(pattern)).length;
}

function assertCase(condition, message, failures) {
  if (!condition) failures.push(message);
}

function inspectDelivery(item, delivery) {
  const failures = [];
  const html = delivery.previewHtml ?? '';
  const message = delivery.message ?? '';
  const slideCount = delivery.spec?.slides?.length ?? 0;
  const previewBytes = Buffer.byteLength(html, 'utf8');
  const sectionCount = countMatches(html, /<section class="slide\b/g);
  const layoutMarkers = countMatches(html, /data-layout="/g);
  const polishMarkers = countMatches(html, /data-polish="phase18"/g);
  const templateMarkers = countMatches(html, /data-template-pack="/g);
  const phase110Markers = countMatches(html, /data-template-polish="phase110"/g);
  const phase4Markers = countMatches(html, /data-visual-usability="phase4"/g);
  const templateVisualMarkers = countMatches(html, /data-template-visual="/g);
  const usabilityRails = countMatches(html, /class="visual-usability-rail"/g);
  const usabilityParts = countMatches(html, /data-usability-part="(?:role|decision|takeaway)"/g);
  const templateVisualKinds = new Set(Array.from(html.matchAll(/class="(template-(?:hero|ribbon|panel|proof|timeline))/g)).map((match) => match[1]));
  const templateBands = countMatches(html, /class="template-pack"/g);
  const masterFrames = countMatches(html, /class="master-frame"/g);
  const motifs = countMatches(html, /class="motif motif-/g);
  const insightStrips = countMatches(html, /class="insight-strip"/g);
  const chartBlocks = countMatches(html, /class="chart-preview"/g);
  const structuredPreviewBlocks = countMatches(html, /class="(?:matrix|process|timeline|comparison|case-study)-preview"/g);
  const speakerNotes = countMatches(html, /class="speaker-note"/g);

  assertCase(delivery.spec?.language === item.expectedLanguage, `${item.name}: expected language ${item.expectedLanguage}, got ${delivery.spec?.language}`, failures);
  assertCase(delivery.spec?.scenario === item.expectedScenario, `${item.name}: expected scenario ${item.expectedScenario}, got ${delivery.spec?.scenario}`, failures);
  assertCase(slideCount === item.expectedSlides, `${item.name}: expected ${item.expectedSlides} slides, got ${slideCount}`, failures);
  assertCase(sectionCount === slideCount, `${item.name}: preview section count mismatch (${sectionCount}/${slideCount})`, failures);
  assertCase(layoutMarkers >= slideCount, `${item.name}: missing data-layout markers (${layoutMarkers}/${slideCount})`, failures);
  assertCase(polishMarkers >= slideCount, `${item.name}: missing phase18 polish markers (${polishMarkers}/${slideCount})`, failures);
  assertCase(templateMarkers >= slideCount, `${item.name}: missing template-pack markers (${templateMarkers}/${slideCount})`, failures);
  assertCase(phase110Markers >= slideCount, `${item.name}: missing phase110 template polish markers (${phase110Markers}/${slideCount})`, failures);
  assertCase(phase4Markers >= slideCount, `${item.name}: missing phase4 visual usability markers (${phase4Markers}/${slideCount})`, failures);
  assertCase(templateVisualMarkers >= slideCount, `${item.name}: missing template visual markers (${templateVisualMarkers}/${slideCount})`, failures);
  assertCase(usabilityRails >= slideCount, `${item.name}: missing visual usability rails (${usabilityRails}/${slideCount})`, failures);
  assertCase(usabilityParts >= slideCount * 3, `${item.name}: missing visual usability role/decision/takeaway parts (${usabilityParts}/${slideCount * 3})`, failures);
  assertCase(html.includes('@media (max-width:720px)'), `${item.name}: missing mobile visual usability guard`, failures);
  assertCase(templateVisualKinds.size >= 4, `${item.name}: expected at least 4 template visual kinds, got ${templateVisualKinds.size}`, failures);
  assertCase(templateBands >= slideCount, `${item.name}: missing template-pack bands (${templateBands}/${slideCount})`, failures);
  assertCase(masterFrames >= slideCount, `${item.name}: missing master-frame markers (${masterFrames}/${slideCount})`, failures);
  assertCase(motifs >= slideCount, `${item.name}: missing motif markers (${motifs}/${slideCount})`, failures);
  assertCase(insightStrips >= slideCount, `${item.name}: missing insight-strip markers (${insightStrips}/${slideCount})`, failures);
  if (item.expectedScenario !== 'product' && item.expectedScenario !== 'training') {
    assertCase(chartBlocks >= 1, `${item.name}: missing chart-preview block`, failures);
  }
  assertCase(structuredPreviewBlocks >= 2, `${item.name}: expected at least 2 matrix/process/timeline/comparison preview blocks, got ${structuredPreviewBlocks}`, failures);
  assertCase((delivery.checks?.previewVisualBlocks ?? chartBlocks + structuredPreviewBlocks) >= 4, `${item.name}: expected at least 4 total preview visual blocks, got ${delivery.checks?.previewVisualBlocks ?? chartBlocks + structuredPreviewBlocks}`, failures);
  assertCase(speakerNotes / Math.max(slideCount, 1) >= 0.8, `${item.name}: speaker-note coverage too low (${speakerNotes}/${slideCount})`, failures);
  assertCase(previewBytes >= 10_500, `${item.name}: preview HTML below byte threshold (${previewBytes})`, failures);
  assertCase(delivery.pptxBuffer?.length >= 12_000, `${item.name}: PPTX below byte threshold (${delivery.pptxBuffer?.length ?? 0})`, failures);
  assertCase((delivery.checks?.previewVisualBlocks ?? 0) >= 4, `${item.name}: delivery previewVisualBlocks too low (${delivery.checks?.previewVisualBlocks ?? 0})`, failures);
  assertCase((delivery.checks?.visualPolishScore ?? 0) >= 82, `${item.name}: visualPolishScore too weak (${delivery.checks?.visualPolishScore ?? 0})`, failures);
  assertCase((delivery.checks?.visualRichnessScore ?? 0) >= 82, `${item.name}: visualRichnessScore too weak (${delivery.checks?.visualRichnessScore ?? 0})`, failures);
  assertCase((delivery.checks?.visualUsabilityScore ?? 0) >= 84, `${item.name}: visualUsabilityScore too weak (${delivery.checks?.visualUsabilityScore ?? 0})`, failures);
  assertCase((delivery.checks?.templateFitScore ?? 0) >= 78, `${item.name}: templateFitScore too weak (${delivery.checks?.templateFitScore ?? 0})`, failures);
  assertCase((delivery.checks?.narrativeQualityScore ?? 0) >= 78, `${item.name}: narrativeQualityScore too weak (${delivery.checks?.narrativeQualityScore ?? 0})`, failures);
  assertCase(countMatches(html, /data-content-phase="phase111"/g) >= slideCount, `${item.name}: missing phase111 content markers`, failures);
  assertCase(countMatches(html, /class="narrative-strip"/g) >= slideCount, `${item.name}: missing narrative strips`, failures);
  assertCase((delivery.checks?.contentDensityScore ?? 0) >= 72, `${item.name}: contentDensityScore too low (${delivery.checks?.contentDensityScore ?? 0})`, failures);
  assertCase((delivery.checks?.scenarioFitScore ?? 0) >= 68, `${item.name}: scenarioFitScore too low (${delivery.checks?.scenarioFitScore ?? 0})`, failures);
  assertCase((delivery.checks?.visualSignatureScore ?? 0) >= 75, `${item.name}: visualSignatureScore too weak (${delivery.checks?.visualSignatureScore ?? 0})`, failures);
  assertCase(!/^\s*[\[{]/.test(message), `${item.name}: final message looks like JSON noise`, failures);
  assertCase(!/```(?:json)?|^\s*[{[]|"slides"\s*:|"theme"\s*:/im.test(message), `${item.name}: final message contains JSON/code noise`, failures);
  assertCase(!/```(?:json)?|<pre\b/i.test(html), `${item.name}: preview contains code/preformatted JSON noise`, failures);

  return {
    failures,
    summary: {
      language: delivery.spec?.language,
      scenario: delivery.spec?.scenario,
      slides: slideCount,
      previewBytes,
      pptxBytes: delivery.pptxBuffer?.length ?? 0,
      chartBlocks,
      structuredPreviewBlocks,
      polishMarkers,
      templateMarkers,
      phase110Markers,
      phase4Markers,
      templateVisualMarkers,
      usabilityRails,
      usabilityParts,
      templateVisualKinds: Array.from(templateVisualKinds),
      templateBands,
      masterFrames,
      motifs,
      insightStrips,
      speakerNotes,
      layoutVariety: delivery.checks?.layoutVariety,
      designComplexity: delivery.checks?.designComplexity,
      visualPolishScore: delivery.checks?.visualPolishScore,
      visualRichnessScore: delivery.checks?.visualRichnessScore,
      visualUsabilityScore: delivery.checks?.visualUsabilityScore,
      templateFitScore: delivery.checks?.templateFitScore,
      narrativeQualityScore: delivery.checks?.narrativeQualityScore,
      previewVisualBlocks: delivery.checks?.previewVisualBlocks,
      contentDensityScore: delivery.checks?.contentDensityScore,
      scenarioFitScore: delivery.checks?.scenarioFitScore,
      visualSignatureScore: delivery.checks?.visualSignatureScore,
    },
  };
}

async function run() {
  if (!existsSync(agentPath)) {
    throw new Error(`Missing ${agentPath}. Build apps/daemon first so dist/ppt-agent.js exists.`);
  }

  const { createPptAgentDelivery } = await import(pathToFileURL(agentPath).href);
  if (typeof createPptAgentDelivery !== 'function') {
    throw new Error('dist/ppt-agent.js does not export createPptAgentDelivery');
  }

  const failures = [];
  const summaries = [];
  for (const item of CASES) {
    const delivery = await createPptAgentDelivery({
      prompt: item.prompt,
      projectName: item.projectName,
    });
    const inspected = inspectDelivery(item, delivery);
    failures.push(...inspected.failures);
    summaries.push({ name: item.name, ...inspected.summary });
  }

  if (failures.length > 0) {
    console.error(failures.join('\n'));
    console.error(JSON.stringify(summaries, null, 2));
    process.exit(1);
  }

  console.log(`ppt-agent preview visual smoke passed ${CASES.length}/${CASES.length} cases`);
  console.log(JSON.stringify(summaries, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
