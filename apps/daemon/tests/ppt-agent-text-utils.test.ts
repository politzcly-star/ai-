import { describe, expect, it } from 'vitest';

import { cleanText, cssFont, escapeHtml, slugify, titleCase } from '../src/ai/ppt/text-utils.js';

describe('ppt-agent text utils', () => {
  it('cleans text whitespace, braces, fallback, and truncation', () => {
    expect(cleanText('  Hello\n\t{deck} [`v1`]  ', 'Fallback', 100)).toBe('Hello deck v1');
    expect(cleanText(' { [ ` ] } ', 'Fallback Title', 100)).toBe('Fallback Title');
    expect(cleanText('  abcdef  ', 'Fallback', 4)).toBe('abcd');
  });

  it('slugifies English, Chinese, and fallback values', () => {
    expect(slugify('Hello, World! Deck', 'deck')).toBe('hello-world-deck');
    expect(slugify('淘龙 AI 平台', 'deck')).toBe('淘龙-ai-平台');
    expect(slugify('---', 'deck')).toBe('deck');
  });

  it('title cases English and trims Chinese', () => {
    expect(titleCase('hello WORLD from taolong', 'en-US')).toBe('Hello World From Taolong');
    expect(titleCase('  淘龙 AI 平台  ', 'zh-CN')).toBe('淘龙 AI 平台');
  });

  it('escapes the five HTML-sensitive characters', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });

  it('formats CSS fonts with quoting and sanitization', () => {
    expect(cssFont('Microsoft "YaHei" UI')).toBe('"Microsoft YaHei UI"');
    expect(cssFont('Aptos!@#_Display-1')).toBe('Aptos_Display-1');
  });
});
