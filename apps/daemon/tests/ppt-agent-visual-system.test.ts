import { describe, expect, it } from 'vitest';

import { visualSystemFor } from '../src/ai/ppt/visual-system.js';
import type { DeckScenario } from '../src/ai/ppt/types.js';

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

const COLOR_FIELDS = ['primary', 'accent', 'background', 'surface', 'text', 'dark', 'line', 'muted'] as const;

describe('ppt-agent visual system', () => {
  it('returns six-digit hex colors for every scenario', () => {
    for (const scenario of SCENARIOS) {
      const visual = visualSystemFor(scenario, 'zh-CN');

      for (const field of COLOR_FIELDS) {
        expect(visual[field]).toMatch(/^[0-9A-F]{6}$/i);
      }
    }
  });

  it('uses different localized style labels for Chinese and English', () => {
    for (const scenario of SCENARIOS) {
      expect(visualSystemFor(scenario, 'zh-CN').styleZh).not.toBe(visualSystemFor(scenario, 'en-US').styleZh);
    }
  });

  it('preserves distinct primary colors for finance, healthcare, and event scenarios', () => {
    expect(visualSystemFor('finance', 'zh-CN').primary).toBe('0F766E');
    expect(visualSystemFor('healthcare', 'zh-CN').primary).toBe('2563EB');
    expect(visualSystemFor('event', 'zh-CN').primary).toBe('E11D48');
  });
});
