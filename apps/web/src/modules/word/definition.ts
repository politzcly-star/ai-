import type { ProjectMetadata } from '../../types';

// Keep the source ASCII-only: this repository has a history of code-page
// damage in UI strings, while the escaped values render as normal Chinese.
export const WORD_LABEL = 'Word \u6587\u6863';
export const WORD_TITLE = '\u65b0\u5efa Word \u6587\u6863';
export const WORD_REQUIREMENT_LABEL = '\u9700\u6c42\u63cf\u8ff0';
export const WORD_REQUIREMENT_PLACEHOLDER = '\u4f8b\u5982\uff1a\u4e3a\u56e2\u961f\u7f16\u5199\u4e00\u4efd\u4ea7\u54c1\u4e0a\u7ebf\u8bf4\u660e\uff0c\u5305\u542b\u80cc\u666f\u3001\u76ee\u6807\u548c\u4e0b\u4e00\u6b65\u884c\u52a8';
export const WORD_STYLE_LABEL = '\u6587\u6863\u6837\u5f0f';

export function wordMetadata(requirement: string, styleId: 'business-brief' | 'formal-report' = 'business-brief'): ProjectMetadata {
  return { kind: 'word', wordRequirement: requirement.trim(), wordStyleId: styleId };
}
