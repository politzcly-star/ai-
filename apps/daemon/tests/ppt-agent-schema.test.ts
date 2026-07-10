import { describe, expect, it } from 'vitest';

import { templatePackFor } from '../src/ai/ppt/catalog.js';
import {
  SLIDE_SPEC_SCHEMA,
  SLIDE_TYPES,
  isDarkTheme,
  isHex,
  isScenario,
  isTheme,
  validateSlideSpec,
} from '../src/ai/ppt/schema.js';
import type { SlideSpec } from '../src/ai/ppt/types.js';

const EXPECTED_SLIDE_TYPES = [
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

function minimalSpec(): SlideSpec {
  return {
    title: 'Taolong AI pitch',
    language: 'en-US',
    scenario: 'pitch',
    templatePack: templatePackFor('pitch', 'en-US'),
    theme: {
      id: 'investor-dark',
      style: 'investor dark',
      primaryColor: 'F97316',
      accentColor: 'FED7AA',
      backgroundColor: '111827',
      textColor: 'F8FAFC',
      fontFamily: 'Aptos',
    },
    slides: [
      { type: 'cover', title: 'Open' },
      { type: 'agenda', title: 'Agenda', bullets: ['Market'] },
      { type: 'content', title: 'Core story' },
      { type: 'closing', title: 'Close' },
    ],
  };
}

function cloneSpec(spec: SlideSpec): SlideSpec {
  return structuredClone(spec);
}

describe('ppt-agent schema', () => {
  it('keeps the full slide type list wired into the schema', () => {
    expect(SLIDE_TYPES).toEqual(EXPECTED_SLIDE_TYPES);
    expect(SLIDE_SPEC_SCHEMA.properties.slides.items.properties.type.enum).toBe(SLIDE_TYPES);
    expect(SLIDE_SPEC_SCHEMA.properties.templatePack.properties.preferredTypes.items.enum).toBe(SLIDE_TYPES);
  });

  it('recognizes scenarios, themes, dark themes, and hex colors', () => {
    expect(isScenario('pitch')).toBe(true);
    expect(isScenario('education')).toBe(false);
    expect(isScenario(null)).toBe(false);

    expect(isTheme('investor-dark')).toBe(true);
    expect(isTheme('unknown-theme')).toBe(false);

    expect(isDarkTheme('investor-dark')).toBe(true);
    expect(isDarkTheme('minimal-orange')).toBe(false);

    expect(isHex('F97316')).toBe(true);
    expect(isHex('f97316')).toBe(true);
    expect(isHex('#F97316')).toBe(false);
    expect(isHex('F9731')).toBe(false);
  });

  it('accepts a legal minimal slide spec', () => {
    expect(() => validateSlideSpec(minimalSpec())).not.toThrow();
  });

  it('throws the original error text for an invalid scenario', () => {
    const spec = cloneSpec(minimalSpec());
    spec.scenario = 'education' as SlideSpec['scenario'];

    expect(() => validateSlideSpec(spec)).toThrow('SlideSpec scenario is invalid');
  });

  it('throws the original error text for invalid theme colors', () => {
    const spec = cloneSpec(minimalSpec());
    spec.theme.primaryColor = '#F97316';

    expect(() => validateSlideSpec(spec)).toThrow('SlideSpec theme colors must be hex RGB');
  });

  it('throws the original error text for an invalid slide type', () => {
    const spec = cloneSpec(minimalSpec());
    spec.slides[1]!.type = 'hero' as SlideSpec['slides'][number]['type'];

    expect(() => validateSlideSpec(spec)).toThrow('Slide 2 type is invalid');
  });

  it('throws the original error text for an empty bullet', () => {
    const spec = cloneSpec(minimalSpec());
    spec.slides[1]!.bullets = [''];

    expect(() => validateSlideSpec(spec)).toThrow('Slide 2 has an empty bullet');
  });
});
