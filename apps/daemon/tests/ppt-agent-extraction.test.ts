import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import { templatePackFor } from '../src/ai/ppt/catalog.js';
import { visualCheck } from '../src/ai/ppt/delivery-check.js';
import { detectLanguageAndOutputPolicy } from '../src/ai/ppt/intent.js';
import { finalResponse } from '../src/ai/ppt/response-message.js';
import { chooseTheme } from '../src/ai/ppt/theme-title.js';
import { normalizeTheme } from '../src/ai/ppt/theme-normalize.js';
import type { PptAgentDelivery, SlideSpec, SlideType } from '../src/ai/ppt/types.js';

const baseChecks: PptAgentDelivery['checks'] = {
  slideCount: 10,
  layoutVariety: 7,
  designComplexity: 25,
  visualPolishScore: 90,
  visualRichnessScore: 90,
  visualUsabilityScore: 90,
  templateFitScore: 90,
  narrativeQualityScore: 90,
  contentDensityScore: 90,
  scenarioFitScore: 90,
  visualSignatureScore: 90,
  previewVisualBlocks: 5,
  duplicateTitleCount: 0,
  genericPlaceholderCount: 0,
  slidesWithSpeakerNotes: 10,
  structuredVisualSlides: 5,
  pptxBytes: 20000,
  previewBytes: 5000,
};

const slideTypes: SlideType[] = ['cover', 'agenda', 'content', 'closing'];

function makeSpec(titles: string[], bulletOverride?: string): SlideSpec {
  return {
    title: 'Focused extraction deck',
    language: 'en-US',
    scenario: 'product',
    templatePack: templatePackFor('product', 'en-US'),
    theme: chooseTheme('minimal', 'product', 'en-US'),
    slides: slideTypes.map((type, index) => ({
      type,
      title: titles[index] ?? `Slide ${index + 1} proves product delivery`,
      bullets: [bulletOverride ?? 'Specific product delivery evidence with measurable owner action.'],
      speakerNotes: 'Presenter note explains why this page advances the deck.',
    })),
  };
}

async function fakePptx(slideCount: number): Promise<Buffer> {
  const zip = new JSZip();
  for (let index = 1; index <= slideCount; index += 1) {
    zip.file(`ppt/slides/slide${index}.xml`, `<p:sld><p:cSld><p:name>Slide ${index}</p:name></p:cSld></p:sld>`);
  }
  zip.file('ppt/filler.txt', 'x'.repeat(15000));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' });
}

function previewFor(spec: SlideSpec): string {
  return spec.slides.map((slide) => `<section class="slide ${slide.type}" data-layout="${slide.type}"></section>`).join('');
}

describe('ppt-agent extracted helpers', () => {
  it('formats final responses in English and Chinese without changing delivery language notes', () => {
    const enSpec = makeSpec(['One', 'Two', 'Three', 'Four']);
    const zhSpec: SlideSpec = {
      ...enSpec,
      language: 'zh-CN',
    };

    expect(finalResponse(
      enSpec,
      detectLanguageAndOutputPolicy('Create a 10-slide deck for Taolong AI.'),
      baseChecks,
      true,
    )).toContain('Done. I generated a 10-slide model-planned PowerPoint deck');
    expect(finalResponse(
      zhSpec,
      detectLanguageAndOutputPolicy('\u5e2e\u6211\u505a\u4e00\u4e2a 10 \u9875 PPT'),
      baseChecks,
      false,
    )).toContain('\u5df2\u4f7f\u7528\u7ed3\u6784\u5316\u515c\u5e95\u7f16\u6392\uff0c\u751f\u6210 10 \u9875 PPT');
    expect(finalResponse(
      enSpec,
      detectLanguageAndOutputPolicy('\u5e2e\u6211\u505a PPT\uff0cPPT \u5185\u5bb9\u7528\u82f1\u6587\u3002'),
      baseChecks,
      false,
    )).toContain('PPT \u5185\u5bb9\u4e3a\u82f1\u6587');
  });

  it('fails visualCheck when slide titles are duplicated', async () => {
    const spec = makeSpec([
      'Product delivery proof is now visible',
      'Product delivery proof is now visible',
      'Workflow evidence supports adoption',
      'Pilot commitment closes the story',
    ]);

    await expect(visualCheck(spec, await fakePptx(spec.slides.length), previewFor(spec)))
      .rejects.toThrow('duplicate slide titles');
  });

  it('fails visualCheck when generic placeholder text appears', async () => {
    const spec = makeSpec([
      'Product delivery proof is now visible',
      'Workflow evidence supports adoption',
      'Customer rollout has named owners',
      'Pilot commitment closes the story',
    ], 'Placeholder');

    await expect(visualCheck(spec, await fakePptx(spec.slides.length), previewFor(spec)))
      .rejects.toThrow('generic placeholder text detected');
  });

  it('normalizes invalid model themes back to the selected base theme and hex fallbacks', () => {
    const baseTheme = chooseTheme('minimal', 'product', 'en-US');
    const theme = normalizeTheme({
      id: 'not-a-theme',
      style: '  Custom {product} style  ',
      primaryColor: 'not-hex',
      accentColor: '#0f766e',
      backgroundColor: 'also-bad',
      textColor: '#ffffff',
      fontFamily: '  Aptos Display  ',
    }, {
      scenario: 'product',
      theme: baseTheme,
      policy: { pptLanguage: 'en-US' },
    });

    expect(theme.id).toBe(baseTheme.id);
    expect(theme.style).toBe('Custom product style');
    expect(theme.primaryColor).toBe(baseTheme.primaryColor);
    expect(theme.accentColor).toBe('0F766E');
    expect(theme.backgroundColor).toBe(baseTheme.backgroundColor);
    expect(theme.textColor).toBe('FFFFFF');
    expect(theme.fontFamily).toBe('Aptos Display');
  });
});
