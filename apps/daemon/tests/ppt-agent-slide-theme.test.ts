import { describe, expect, it } from 'vitest';

import { isDarkSlide, themedSpecForSlide } from '../src/ai/ppt/slide-theme.js';
import { visualSystemFor } from '../src/ai/ppt/visual-system.js';
import type { DeckScenario, PptLanguage, SlideSpec } from '../src/ai/ppt/types.js';

function baseSpec(scenario: DeckScenario = 'product', language: PptLanguage = 'en-US'): SlideSpec {
  return {
    title: 'Test deck',
    language,
    scenario,
    templatePack: {
      id: 'product-system',
      name: 'Product system',
      rhythm: 'steady',
      proofPattern: 'workflow proof',
      preferredTypes: ['cover', 'content', 'closing'],
    },
    theme: {
      id: 'minimal-orange',
      style: 'old style',
      primaryColor: '000000',
      accentColor: '111111',
      backgroundColor: '222222',
      textColor: '333333',
      fontFamily: 'Aptos',
    },
    slides: [],
  };
}

describe('ppt-agent slide theme helpers', () => {
  it('marks event big-number slides as dark', () => {
    expect(isDarkSlide(baseSpec('event'), 'big-number', 1)).toBe(true);
  });

  it('preserves pitch modulo dark slide behavior', () => {
    const spec = baseSpec('pitch');

    expect(isDarkSlide(spec, 'content', 4)).toBe(true);
    expect(isDarkSlide(spec, 'content', 5)).toBe(false);
  });

  it('preserves launch modulo dark slide behavior', () => {
    const spec = baseSpec('launch');

    expect(isDarkSlide(spec, 'content', 3)).toBe(true);
    expect(isDarkSlide(spec, 'content', 4)).toBe(false);
  });

  it('keeps product content slides non-dark by default', () => {
    expect(isDarkSlide(baseSpec('product'), 'content', 1)).toBe(false);
  });

  it('uses visual system colors for dark slide theme fields', () => {
    const spec = baseSpec('event', 'en-US');
    const visual = visualSystemFor(spec.scenario, spec.language);
    const themed = themedSpecForSlide(spec, true);

    expect(themed.theme.style).toBe(visual.styleEn);
    expect(themed.theme.primaryColor).toBe(visual.primary);
    expect(themed.theme.accentColor).toBe(visual.accent);
    expect(themed.theme.backgroundColor).toBe(visual.background);
    expect(themed.theme.textColor).toBe(visual.dark);
  });
});
