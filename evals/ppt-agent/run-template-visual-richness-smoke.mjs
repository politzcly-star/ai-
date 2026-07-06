import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const agentPath = path.resolve(__dirname, '../../apps/daemon/dist/ppt-agent.js');

const CASES = [
  {
    name: 'investor pitch',
    prompt: 'Create a 10-slide English investor pitch deck for Taolong AI, covering market timing, traction, moat, business model, funding use, and next milestones.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'pitch',
  },
  {
    name: 'operator training',
    prompt: 'Create a 10-slide English operator training deck for Taolong AI, covering learning goals, workflow steps, hands-on practice, quality checks, and post-class actions.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'training',
  },
  {
    name: 'franchise partner',
    prompt: 'Create a 10-slide English franchise partner deck for Taolong AI, covering market opportunity, brand support, partner model, revenue assumptions, and qualification steps.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'franchise',
  },
  {
    name: 'annual review',
    prompt: 'Create a 10-slide English annual business review deck for Taolong AI, covering results, growth drivers, operating lessons, performance rhythm, and next-year priorities.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'annual',
  },
  {
    name: 'launch keynote',
    prompt: 'Create a 10-slide English product launch PPT deck for Taolong AI, covering launch moment, audience promise, proof points, rollout plan, and call to action.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'launch',
  },
];

const TEMPLATE_ATTRIBUTE_PATTERNS = [
  /\bdata-template-pack="([^"]+)"/g,
  /\bdata-template="([^"]+)"/g,
  /\bdata-preset="([^"]+)"/g,
  /\bdata-template-id="([^"]+)"/g,
  /\bdata-deck-preset="([^"]+)"/g,
];

const VISUAL_MARKERS = [
  'template-hero',
  'template-ribbon',
  'template-panel',
  'template-proof',
  'template-timeline',
  'template-stack',
  'template-metric',
  'template-quote',
];

