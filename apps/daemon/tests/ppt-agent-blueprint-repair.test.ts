import { describe, expect, it } from 'vitest';

import { templatePackFor } from '../src/ai/ppt/catalog.js';
import {
  createDeterministicSlideSpec,
  fitSlideCount,
  isGenericPlaceholder,
  repairSlideSpec,
} from '../src/ai/ppt/blueprint-repair.js';
import type { PptBlueprintRequirements } from '../src/ai/ppt/blueprint-repair.js';
import type { DeckScenario, PptLanguage, SlideSpec, SlideSpecSlide } from '../src/ai/ppt/types.js';

function requirements(overrides: Partial<PptBlueprintRequirements> = {}): PptBlueprintRequirements {
  const language: PptLanguage = overrides.policy?.pptLanguage ?? 'en-US';
  const scenario: DeckScenario = overrides.scenario ?? 'pitch';
  return {
    prompt: 'Create a Taolong AI investor pitch deck',
    policy: { pptLanguage: language },
    count: 10,
    title: 'Taolong AI investor pitch',
    scenario,
    theme: {
      id: 'tech-orange-dark',
      style: 'tech orange dark',
      primaryColor: 'F97316',
      accentColor: 'FED7AA',
      backgroundColor: '111827',
      textColor: 'F8FAFC',
      fontFamily: 'Aptos',
    },
    templatePack: templatePackFor(scenario, language),
    ...overrides,
  };
}

describe('ppt blueprint repair helpers', () => {
  it('truncates and supplements slide counts while keeping cover and closing at the ends', () => {
    const req = requirements({ count: 3 });
    const tooMany: SlideSpecSlide[] = [
      { type: 'cover', title: 'Cover' },
      { type: 'agenda', title: 'Agenda' },
      { type: 'chart', title: 'Trend' },
      { type: 'matrix', title: 'Moat' },
      { type: 'closing', title: 'Close' },
    ];

    expect(fitSlideCount(tooMany, req).map((slide) => slide.type)).toEqual(['cover', 'agenda', 'closing']);

    const supplemented = fitSlideCount(
      [
        { type: 'cover', title: 'Cover' },
        { type: 'closing', title: 'Close' },
      ],
      requirements({ count: 5 }),
    );
    expect(supplemented).toHaveLength(5);
    expect(supplemented[0]?.type).toBe('cover');
    expect(supplemented.at(-1)?.type).toBe('closing');
    expect(supplemented.slice(1, -1).every((slide) => slide.title && slide.type !== 'cover' && slide.type !== 'closing')).toBe(true);
  });

  it('creates deterministic specs for the requested count, scenario, template, and theme', () => {
    const req = requirements({ count: 8, scenario: 'product', templatePack: templatePackFor('product', 'en-US') });

    const spec = createDeterministicSlideSpec(req);

    expect(spec.slides).toHaveLength(8);
    expect(spec.scenario).toBe('product');
    expect(spec.templatePack.id).toBe('product-system');
    expect(spec.theme.id).toBe('tech-orange-dark');
    expect(spec.slides[0]?.type).toBe('cover');
    expect(spec.slides.at(-1)?.type).toBe('closing');
  });

  it('repairs cover and closing slides, speaker notes, duplicate titles, and content strategy', () => {
    const req = requirements({ count: 4 });
    const spec: SlideSpec = {
      title: req.title,
      language: req.policy.pptLanguage,
      scenario: req.scenario,
      templatePack: req.templatePack,
      theme: req.theme,
      slides: [
        { type: 'content', title: 'placeholder', bullets: ['placeholder'] },
        { type: 'content', title: 'Reusable delivery wins', bullets: ['Reusable workflow', 'Delivery quality'] },
        { type: 'content', title: 'Reusable delivery wins', bullets: [] },
        { type: 'content', title: 'Slide', bullets: ['to be filled'] },
      ],
    };

    const repaired = repairSlideSpec(spec, req);

    expect(repaired.slides[0]?.type).toBe('cover');
    expect(repaired.slides.at(-1)?.type).toBe('closing');
    expect(repaired.slides.every((slide) => slide.speakerNotes?.trim())).toBe(true);
    expect(new Set(repaired.slides.map((slide) => slide.title.toLocaleLowerCase())).size).toBe(repaired.slides.length);
    expect(repaired.slides.every((slide) => slide.contentStrategy?.message && slide.contentStrategy.evidence && slide.contentStrategy.takeaway)).toBe(true);
  });

  it('detects English and Chinese placeholder text', () => {
    expect(isGenericPlaceholder('additional insight')).toBe(true);
    expect(isGenericPlaceholder('placeholder')).toBe(true);
    expect(isGenericPlaceholder('\u5173\u952e\u8865\u5145')).toBe(true);
    expect(isGenericPlaceholder('\u5f85\u8865\u5145')).toBe(true);
    expect(isGenericPlaceholder('Specific customer proof')).toBe(false);
  });
});
