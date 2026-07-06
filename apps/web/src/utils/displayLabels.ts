const PROJECT_KIND_LABELS: Record<string, string> = {
  'blog-post': '\u535a\u5ba2\u6587\u7ae0',
  blog: '\u535a\u5ba2\u6587\u7ae0',
  prototype: '\u539f\u578b',
  deck: '\u5e7b\u706f\u7247',
  image: '\u56fe\u7247',
  video: '\u89c6\u9891',
  audio: '\u97f3\u9891',
  template: '\u6a21\u677f',
  other: '\u5176\u5b83',
};

const DESIGN_SYSTEM_LABELS: Record<string, string> = {
  'Neutral Modern': '\u4e2d\u6027\u73b0\u4ee3',
  'neutral-modern': '\u4e2d\u6027\u73b0\u4ee3',
  'Default': '\u9ed8\u8ba4',
};

export function displayProjectKindLabel(value: string | null | undefined): string | null {
  const key = value?.trim();
  if (!key) return null;
  return PROJECT_KIND_LABELS[key] ?? key;
}

export function displayDesignSystemTitle(value: string | null | undefined): string | null {
  const key = value?.trim();
  if (!key) return null;
  return DESIGN_SYSTEM_LABELS[key] ?? key;
}

export function displayAgentName(value: string | null | undefined): string | null {
  const key = value?.trim();
  if (!key) return null;
  return key === 'Shared AI' ? '\u5171\u4eab AI' : key;
}
