import { describe, expect, it } from 'vitest';

import {
  chooseTheme,
  cleanDeckTitlePhrase,
  conciseScenarioTitle,
  deriveTitle,
} from '../src/ai/ppt/theme-title.js';
import { visualSystemFor } from '../src/ai/ppt/visual-system.js';
import type { DeckScenario } from '../src/ai/ppt/types.js';

describe('ppt-agent theme/title helpers', () => {
  it.each([
    ['training prompt', 'Create a training course deck', 'training', 'education-fresh'],
    ['government prompt', 'Create a government proposal deck', 'government', 'enterprise-stable'],
    ['healthcare prompt', 'Create a healthcare solution deck', 'healthcare', 'enterprise-stable'],
    ['launch prompt', 'Create a launch show deck', 'launch', 'launch-show'],
    ['minimal prompt', 'Create a minimal product deck', 'product', 'minimal-orange'],
    ['dark prompt', 'Create a dark investor deck', 'pitch', 'investor-dark'],
    ['pitch default', 'Create a pitch deck for Taolong AI', 'pitch', 'tech-orange-dark'],
  ] as Array<[string, string, DeckScenario, string]>)(
    'chooses %s theme id and scenario visual colors',
    (_name, prompt, scenario, expectedId) => {
      const theme = chooseTheme(prompt, scenario, 'en-US');
      const visual = visualSystemFor(scenario, 'en-US');

      expect(theme.id).toBe(expectedId);
      expect(theme.primaryColor).toBe(visual.primary);
      expect(theme.accentColor).toBe(visual.accent);
      expect(theme.backgroundColor).toBe(visual.background);
      expect(theme.textColor).toBe(visual.text);
      expect(theme.style).toBe(visual.styleEn);
      expect(theme.fontFamily).toBe('Aptos');
    },
  );

  it('cleans prompt boilerplate while preserving English spacing', () => {
    expect(cleanDeckTitlePhrase(
      'Please create 12 slides PowerPoint deck for Taolong AI product launch, orange brand color. Style: modern',
      'en-US',
    )).toBe('for Taolong AI product launch');
  });

  it('cleans prompt boilerplate and removes Chinese spaces', () => {
    expect(cleanDeckTitlePhrase(
      '\u5e2e\u6211\u505a\u4e00\u4e2a 10 \u9875 \u6dd8\u9f99 AI \u5e73\u53f0 \u878d\u8d44\u8def\u6f14 PPT\uff0c\u98ce\u683c\uff1a\u6a59\u8272\u54c1\u724c\u98ce\u683c\uff0c\u5185\u5bb9\u7528\u4e2d\u6587',
      'zh-CN',
    )).toBe('\u6dd8\u9f99AI\u5e73\u53f0\u878d\u8d44\u8def\u6f14');
  });

  it('derives concise Chinese scenario titles', () => {
    expect(conciseScenarioTitle('\u6dd8\u9f99AI\u5e73\u53f0\u878d\u8d44\u8def\u6f14', 'zh-CN', '\u6dd8\u9f99 AI', 'pitch')).toBe('\u6dd8\u9f99AI\u5e73\u53f0\u878d\u8d44\u8def\u6f14');
    expect(conciseScenarioTitle('\u4e0b\u534a\u5e74\u7ecf\u8425\u590d\u76d8', 'zh-CN', '\u6dd8\u9f99 AI', 'annual')).toBe('\u7ecf\u8425\u603b\u7ed3\u4e0e\u589e\u957f\u8ba1\u5212');
    expect(conciseScenarioTitle('\u65b0\u54c1\u53d1\u5e03\u4f1a', 'zh-CN', '\u6dd8\u9f99 AI', 'launch')).toBe('\u6dd8\u9f99AI\u4ea7\u54c1\u53d1\u5e03\u4f1a');
    expect(conciseScenarioTitle('\u7ebf\u4e0b\u4f53\u9a8c\u65e5\u6d3b\u52a8', 'zh-CN', '\u6dd8\u9f99 AI', 'event')).toBe('\u6dd8\u9f99AI\u6d3b\u52a8\u7b56\u5212\u65b9\u6848');
    expect(conciseScenarioTitle('\u54c1\u724c\u89c6\u89c9\u5347\u7ea7', 'zh-CN', '\u6dd8\u9f99 AI', 'brand')).toBe('\u6dd8\u9f99AI\u54c1\u724c\u5347\u7ea7\u65b9\u6848');
  });

  it('uses bracketed or quoted titles before deriving from prompts', () => {
    expect(deriveTitle(
      '\u8bf7\u751f\u6210\u300a\u6dd8\u9f99 AI \u5e73\u53f0\u589e\u957f\u8def\u6f14\u300b10 \u9875 PPT',
      'zh-CN',
      '\u6dd8\u9f99 AI',
      'pitch',
    )).toBe('\u6dd8\u9f99AI\u5e73\u53f0\u589e\u957f\u8def\u6f14');

    expect(deriveTitle(
      'Create "Taolong AI Growth Pitch" as a 10-slide pitch deck',
      'en-US',
      'Taolong AI',
      'pitch',
    )).toBe('Taolong Ai Growth Pitch');
  });

  it('falls back to project name and deck type for short inputs', () => {
    expect(deriveTitle('PPT', 'zh-CN', '\u6dd8\u9f99 AI', 'product')).toBe('\u6dd8\u9f99 AI \u6f14\u793a\u6587\u7a3f');
    expect(deriveTitle('deck', 'en-US', 'Taolong AI', 'pitch')).toBe('Taolong AI Investor Pitch Deck');
  });
});
