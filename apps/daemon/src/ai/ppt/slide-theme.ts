import type { SlideSpec, SlideType } from './types.js';
import { visualSystemFor } from './visual-system.js';

export function themedSpecForSlide(spec: SlideSpec, dark: boolean): SlideSpec {
  const visual = visualSystemFor(spec.scenario, spec.language);
  return {
    ...spec,
    theme: {
      ...spec.theme,
      style: spec.language === 'zh-CN' ? visual.styleZh : visual.styleEn,
      primaryColor: visual.primary,
      accentColor: visual.accent,
      backgroundColor: visual.background,
      textColor: dark ? visual.dark : visual.text,
    },
  };
}

export function isDarkSlide(spec: SlideSpec, layout: SlideType, index: number): boolean {
  if (['cover', 'section', 'quote', 'closing'].includes(layout)) return true;
  if (spec.scenario === 'event' && ['big-number', 'timeline'].includes(layout)) return true;
  if (spec.scenario === 'pitch' && index % 4 === 0) return true;
  if (spec.scenario === 'launch' && index % 3 === 0) return true;
  return false;
}
