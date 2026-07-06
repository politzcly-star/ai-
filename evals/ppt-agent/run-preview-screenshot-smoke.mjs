import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const agentPath = path.resolve(__dirname, '../../apps/daemon/dist/ppt-agent.js');
const artifactRoot = path.join(__dirname, '.artifacts', 'preview-screenshot-smoke');

const CASES = [
  {
    name: 'zh financing deck',
    slug: 'zh-financing',
    prompt: '\u8bf7\u4e3a\u6dd8\u9f99 AI \u751f\u6210\u4e00\u4efd 10 \u9875\u4e2d\u6587\u878d\u8d44\u8def\u6f14 PPT\uff0c\u7a81\u51fa\u5e73\u53f0\u80fd\u529b\u3001\u5546\u4e1a\u5316\u8def\u5f84\u3001\u589e\u957f\u6570\u636e\u3001\u7ade\u4e89\u58c1\u5792\u548c\u672a\u6765 12 \u4e2a\u6708\u8ba1\u5212\u3002',
    projectName: '\u6dd8\u9f99 AI',
    expectedLanguage: 'zh-CN',
    expectedSlides: 10,
    expectedScenario: 'pitch',
  },
  {
    name: 'en product deck',
    slug: 'en-product',
    prompt: 'Create a 10-slide English product introduction deck for Taolong AI, covering user pain, core capabilities, workflow, rollout plan, and a pilot ask.',
    projectName: 'Taolong AI',
    expectedLanguage: 'en-US',
    expectedSlides: 10,
    expectedScenario: 'product',
  },
];

const VISUAL_SELECTOR = [
  '.chart-preview',
  '.matrix-preview',
  '.process-preview',
  '.timeline-preview',
  '.comparison-preview',
  '.case-study-preview',
  '.metrics',
].join(',');

function countMatches(text, pattern) {
  return Array.from(text.matchAll(pattern)).length;
}

function assertCase(condition, message, failures) {
  if (!condition) failures.push(message);
}

async function loadChromium() {
  const attempted = [];
  for (const packageName of ['playwright', 'playwright-chromium']) {
    try {
      const mod = await import(packageName);
      if (mod.chromium) return mod.chromium;
      attempted.push(`${packageName}: chromium export missing`);
    } catch (err) {
      attempted.push(`${packageName}: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`);
    }
  }
  const nodePathDirs = (process.env.NODE_PATH ?? '').split(path.delimiter).filter(Boolean);
  for (const dir of nodePathDirs) {
    const requireFromNodePath = createRequire(path.join(dir, 'package.json'));
    for (const packageName of ['playwright', 'playwright-chromium']) {
      try {
        const mod = requireFromNodePath(packageName);
        if (mod.chromium) return mod.chromium;
        attempted.push(`${packageName} via NODE_PATH ${dir}: chromium export missing`);
      } catch (err) {
        attempted.push(`${packageName} via NODE_PATH ${dir}: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`);
      }
    }
  }
  throw new Error(
    [
      'Playwright/Chromium is required for this screenshot smoke gate, but no local Playwright package is available.',
      'Run this in a CI/browser-test environment that already provides Playwright, or use a temporary external runner; do not add Playwright to the project dependency manifest just for this eval.',
      `Attempted: ${attempted.join(' | ')}`,
    ].join('\n'),
  );
}

