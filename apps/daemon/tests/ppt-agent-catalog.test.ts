import { describe, expect, it } from 'vitest';

import {
  SCENARIO_PERSONAS,
  TEMPLATE_PACKS,
  compositionProfileFor,
  templatePackFor,
} from '../src/ai/ppt/catalog.js';
import type { DeckScenario, SlideType } from '../src/ai/ppt/types.js';

const SCENARIOS: DeckScenario[] = [
  'pitch',
  'annual',
  'launch',
  'training',
  'franchise',
  'product',
  'finance',
  'healthcare',
  'government',
  'event',
  'brand',
];

const SLIDE_TYPES: SlideType[] = [
  'cover',
  'agenda',
  'section',
  'content',
  'big-number',
  'chart',
  'comparison',
  'timeline',
  'matrix',
  'process',
  'case-study',
  'roadmap',
  'quote',
  'closing',
];

describe('ppt-agent catalog', () => {
  it('defines persona, template, and composition profile for every scenario', () => {
    for (const scenario of SCENARIOS) {
      expect(SCENARIO_PERSONAS[scenario]).toBeDefined();
      expect(TEMPLATE_PACKS[scenario]).toBeDefined();
      expect(compositionProfileFor(scenario)).toBeTruthy();
    }
  });

  it('localizes the pitch template pack while preserving identity and preferred types', () => {
    const zh = templatePackFor('pitch', 'zh-CN');
    const en = templatePackFor('pitch', 'en-US');

    expect(zh.name).not.toBe(en.name);
    expect(zh.rhythm).not.toBe(en.rhythm);
    expect(zh.proofPattern).not.toBe(en.proofPattern);
    expect(zh.id).toBe(en.id);
    expect(zh.preferredTypes).toEqual(en.preferredTypes);
  });

  it('keeps template pack ids unique', () => {
    const ids = SCENARIOS.map((scenario) => TEMPLATE_PACKS[scenario].id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses only legal slide types in preferred template packs', () => {
    const legalTypes = new Set(SLIDE_TYPES);

    for (const scenario of SCENARIOS) {
      expect(TEMPLATE_PACKS[scenario].preferredTypes.every((type) => legalTypes.has(type))).toBe(true);
    }
  });
});
