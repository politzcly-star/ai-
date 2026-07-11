import { describe, expect, it } from 'vitest';

import { classifyIntent, detectLanguageAndOutputPolicy } from '../src/ai/ppt/intent.js';
import {
  clampSlideCount,
  detectScenario,
  parseSlideCount,
} from '../src/ai/ppt/intent.js';

describe('ppt-agent intent helpers', () => {
  it('classifies PPT intent in English and Chinese prompts', () => {
    expect(classifyIntent('Create a slide deck for Taolong AI.').isPpt).toBe(true);
    expect(classifyIntent('请做一份课件，主题是 AI 工具').isPpt).toBe(true);
    expect(classifyIntent('Tell me a short story.').isPpt).toBe(false);
  });

  it('detects default input and PPT language from Chinese or English input', () => {
    expect(detectLanguageAndOutputPolicy('请生成一个产品介绍 PPT').pptLanguage).toBe('zh-CN');
    expect(detectLanguageAndOutputPolicy('Create a product deck for Taolong AI.').pptLanguage).toBe('en-US');
  });

  it('honors explicit English or Chinese PPT output language', () => {
    expect(detectLanguageAndOutputPolicy('帮我做一个 8 页产品介绍 PPT，PPT content in English.').pptLanguage).toBe('en-US');
    expect(detectLanguageAndOutputPolicy('Create a product deck, but write the PPT in Chinese.').pptLanguage).toBe('zh-CN');
  });

  it('parses and clamps slide counts', () => {
    expect(parseSlideCount('Create a 12 slides product deck.')).toBe(12);
    expect(parseSlideCount('Create 3 pages.')).toBe(3);
    expect(parseSlideCount('Create a product deck.')).toBeNull();
    expect(clampSlideCount(2)).toBe(4);
    expect(clampSlideCount(12.6)).toBe(13);
    expect(clampSlideCount(30)).toBe(20);
  });

  it('detects representative deck scenarios', () => {
    expect(detectScenario('Create a healthcare solution deck for a hospital workflow.')).toBe('healthcare');
    expect(detectScenario('Create a government policy platform proposal.')).toBe('government');
    expect(detectScenario('Create an event planning deck with venue and agenda.')).toBe('event');
    expect(detectScenario('Create a financial report with margin and cashflow.')).toBe('finance');
    expect(detectScenario('Create a brand strategy and visual identity deck.')).toBe('brand');
    expect(detectScenario('Create an investor pitch deck for fundraising.')).toBe('pitch');
    expect(detectScenario('Create a capability overview for our AI workflow.')).toBe('product');
  });
});