function inspectDelivery(item, delivery) {
  const failures = [];
  const html = delivery.previewHtml ?? '';
  const message = delivery.message ?? '';
  const slideCount = delivery.spec?.slides?.length ?? 0;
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
  const visualBlocks = countMatches(html, /class="(?:chart|matrix|process|timeline|comparison|case-study)-preview"/g)
    + countMatches(html, /class="metrics"/g);
  const speakerNotes = countMatches(html, /class="speaker-note"/g);
  const previewBytes = Buffer.byteLength(html, 'utf8');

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
  assertCase(usabilityParts >= slideCount * 3, `${item.name}: missing visual usability parts (${usabilityParts}/${slideCount * 3})`, failures);
  assertCase(html.includes('@media (max-width:720px)'), `${item.name}: missing mobile visual usability guard`, failures);
  assertCase(templateVisualKinds.size >= 4, `${item.name}: expected at least 4 template visual kinds, got ${templateVisualKinds.size}`, failures);
  assertCase(templateBands >= slideCount, `${item.name}: missing template-pack bands (${templateBands}/${slideCount})`, failures);
  assertCase(masterFrames >= slideCount, `${item.name}: missing master-frame markers (${masterFrames}/${slideCount})`, failures);
  assertCase(motifs >= slideCount, `${item.name}: missing motif markers (${motifs}/${slideCount})`, failures);
  assertCase(insightStrips >= slideCount, `${item.name}: missing insight-strip markers (${insightStrips}/${slideCount})`, failures);
  assertCase(visualBlocks >= 4, `${item.name}: expected at least 4 preview visual blocks, got ${visualBlocks}`, failures);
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
  assertCase(!/```(?:json)?|<pre\b|<code\b|"slides"\s*:|"theme"\s*:/i.test(html), `${item.name}: preview contains code/preformatted JSON noise`, failures);

  return {
    failures,
    summary: {
      language: delivery.spec?.language,
      scenario: delivery.spec?.scenario,
      slides: slideCount,
      previewBytes,
      pptxBytes: delivery.pptxBuffer?.length ?? 0,
      visualBlocks,
      polishMarkers,
      templateMarkers,
      phase110Markers,
      phase4Markers,
      templateVisualMarkers,
      usabilityRails,
      templateVisualKinds: Array.from(templateVisualKinds),
      templateBands,
      masterFrames,
      motifs,
      insightStrips,
      speakerNotes,
      previewVisualBlocks: delivery.checks?.previewVisualBlocks,
      visualPolishScore: delivery.checks?.visualPolishScore,
      visualRichnessScore: delivery.checks?.visualRichnessScore,
      visualUsabilityScore: delivery.checks?.visualUsabilityScore,
      templateFitScore: delivery.checks?.templateFitScore,
      narrativeQualityScore: delivery.checks?.narrativeQualityScore,
      contentDensityScore: delivery.checks?.contentDensityScore,
      scenarioFitScore: delivery.checks?.scenarioFitScore,
      visualSignatureScore: delivery.checks?.visualSignatureScore,
    },
  };
}

async function inspectBrowserRender(page, item, delivery, outputDir) {
  const failures = [];
  const html = delivery.previewHtml ?? '';
  const expectedSlides = delivery.spec?.slides?.length ?? item.expectedSlides;
  const htmlPath = path.join(outputDir, `${item.slug}-preview.html`);
  writeFileSync(htmlPath, html, 'utf8');

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });

  const dom = await page.evaluate((visualSelector) => {
    const slides = Array.from(document.querySelectorAll('section.slide'));
    const visible = (el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return rect.width > 2 && rect.height > 2 && style.visibility !== 'hidden' && style.display !== 'none';
    };
    const overlaps = (left, right) => {
      if (!left || !right) return false;
      return left.left < right.right && left.right > right.left && left.top < right.bottom && left.bottom > right.top;
    };
    const rectSnapshot = (rect) => rect ? {
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    } : null;
    return {
      lang: document.documentElement.lang,
      bodyText: document.body.innerText,
      sectionCount: slides.length,
      visibleVisualBlocks: Array.from(document.querySelectorAll(visualSelector)).filter(visible).length,
      visibleUsabilityRails: Array.from(document.querySelectorAll('.visual-usability-rail')).filter(visible).length,
      slides: slides.map((slide, index) => {
        const rect = slide.getBoundingClientRect();
        const title = slide.querySelector('h2');
        const titleRect = title?.getBoundingClientRect();
        const visual = slide.querySelector(visualSelector);
        const visualRect = visual?.getBoundingClientRect();
        const rail = slide.querySelector('.visual-usability-rail');
        const railRect = rail?.getBoundingClientRect();
        const textNodeCount = slide.querySelectorAll('h2,.subtitle,li,.metrics strong,.metrics span,.speaker-note').length;
        const backgroundColor = getComputedStyle(slide).backgroundColor;
        return {
          index,
          layout: slide.getAttribute('data-layout'),
          scenario: slide.getAttribute('data-scenario'),
          width: rect.width,
          height: rect.height,
          titleWidth: titleRect?.width ?? 0,
          titleHeight: titleRect?.height ?? 0,
          visualWidth: visualRect?.width ?? 0,
          visualHeight: visualRect?.height ?? 0,
          railWidth: railRect?.width ?? 0,
          railHeight: railRect?.height ?? 0,
          railVisible: rail ? visible(rail) : false,
          titleRailOverlap: overlaps(rectSnapshot(titleRect), rectSnapshot(railRect)),
          textNodeCount,
          backgroundColor,
        };
      }),
    };
  }, VISUAL_SELECTOR);

  assertCase(dom.sectionCount === expectedSlides, `${item.name}: browser rendered ${dom.sectionCount} sections, expected ${expectedSlides}`, failures);
  assertCase(dom.lang === (item.expectedLanguage === 'zh-CN' ? 'zh-CN' : 'en'), `${item.name}: unexpected html lang ${dom.lang}`, failures);
  assertCase(dom.visibleVisualBlocks >= 4, `${item.name}: browser visible visual blocks too low (${dom.visibleVisualBlocks})`, failures);
  assertCase(dom.visibleUsabilityRails >= expectedSlides, `${item.name}: browser visible usability rails too low (${dom.visibleUsabilityRails}/${expectedSlides})`, failures);
  assertCase(!/```(?:json)?|"slides"\s*:|"theme"\s*:/i.test(dom.bodyText), `${item.name}: visible preview text contains JSON/code noise`, failures);

  for (const slide of dom.slides) {
    assertCase(slide.width >= 900 && slide.height >= 500, `${item.name}: slide ${slide.index + 1} section bounding box too small (${Math.round(slide.width)}x${Math.round(slide.height)})`, failures);
    assertCase(slide.titleWidth > 120 && slide.titleHeight > 20, `${item.name}: slide ${slide.index + 1} title bounding box is empty`, failures);
    assertCase(slide.textNodeCount >= 2, `${item.name}: slide ${slide.index + 1} has too few visible text nodes`, failures);
    assertCase(slide.backgroundColor !== 'rgba(0, 0, 0, 0)', `${item.name}: slide ${slide.index + 1} background is transparent`, failures);
    assertCase(slide.layout, `${item.name}: slide ${slide.index + 1} missing data-layout in browser DOM`, failures);
    assertCase(slide.scenario === item.expectedScenario, `${item.name}: slide ${slide.index + 1} data-scenario mismatch (${slide.scenario})`, failures);
    assertCase(slide.railVisible && slide.railWidth > 360 && slide.railHeight > 18, `${item.name}: slide ${slide.index + 1} usability rail is not visibly rendered`, failures);
    assertCase(!slide.titleRailOverlap, `${item.name}: slide ${slide.index + 1} title overlaps usability rail`, failures);
  }

  const visualSlides = dom.slides.filter((slide) => slide.visualWidth > 80 && slide.visualHeight > 40);
  assertCase(visualSlides.length >= 3, `${item.name}: fewer than 3 slides have non-empty visual block bounding boxes (${visualSlides.length})`, failures);

  const keyIndexes = Array.from(new Set([0, Math.floor(expectedSlides / 2), expectedSlides - 1])).filter((index) => index >= 0);
  for (const index of keyIndexes) {
    const slide = dom.slides[index];
    assertCase(slide?.width > 0 && slide?.height > 0, `${item.name}: key slide ${index + 1} bounding box is empty`, failures);
  }

  const screenshotSizes = [];
  const slides = page.locator('section.slide');
  const renderedSlideCount = await slides.count();
  const screenshotTargetCount = Math.min(renderedSlideCount, expectedSlides);
  for (let index = 0; index < screenshotTargetCount; index += 1) {
    const screenshotPath = path.join(outputDir, `${item.slug}-slide-${String(index + 1).padStart(2, '0')}.png`);
    await slides.nth(index).screenshot({ path: screenshotPath });
    const bytes = statSync(screenshotPath).size;
    screenshotSizes.push(bytes);
    assertCase(bytes >= 10_000, `${item.name}: slide ${index + 1} screenshot below PNG size threshold (${bytes} bytes)`, failures);
  }
  assertCase(screenshotSizes.length === expectedSlides, `${item.name}: captured ${screenshotSizes.length} screenshots, expected ${expectedSlides}`, failures);

  return {
    failures,
    summary: {
      htmlPath,
      screenshotDir: outputDir,
      visibleVisualBlocks: dom.visibleVisualBlocks,
      visibleUsabilityRails: dom.visibleUsabilityRails,
      minScreenshotBytes: screenshotSizes.length ? Math.min(...screenshotSizes) : 0,
      maxScreenshotBytes: screenshotSizes.length ? Math.max(...screenshotSizes) : 0,
      screenshotCount: screenshotSizes.length,
    },
  };
}

