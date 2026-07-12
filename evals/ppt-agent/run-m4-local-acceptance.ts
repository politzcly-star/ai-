import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const agentPath = path.resolve(__dirname, '../../apps/daemon/dist/ppt-agent.js');
const artifactRoot = path.join(__dirname, '.artifacts', 'm4-local-acceptance');
const requireFromDaemon = createRequire(path.resolve(__dirname, '../../apps/daemon/package.json'));
const JSZip = requireFromDaemon('jszip');

// These are deterministic fallback fixtures: no planner/provider is supplied.
const CASES = [
  {
    slug: 'zh-business-review',
    label: 'Chinese business review',
    prompt: 'Create a 10-slide Chinese annual business review PPT.',
    expectedLanguage: 'zh-CN',
    expectedScenario: 'annual',
    expectedSlides: 10,
  },
  {
    slug: 'marketing-proposal',
    label: 'Marketing proposal',
    prompt: 'Create a 10-slide English product launch marketing proposal deck covering audience, message, channels, schedule, and conversion goals.',
    expectedLanguage: 'en-US',
    expectedScenario: 'launch',
    expectedSlides: 10,
  },
  {
    slug: 'project-solution',
    label: 'Project solution',
    prompt: 'Create a 10-slide English healthcare project solution presentation covering clinical workflow, governance, pilot, and rollout.',
    expectedLanguage: 'en-US',
    expectedScenario: 'healthcare',
    expectedSlides: 10,
  },
  {
    slug: 'low-content-fallback',
    label: 'Low-content PPT request',
    prompt: 'Make a PPT.',
    expectedLanguage: 'en-US',
    expectedScenario: 'product',
    expectedSlides: 10,
  },
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function inspectDelivery(item: typeof CASES[number], delivery: any, outputDir: string) {
  assert(delivery.modelEnhanced === false, `${item.label}: fixture unexpectedly used a planner`);
  assert(delivery.spec.language === item.expectedLanguage, `${item.label}: expected ${item.expectedLanguage}, got ${delivery.spec.language}`);
  assert(delivery.spec.scenario === item.expectedScenario, `${item.label}: expected scenario ${item.expectedScenario}, got ${delivery.spec.scenario}`);
  assert(delivery.spec.slides.length === item.expectedSlides, `${item.label}: expected ${item.expectedSlides} slides, got ${delivery.spec.slides.length}`);
  assert(delivery.pptxBuffer.length >= 12_000, `${item.label}: PPTX is unexpectedly small (${delivery.pptxBuffer.length})`);
  assert(Buffer.byteLength(delivery.previewHtml, 'utf8') > 0, `${item.label}: preview is empty`);
  assert(delivery.previewHtml.includes('<section class="slide'), `${item.label}: preview has no slide sections`);

  const zip = await JSZip.loadAsync(delivery.pptxBuffer);
  const names = Object.keys(zip.files);
  const slides = names.filter((name: string) => /^ppt\/slides\/slide\d+\.xml$/i.test(name));
  assert(names.includes('[Content_Types].xml'), `${item.label}: PPTX lacks [Content_Types].xml`);
  assert(names.includes('ppt/presentation.xml'), `${item.label}: PPTX lacks ppt/presentation.xml`);
  assert(slides.length === item.expectedSlides, `${item.label}: PPTX has ${slides.length} slide XML files, expected ${item.expectedSlides}`);
  for (const name of slides as string[]) {
    const xml = await zip.file(name)?.async('string');
    assert(Boolean(xml?.includes('<p:sld')), `${item.label}: ${name} is not a slide XML part`);
  }

  const pptxPath = path.join(outputDir, `${item.slug}.pptx`);
  const previewPath = path.join(outputDir, `${item.slug}-preview.html`);
  writeFileSync(pptxPath, delivery.pptxBuffer);
  writeFileSync(previewPath, delivery.previewHtml, 'utf8');
  return { label: item.label, slides: slides.length, pptxBytes: delivery.pptxBuffer.length, previewBytes: Buffer.byteLength(delivery.previewHtml, 'utf8'), pptxPath, previewPath };
}

async function run() {
  if (!existsSync(agentPath)) throw new Error(`Missing ${agentPath}. Build @taolong/daemon first.`);
  const { createPptAgentDelivery } = await import(pathToFileURL(agentPath).href);
  const outputDir = path.join(artifactRoot, new Date().toISOString().replace(/[:.]/g, '-'));
  mkdirSync(outputDir, { recursive: true });
  const summaries = [];
  for (const item of CASES) {
    summaries.push(await inspectDelivery(item, await createPptAgentDelivery({ prompt: item.prompt, projectName: 'M4 local fixture' }), outputDir));
  }
  await assertInvalidIntent(createPptAgentDelivery);
  console.log(`M4 local acceptance passed ${CASES.length} generated fixtures + 1 invalid-input fixture`);
  console.log(JSON.stringify({ outputDir, summaries }, null, 2));
}

async function assertInvalidIntent(createPptAgentDelivery: (input: { prompt: string; projectName: string }) => Promise<unknown>) {
  try {
    await createPptAgentDelivery({ prompt: 'Summarize this meeting transcript as a plain text memo.', projectName: 'M4 local fixture' });
  } catch (error) {
    assert(error instanceof Error && error.message === 'This request is not a PPT generation task.', 'Invalid-input fixture rejected with an unexpected error');
    return;
  }
  throw new Error('Invalid-input fixture was accepted as a PPT generation task');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : error);
    process.exit(1);
  });
}
