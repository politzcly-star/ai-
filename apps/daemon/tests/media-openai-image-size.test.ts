import { describe, expect, it } from 'vitest';

import { openaiSizeFor } from '../src/media.js';

describe('GPT Image explicit size tiers', () => {
  it('maps 1K, 2K, and 4K to concrete pixels while preserving aspect', () => {
    expect(openaiSizeFor('gpt-image-2', '1:1', '1K')).toBe('1024x1024');
    expect(openaiSizeFor('gpt-image-2', '16:9', '2K')).toBe('2048x1152');
    expect(openaiSizeFor('gpt-image-2', '9:16', '4K')).toBe('2304x4096');
    expect(openaiSizeFor('gpt-image-2', '4:3', '4K')).toBe('4096x3072');
  });

  it('preserves the legacy aspect-derived size when no tier is supplied', () => {
    expect(openaiSizeFor('gpt-image-2', '1:1')).toBe('1024x1024');
    expect(openaiSizeFor('gpt-image-2', '16:9')).toBe('1792x1024');
  });
});