function countMatches(text, pattern) {
  return Array.from(String(text ?? '').matchAll(pattern)).length;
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

function classTokenPattern(token) {
  return new RegExp(`\\bclass="[^"]*\\b${token}\\b[^"]*"`, 'g');
}

function hasClassToken(html, token) {
  return classTokenPattern(token).test(html);
}

function extractSections(html) {
  return Array.from(String(html ?? '').matchAll(/<section\b[\s\S]*?<\/section>/g), (match) => match[0]);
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

function previewTemplateSignals(html) {
  const signals = [];
  for (const pattern of TEMPLATE_ATTRIBUTE_PATTERNS) {
    for (const match of String(html ?? '').matchAll(pattern)) {
      signals.push(match[1]);
    }
  }
  return signals.filter((value) => typeof value === 'string' && value.trim().length > 0);
}

function fieldSignals(delivery) {
  const candidates = [
    ['spec.templatePack.id', delivery.spec?.templatePack?.id],
    ['spec.templatePack.name', delivery.spec?.templatePack?.name],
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

function visualMarkerStats(html) {
  const counts = {};
  for (const marker of VISUAL_MARKERS) {
    counts[marker] = countMatches(html, classTokenPattern(marker));
  }
  const present = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([marker]) => marker);
  return {
    counts,
    present,
    total: Object.values(counts).reduce((sum, count) => sum + count, 0),
    signature: VISUAL_MARKERS.map((marker) => `${marker}:${counts[marker]}`).join('|'),
  };
}

function inspectSlideFrames(item, sections) {
  const failures = [];
  sections.forEach((section, index) => {
    const slideName = `${item.name} slide ${index + 1}`;
    assertCase(hasClassToken(section, 'master-frame'), `${slideName}: missing master-frame`, failures);
    assertCase(hasClassToken(section, 'insight-strip'), `${slideName}: missing insight-strip`, failures);
    assertCase(hasClassToken(section, 'visual-usability-rail'), `${slideName}: missing visual-usability-rail`, failures);
    assertCase(/\bdata-visual-usability="phase4"/.test(section), `${slideName}: missing phase4 visual usability marker`, failures);
    assertCase(/\bdata-usability-layer="phase4-reading-spine"/.test(section), `${slideName}: missing phase4 reading spine`, failures);
    assertCase(
      hasClassToken(section, 'template-pack') || /\bdata-template-pack="/.test(section),
      `${slideName}: missing template-pack marker`,
      failures,
    );
  });
  return failures;
}

function inspectDelivery(item, delivery) {
  const failures = [];
  const html = delivery.previewHtml ?? '';
  const message = delivery.message ?? '';
  const slides = Array.isArray(delivery.spec?.slides) ? delivery.spec.slides : [];
  const sections = extractSections(html);
  const visualStats = visualMarkerStats(html);
  const slideCount = slides.length;
  const layoutMarkers = countMatches(html, /\bdata-layout="/g);
  const scenarioMarkers = countMatches(html, new RegExp(`\\bdata-scenario="${item.expectedScenario}"`, 'g'));
  const templatePackMarkers = countMatches(html, /\bdata-template-pack="/g);
  const phase110Markers = countMatches(html, /\bdata-template-polish="phase110"/g)
    + countMatches(html, /\bdata-polish="phase110"/g)
    + countMatches(html, /\bdata-template-phase="phase110"/g)
    + countMatches(html, /\bphase110\b/g);
  const templateSignals = [...new Set([...previewTemplateSignals(html), ...fieldSignals(delivery)])];
  const templateFitScore = delivery.checks?.templateFitScore;
  const visualRichnessScore = delivery.checks?.visualRichnessScore;
  const visualUsabilityScore = delivery.checks?.visualUsabilityScore;
  const phase4Markers = countMatches(html, /\bdata-visual-usability="phase4"/g);
  const usabilityRails = countMatches(html, /class="visual-usability-rail"/g);
  const usabilityParts = countMatches(html, /data-usability-part="(?:role|decision|takeaway)"/g);

  assertCase(delivery.spec?.language === item.expectedLanguage, `${item.name}: expected language ${item.expectedLanguage}, got ${delivery.spec?.language}`, failures);
  assertCase(delivery.spec?.scenario === item.expectedScenario, `${item.name}: expected scenario ${item.expectedScenario}, got ${delivery.spec?.scenario}`, failures);
  assertCase(slideCount === item.expectedSlides, `${item.name}: expected ${item.expectedSlides} slides, got ${slideCount}`, failures);
  assertCase(sections.length === slideCount, `${item.name}: preview section count mismatch (${sections.length}/${slideCount})`, failures);
  assertCase(layoutMarkers >= slideCount, `${item.name}: missing data-layout markers (${layoutMarkers}/${slideCount})`, failures);
  assertCase(scenarioMarkers >= slideCount, `${item.name}: missing data-scenario markers (${scenarioMarkers}/${slideCount})`, failures);
  assertCase(templatePackMarkers >= slideCount, `${item.name}: missing data-template-pack markers (${templatePackMarkers}/${slideCount})`, failures);
  assertCase(phase110Markers >= slideCount, `${item.name}: missing phase110 template polish markers (${phase110Markers}/${slideCount})`, failures);
  assertCase(phase4Markers >= slideCount, `${item.name}: missing phase4 visual usability markers (${phase4Markers}/${slideCount})`, failures);
  assertCase(usabilityRails >= slideCount, `${item.name}: missing visual usability rails (${usabilityRails}/${slideCount})`, failures);
  assertCase(usabilityParts >= slideCount * 3, `${item.name}: missing visual usability parts (${usabilityParts}/${slideCount * 3})`, failures);
  assertCase(html.includes('@media (max-width:720px)'), `${item.name}: missing mobile visual usability guard`, failures);
  failures.push(...inspectSlideFrames(item, sections));
  assertCase(visualStats.present.length >= 3, `${item.name}: expected at least 3 visual marker families, got ${visualStats.present.join(', ') || 'none'}`, failures);
  assertCase(visualStats.total >= 5, `${item.name}: expected at least 5 visual marker instances, got ${visualStats.total}`, failures);
  assertCase(templateSignals.length > 0, `${item.name}: missing template signals beyond scenario identity`, failures);
  assertCase(typeof templateFitScore === 'number' && templateFitScore >= 78, `${item.name}: templateFitScore too weak (${templateFitScore ?? 'missing'})`, failures);
  if (typeof visualRichnessScore === 'number') {
    assertCase(visualRichnessScore >= 80, `${item.name}: visualRichnessScore too weak (${visualRichnessScore})`, failures);
  }
  assertCase(typeof visualUsabilityScore === 'number' && visualUsabilityScore >= 84, `${item.name}: visualUsabilityScore too weak (${visualUsabilityScore ?? 'missing'})`, failures);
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
      templateSignals,
      visualMarkerFamilies: visualStats.present,
      visualMarkerSignature: visualStats.signature,
      phase110Markers,
      phase4Markers,
      usabilityRails,
      templateFitScore,
      visualRichnessScore,
      visualUsabilityScore,
      previewBytes: Buffer.byteLength(html, 'utf8'),
      pptxBytes: delivery.pptxBuffer?.length ?? 0,
    },
  };
}

function inspectDiversity(summaries) {
  const failures = [];
  const scenarioSet = new Set(summaries.map((item) => item.scenario));
  const sequenceSignatures = summaries.map((item) => item.slideTypes.join('>'));
  const templateSignatures = summaries.map((item) => item.templateSignals.join('|'));
  const visualSignatures = summaries.map((item) => item.visualMarkerSignature);

  assertCase(scenarioSet.size === summaries.length, `scenario diversity collapsed: got ${Array.from(scenarioSet).join(', ')}`, failures);
  assertCase(new Set(sequenceSignatures).size === summaries.length, 'slide type sequences are not unique across all scenarios', failures);
  assertCase(
    templateSignatures.every(Boolean) && new Set(templateSignatures).size === summaries.length,
    'template signals are missing or not unique across all scenarios',
    failures,
  );
  assertCase(new Set(visualSignatures).size === summaries.length, 'visual marker signatures are not unique across all scenarios', failures);

  for (let i = 0; i < summaries.length; i += 1) {
    for (let j = i + 1; j < summaries.length; j += 1) {
      const left = summaries[i];
      const right = summaries[j];
      const titleOverlap = jaccard(left.titles, right.titles);
      const samePositions = left.slideTypes.filter((type, index) => type === right.slideTypes[index]).length;
      const sequenceSimilarity = samePositions / Math.max(left.slideTypes.length, right.slideTypes.length, 1);
      const markerOverlap = jaccard(left.visualMarkerFamilies, right.visualMarkerFamilies);

      assertCase(
        titleOverlap <= 0.55,
        `${left.name} vs ${right.name}: title overlap too high (${titleOverlap.toFixed(2)})`,
        failures,
      );
      assertCase(
        sequenceSimilarity <= 0.75,
        `${left.name} vs ${right.name}: slide type sequence too similar (${sequenceSimilarity.toFixed(2)})`,
        failures,
      );
      assertCase(
        markerOverlap < 1 || left.visualMarkerSignature !== right.visualMarkerSignature,
        `${left.name} vs ${right.name}: visual marker signatures are indistinguishable`,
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

  console.log(`ppt-agent template visual richness smoke passed ${CASES.length}/${CASES.length} cases`);
  console.log(JSON.stringify(summaries, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
