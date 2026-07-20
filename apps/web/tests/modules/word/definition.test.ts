import { describe, expect, it } from 'vitest';
import { wordMetadata } from '../../../src/modules/word/definition';

describe('Word project definition', () => {
  it('persists the trimmed requirement under the Word project type', () => {
    expect(wordMetadata('  Prepare a launch brief  ')).toEqual({
      kind: 'word',
      wordRequirement: 'Prepare a launch brief',
      wordStyleId: 'business-brief',
    });
  });
});
