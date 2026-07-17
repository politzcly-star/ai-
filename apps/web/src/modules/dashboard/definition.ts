import type { ProjectMetadata } from '../../types';

export const DASHBOARD_LABEL = '\u4eea\u8868\u76d8 Beta';
export const DASHBOARD_TITLE = '\u521b\u5efa\u4f7f\u7528\u6a21\u62df\u6570\u636e\u7684\u53ef\u4ea4\u4e92\u4eea\u8868\u76d8';
export const DASHBOARD_BRIEF_LABEL = '\u9700\u6c42\u63cf\u8ff0';
export const DASHBOARD_BRIEF_PLACEHOLDER = '\u4f8b\u5982\uff1a\u5c55\u793a\u672c\u5b63\u5ea6\u9500\u552e\u8d8b\u52bf\u3001\u6e20\u9053\u5360\u6bd4\u548c\u533a\u57df\u8868\u73b0';

export function dashboardMetadata(brief: string): ProjectMetadata {
  return { kind: 'dashboard', dashboardBrief: brief.trim() };
}