async function run() {
  if (!existsSync(agentPath)) {
    throw new Error(`Missing ${agentPath}. Build apps/daemon first so dist/ppt-agent.js exists.`);
  }

  const chromium = await loadChromium();
  const { createPptAgentDelivery } = await import(pathToFileURL(agentPath).href);
  if (typeof createPptAgentDelivery !== 'function') {
    throw new Error('dist/ppt-agent.js does not export createPptAgentDelivery');
  }

  const runStamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputDir = path.join(artifactRoot, runStamp);
  mkdirSync(outputDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const failures = [];
  const summaries = [];
  try {
    const page = await browser.newPage();
    for (const item of CASES) {
      const delivery = await createPptAgentDelivery({
        prompt: item.prompt,
        projectName: item.projectName,
      });
      const staticInspection = inspectDelivery(item, delivery);
      const browserInspection = await inspectBrowserRender(page, item, delivery, outputDir);
      failures.push(...staticInspection.failures, ...browserInspection.failures);
      summaries.push({
        name: item.name,
        ...staticInspection.summary,
        browser: browserInspection.summary,
      });
    }
  } finally {
    await browser.close();
  }

  if (failures.length > 0) {
    console.error(failures.join('\n'));
    console.error(JSON.stringify(summaries, null, 2));
    process.exit(1);
  }

  console.log(`ppt-agent preview screenshot smoke passed ${CASES.length}/${CASES.length} cases`);
  console.log(JSON.stringify(summaries, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
