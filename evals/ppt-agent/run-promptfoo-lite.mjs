import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPptAgentDelivery } from '../../apps/daemon/dist/ppt-agent.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, 'promptfoo.yaml');

function parseCases(raw) {
  const cases = [];
  const chunks = raw.split(/\n\s*-\s+vars:\s*\n/g).slice(1);
  for (const chunk of chunks) {
    const prompt = chunk.match(/prompt:\s+"([^"]+)"/)?.[1];
    const expectedLanguage = chunk.match(/expectedLanguage:\s+([A-Za-z-]+)/)?.[1];
    const expectedSlides = Number(chunk.match(/expectedSlides:\s+(\d+)/)?.[1]);
    if (prompt && expectedLanguage && Number.isFinite(expectedSlides)) {
      cases.push({ prompt, expectedLanguage, expectedSlides });
    }
  }
  return cases;
}

async function run() {
  const config = readFileSync(configPath, 'utf8');
  const cases = parseCases(config);
  if (cases.length === 0) throw new Error('No promptfoo cases found');
  const failures = [];
  for (const item of cases) {
    const result = await createPptAgentDelivery({ prompt: item.prompt, projectName: 'Taolong AI' });
    const actualSlides = result.spec.slides.length;
    if (result.spec.language !== item.expectedLanguage) {
      failures.push(`${item.prompt}: expected language ${item.expectedLanguage}, got ${result.spec.language}`);
    }
    if (actualSlides !== item.expectedSlides) {
      failures.push(`${item.prompt}: expected ${item.expectedSlides} slides, got ${actualSlides}`);
    }
    if (result.pptxBuffer.length < 12000) {
      failures.push(`${item.prompt}: pptx below size threshold`);
    }
    if (actualSlides >= 8 && result.checks.layoutVariety < 6) {
      failures.push(`${item.prompt}: layout variety too low (${result.checks.layoutVariety})`);
    }
    if (actualSlides >= 8 && result.checks.designComplexity < 24) {
      failures.push(`${item.prompt}: design complexity too low (${result.checks.designComplexity})`);
    }
    if (actualSlides >= 8 && result.checks.previewVisualBlocks < 4) {
      failures.push(`${item.prompt}: preview visual blocks too low (${result.checks.previewVisualBlocks})`);
    }
    if (actualSlides >= 8 && result.checks.visualPolishScore < 82) {
      failures.push(`${item.prompt}: visual polish too weak (${result.checks.visualPolishScore})`);
    }
    if (actualSlides >= 8 && result.checks.visualRichnessScore < 82) {
      failures.push(`${item.prompt}: visual richness too weak (${result.checks.visualRichnessScore})`);
    }
    if (actualSlides >= 8 && result.checks.templateFitScore < 78) {
      failures.push(`${item.prompt}: template fit too weak (${result.checks.templateFitScore})`);
    }
    if (actualSlides >= 8 && result.checks.narrativeQualityScore < 78) {
      failures.push(`${item.prompt}: narrative quality too weak (${result.checks.narrativeQualityScore})`);
    }
    if (actualSlides >= 8 && result.checks.contentDensityScore < 72) {
      failures.push(`${item.prompt}: content density too low (${result.checks.contentDensityScore})`);
    }
    if (actualSlides >= 8 && result.checks.scenarioFitScore < 68) {
      failures.push(`${item.prompt}: scenario fit too low (${result.checks.scenarioFitScore})`);
    }
    if (actualSlides >= 8 && result.checks.visualSignatureScore < 75) {
      failures.push(`${item.prompt}: visual signature too weak (${result.checks.visualSignatureScore})`);
    }
    if (result.checks.genericPlaceholderCount > 0) {
      failures.push(`${item.prompt}: generic placeholder text detected`);
    }
    if (result.checks.duplicateTitleCount > 0) {
      failures.push(`${item.prompt}: duplicate slide titles detected`);
    }
    if (actualSlides >= 8 && result.checks.slidesWithSpeakerNotes / actualSlides < 0.8) {
      failures.push(`${item.prompt}: speaker notes coverage too low`);
    }
    if (!result.previewHtml.includes('data-layout=')) {
      failures.push(`${item.prompt}: preview layout markers missing`);
    }
    if (actualSlides >= 8 && !result.previewHtml.includes('data-template-pack=')) {
      failures.push(`${item.prompt}: preview template-pack markers missing`);
    }
    if (actualSlides >= 8 && !result.previewHtml.includes('data-template-polish="phase110"')) {
      failures.push(`${item.prompt}: preview phase110 template polish markers missing`);
    }
    if (actualSlides >= 8 && !result.previewHtml.includes('data-content-phase="phase111"')) {
      failures.push(`${item.prompt}: preview phase111 content markers missing`);
    }
    if (/^[\[{]/.test(result.message.trim())) {
      failures.push(`${item.prompt}: response looks like JSON noise`);
    }
  }
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    process.exit(1);
  }
  console.log(`ppt-agent promptfoo-lite passed ${cases.length}/${cases.length} cases`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}

export default async function promptfooProvider(prompt, context) {
  const expectedLanguage = context?.vars?.expectedLanguage;
  const expectedSlides = Number(context?.vars?.expectedSlides ?? 10);
  const result = await createPptAgentDelivery({ prompt, projectName: 'Taolong AI' });
  const pass =
    result.spec.language === expectedLanguage &&
    result.spec.slides.length === expectedSlides &&
    (result.spec.slides.length < 8 || (
      result.checks.layoutVariety >= 6 &&
      result.checks.designComplexity >= 24 &&
      result.checks.previewVisualBlocks >= 4 &&
      result.checks.visualPolishScore >= 82 &&
      result.checks.visualRichnessScore >= 82 &&
      result.checks.templateFitScore >= 78 &&
      result.checks.narrativeQualityScore >= 78 &&
      result.checks.contentDensityScore >= 72 &&
      result.checks.scenarioFitScore >= 68 &&
      result.checks.visualSignatureScore >= 75 &&
      result.checks.genericPlaceholderCount === 0 &&
      result.checks.duplicateTitleCount === 0 &&
      result.checks.slidesWithSpeakerNotes / result.spec.slides.length >= 0.8
    ));
  return {
    output: result.message,
    pass,
    score: pass ? 1 : 0,
    metadata: {
      language: result.spec.language,
      slideCount: result.spec.slides.length,
      layoutVariety: result.checks.layoutVariety,
      designComplexity: result.checks.designComplexity,
      visualPolishScore: result.checks.visualPolishScore,
      visualRichnessScore: result.checks.visualRichnessScore,
      templateFitScore: result.checks.templateFitScore,
      narrativeQualityScore: result.checks.narrativeQualityScore,
      previewVisualBlocks: result.checks.previewVisualBlocks,
      contentDensityScore: result.checks.contentDensityScore,
      scenarioFitScore: result.checks.scenarioFitScore,
      visualSignatureScore: result.checks.visualSignatureScore,
      structuredVisualSlides: result.checks.structuredVisualSlides,
      slidesWithSpeakerNotes: result.checks.slidesWithSpeakerNotes,
      genericPlaceholderCount: result.checks.genericPlaceholderCount,
      duplicateTitleCount: result.checks.duplicateTitleCount,
      modelEnhanced: result.modelEnhanced,
      pptxBytes: result.pptxBuffer.length,
    },
  };
}
