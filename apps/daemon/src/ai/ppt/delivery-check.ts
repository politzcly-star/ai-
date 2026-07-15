import JSZip from 'jszip';

import { isGenericPlaceholder } from './blueprint-repair.js';
import {
  countPreviewVisualBlocks,
  scoreContentDensity,
  scoreNarrativeQuality,
  scoreScenarioFit,
  scoreTemplateFit,
  scoreVisualPolish,
  scoreVisualRichness,
  scoreVisualSignature,
  scoreVisualUsability,
} from './quality.js';
import type { PptAgentDelivery, SlideSpec } from './types.js';

export type PptDeliveryChecks = PptAgentDelivery['checks'];

export async function visualCheck(spec: SlideSpec, pptxBuffer: Buffer, previewHtml: string): Promise<PptDeliveryChecks> {
  if (pptxBuffer.length < 12000) throw new Error('PPTX quality check failed: file is unexpectedly small');
  const compiledVisualSystem = spec.visualSystemId === 'clean-geometric' || spec.visualSystemId === 'executive-editorial';
  if (!(previewHtml.includes('<section class="slide') || (compiledVisualSystem && previewHtml.includes('<section class="r11-slide')))) throw new Error('Preview quality check failed: no slides rendered');
  if (!(previewHtml.includes('data-layout=') || (compiledVisualSystem && (previewHtml.includes('data-blueprint=') || previewHtml.includes('data-role='))))) throw new Error('Preview quality check failed: slide layout markers missing');
  const zip = await JSZip.loadAsync(pptxBuffer);
  const slideCount = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name)).length;
  if (slideCount !== spec.slides.length) throw new Error('PPTX quality check failed: slide count mismatch');
  const layoutVariety = new Set(spec.slides.map((slide) => slide.type)).size;
  if (spec.slides.length >= 8 && layoutVariety < 6) throw new Error('PPTX quality check failed: layout variety too low');
  const titles = spec.slides.map((slide) => slide.title.trim().toLocaleLowerCase()).filter(Boolean);
  const duplicateTitleCount = titles.length - new Set(titles).size;
  if (duplicateTitleCount > 0) throw new Error('PPTX quality check failed: duplicate slide titles');
  const genericPlaceholderCount = spec.slides.reduce((sum, slide) => {
    const values = [slide.title, slide.subtitle ?? '', ...(slide.bullets ?? []), slide.visualIntent ?? ''];
    return sum + values.filter((value) => isGenericPlaceholder(value)).length;
  }, 0);
  if (genericPlaceholderCount > 0) throw new Error('PPTX quality check failed: generic placeholder text detected');
  const slidesWithSpeakerNotes = spec.slides.filter((slide) => Boolean(slide.speakerNotes?.trim())).length;
  if (slidesWithSpeakerNotes / spec.slides.length < 0.8) throw new Error('PPTX quality check failed: speaker notes coverage too low');
  const structuredVisualSlides = spec.slides.filter((slide) => ['chart', 'big-number', 'comparison', 'timeline', 'matrix', 'process', 'case-study', 'roadmap'].includes(slide.type)).length;
  if (spec.slides.length >= 8 && structuredVisualSlides < 4) throw new Error('PPTX quality check failed: not enough structured visual slides');
  const previewVisualBlocks = compiledVisualSystem
    ? (previewHtml.match(/data-(?:blueprint|role)=/g) ?? []).length
    : countPreviewVisualBlocks(previewHtml);
  if (spec.slides.length >= 8 && previewVisualBlocks < 4) throw new Error('Preview quality check failed: not enough visual blocks');
  const contentDensityScore = scoreContentDensity(spec);
  if (spec.slides.length >= 8 && contentDensityScore < 72) throw new Error('PPTX quality check failed: content density too low');
  const scenarioFitScore = scoreScenarioFit(spec);
  if (spec.slides.length >= 8 && scenarioFitScore < 68) throw new Error('PPTX quality check failed: scenario fit too low');
  const visualSignatureScore = scoreVisualSignature(spec, previewHtml, previewVisualBlocks);
  if (spec.slides.length >= 8 && visualSignatureScore < 75) throw new Error('PPTX quality check failed: visual signature too weak');
  const visualPolishScore = scoreVisualPolish(spec, previewHtml, previewVisualBlocks);
  if (spec.slides.length >= 8 && visualPolishScore < 82) throw new Error('PPTX quality check failed: visual polish too weak');
  const visualRichnessScore = scoreVisualRichness(spec, previewHtml);
  if (spec.slides.length >= 8 && visualRichnessScore < 82) throw new Error('Preview quality check failed: visual richness too weak');
  const visualUsabilityScore = scoreVisualUsability(spec, previewHtml);
  if (spec.slides.length >= 8 && visualUsabilityScore < 84) throw new Error('Preview quality check failed: visual usability too weak');
  const templateFitScore = scoreTemplateFit(spec, previewHtml);
  if (spec.slides.length >= 8 && templateFitScore < 78) throw new Error('PPTX quality check failed: template fit too weak');
  const narrativeQualityScore = scoreNarrativeQuality(spec, previewHtml);
  if (spec.slides.length >= 8 && narrativeQualityScore < 78) throw new Error('PPTX quality check failed: narrative quality too weak');
  const designComplexity = layoutVariety * 2 + structuredVisualSlides + Math.min(slidesWithSpeakerNotes, spec.slides.length);
  if (spec.slides.length >= 8 && designComplexity < 24) throw new Error('PPTX quality check failed: design complexity too low');
  const previewBytes = Buffer.byteLength(previewHtml, 'utf8');
  return {
    slideCount,
    layoutVariety,
    designComplexity,
    visualPolishScore,
    visualRichnessScore,
    visualUsabilityScore,
    templateFitScore,
    narrativeQualityScore,
    contentDensityScore,
    scenarioFitScore,
    visualSignatureScore,
    previewVisualBlocks,
    duplicateTitleCount,
    genericPlaceholderCount,
    slidesWithSpeakerNotes,
    structuredVisualSlides,
    pptxBytes: pptxBuffer.length,
    previewBytes,
  };
}
