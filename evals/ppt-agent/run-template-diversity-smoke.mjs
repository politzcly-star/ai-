import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const agentPath = path.resolve(__dirname, '../../apps/daemon/dist/ppt-agent.js');

const CASES = [
  {
    name: 'investor pitch',
    prompt: 'Create a 10-slide English investor pitch deck for Taolong AI, covering market timing, traction, moat, business model, and funding use.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'pitch',
  },
  {
    name: 'operator training',
    prompt: 'Create a 10-slide English onboarding training deck for Taolong AI operators, covering learning goals, workflow steps, practice case, checks, and post-class actions.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'training',
  },
  {
    name: 'franchise partner',
    prompt: 'Create a 10-slide English franchise introduction deck for Taolong AI channel partners, covering opportunity, brand support, partner model, revenue assumptions, and qualification steps.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'franchise',
  },
  {
    name: 'annual review',
    prompt: 'Create a 10-slide English annual business review deck for Taolong AI, covering results, growth drivers, lessons learned, operating rhythm, and next-year priorities.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'annual',
  },
];

const TEMPLATE_ATTRIBUTE_PATTERNS = [
  /\bdata-template-pack="([^"]+)"/g,
  /\bdata-template="([^"]+)"/g,
  /\bdata-preset="([^"]+)"/g,
  /\bdata-template-id="([^"]+)"/g,
  /\bdata-deck-preset="([^"]+)"/g,
];

function countMatches(text, pattern) {
  return Array.from(text.matchAll(pattern)).length;
}

function assertCase(condition, message, failures) {
  if (!condition) failures.push(message);
}

function normalizeTitle(title) {
  return String(title ?? '')
    .trim()
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ');
}

function jaccard(left, right) {
  const a = new Set(left.filter(Boolean));
  const b = new Set(right.filter(Boolean));
  const union = new Set([...a, ...b]);
  if (union.size === 0) return 1;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  return intersection / union.size;
}

function fieldSignals(delivery) {
  const candidates = [
    ['spec.templatePack', delivery.spec?.templatePack],
    ['spec.templatePackId', delivery.spec?.templatePackId],
    ['spec.templatePreset', delivery.spec?.templatePreset],
    ['spec.preset', delivery.spec?.preset],
    ['spec.theme.templatePack', delivery.spec?.theme?.templatePack],
    ['spec.theme.preset', delivery.spec?.theme?.preset],
    ['delivery.templatePack', delivery.templatePack],
    ['delivery.templatePackId', delivery.templatePackId],
    ['delivery.templatePreset', delivery.templatePreset],
    ['delivery.preset', delivery.preset],
  ];
  return candidates
    .filter(([, value]) => typeof value === 'string' && value.trim().length > 0)
    .map(([pathName, value]) => `${pathName}:${String(value).trim()}`);
}

function previewTemplateSignals(html) {
  const signals = [];
  for (const pattern of TEMPLATE_ATTRIBUTE_PATTERNS) {
    for (const match of html.matchAll(pattern)) {
      signals.push(match[1]);
    }
  }
  return signals.filter((value) => typeof value === 'string' && value.trim().length > 0);
}

function inspectDelivery(item, delivery) {
  const failures = [];
  const html = delivery.previewHtml ?? '';
  const message = delivery.message ?? '';
  const slides = Array.isArray(delivery.spec?.slides) ? delivery.spec.slides : [];
  const slideCount = slides.length;
  const sectionCount = countMatches(html, /<section class="slide\b/g);
  const scenarioMarkers = countMatches(html, new RegExp(`data-scenario="${item.expectedScenario}"`, 'g'));
  const layoutMarkers = countMatches(html, /\bdata-layout="/g);
  const templateMarkers = previewTemplateSignals(html);
  const templateFields = fieldSignals(delivery);
  const templateFitScore = delivery.checks?.templateFitScore;

  assertCase(delivery.spec?.language === item.expectedLanguage, `${item.name}: expected language ${item.expectedLanguage}, got ${delivery.spec?.language}`, failures);
  assertCase(delivery.spec?.scenario === item.expectedScenario, `${item.name}: expected scenario ${item.expectedScenario}, got ${delivery.spec?.scenario}`, failures);
  assertCase(slideCount === item.expectedSlides, `${item.name}: expected ${item.expectedSlides} slides, got ${slideCount}`, failures);
  assertCase(sectionCount === slideCount, `${item.name}: preview section count mismatch (${sectionCount}/${slideCount})`, failures);
  assertCase(layoutMarkers >= slideCount, `${item.name}: missing data-layout markers (${layoutMarkers}/${slideCount})`, failures);
  assertCase(scenarioMarkers >= slideCount, `${item.name}: missing preview data-scenario markers for ${item.expectedScenario} (${scenarioMarkers}/${slideCount})`, failures);
  assertCase(
    templateMarkers.length >= slideCount || templateFields.length > 0 || typeof templateFitScore === 'number',
    `${item.name}: missing template/preset markers; expected data-template-pack/data-template/data-preset in preview or templatePack/templatePreset/preset/templateFitScore on delivery`,
    failures,
  );
  if (typeof templateFitScore === 'number') {
    assertCase(templateFitScore >= 70, `${item.name}: templateFitScore too low (${templateFitScore})`, failures);
  }
  assertCase(!/^\s*[\[{]/.test(message), `${item.name}: final message looks like JSON noise`, failures);
  assertCase(!/```(?:json)?|^\s*[{[]|"slides"\s*:|"theme"\s*:/im.test(message), `${item.name}: final message contains JSON/code noise`, failures);
  assertCase(!/```(?:json)?|<pre\b|<code\b|"slides"\s*:|"theme"\s*:/i.test(html), `${item.name}: preview contains code/preformatted JSON noise`, failures);

  return {
    failures,
    summary: {
      name: item.name,
      language: delivery.spec?.language,
      scenario: delivery.spec?.scenario,
      slides: slideCount,
      slideTypes: slides.map((slide) => slide.type),
      titles: slides.map((slide) => normalizeTitle(slide.title)),
      previewScenarioMarkers: scenarioMarkers,
      templateSignals: [...new Set([...templateMarkers, ...templateFields])],
      templateFitScore,
      themeId: delivery.spec?.theme?.id,
      previewBytes: Buffer.byteLength(html, 'utf8'),
      pptxBytes: delivery.pptxBuffer?.length ?? 0,
    },
  };
}

function inspectDiversity(summaries) {
  const failures = [];
  const sequenceSignatures = summaries.map((item) => item.slideTypes.join('>'));
  const titleSignatures = summaries.map((item) => item.titles.join('|'));
  const templateSignatures = summaries.map((item) => item.templateSignals.join('|'));
  const scenarioSet = new Set(summaries.map((item) => item.scenario));

  assertCase(scenarioSet.size === summaries.length, `scenario diversity collapsed: got ${Array.from(scenarioSet).join(', ')}`, failures);
  assertCase(new Set(sequenceSignatures).size === summaries.length, 'slide type sequences are not unique across all scenarios', failures);
  assertCase(new Set(titleSignatures).size === summaries.length, 'title sets are not unique across all scenarios', failures);
  assertCase(
    templateSignatures.every(Boolean) && new Set(templateSignatures).size === summaries.length,
    'template/preset signals are missing or not unique across all scenarios',
    failures,
  );

  for (let i = 0; i < summaries.length; i += 1) {
    for (let j = i + 1; j < summaries.length; j += 1) {
      const left = summaries[i];
      const right = summaries[j];
      const titleOverlap = jaccard(left.titles, right.titles);
      assertCase(
        titleOverlap <= 0.55,
        `${left.name} vs ${right.name}: title overlap too high (${titleOverlap.toFixed(2)})`,
        failures,
      );
      const samePositions = left.slideTypes.filter((type, index) => type === right.slideTypes[index]).length;
      const sequenceSimilarity = samePositions / Math.max(left.slideTypes.length, right.slideTypes.length, 1);
      assertCase(
        sequenceSimilarity <= 0.75,
        `${left.name} vs ${right.name}: slide type sequence too similar (${sequenceSimilarity.toFixed(2)})`,
        failures,
      );
    }
  }

  return failures;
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
    summaries.push(inspected.summary);
  }

  failures.push(...inspectDiversity(summaries));

  if (failures.length > 0) {
    console.error(failures.join('\n'));
    console.error(JSON.stringify(summaries, null, 2));
    process.exit(1);
  }

  console.log(`ppt-agent template diversity smoke passed ${CASES.length}/${CASES.length} cases`);
  console.log(JSON.stringify(summaries, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
