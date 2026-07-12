/**
 * Pure Q1-A evaluation contract. This module deliberately has no daemon
 * imports and no renderer side effects. Q1-B may adapt this seam into runtime
 * generation only after a separately authorized production change.
 */
export interface LegacySlideSpecLike {
  title: string;
  language: 'zh-CN' | 'en-US';
  slides: Array<{ type: string; title: string; subtitle?: string; bullets?: string[]; visualIntent?: string }>;
}

export interface BentoCell {
  id: string;
  role: 'hero' | 'evidence' | 'support' | 'action';
  weight: 1 | 2 | 3;
}

export interface ArtDirection {
  paletteIntent: string;
  typographyMood: string;
  focalTreatment: string;
  density: 'airy' | 'balanced' | 'dense';
}

export interface SlidePlan {
  purpose: string;
  keyMessage: string;
  evidence: string[];
  visualMetaphor: string;
  layoutRecipe: { name: string; columns: number; minSafeMarginPx: 48; minCardGapPx: 20 };
  bentoCells: BentoCell[];
  artDirection: ArtDirection;
}

const CELL_COUNT: Record<string, number> = { cover: 1, quote: 1, agenda: 4, chart: 3, comparison: 3, matrix: 4, process: 5, timeline: 5, roadmap: 5, closing: 2 };

export function planSlide(slide: LegacySlideSpecLike['slides'][number], index: number, total: number, language: LegacySlideSpecLike['language']): SlidePlan {
  const count = CELL_COUNT[slide.type] ?? 2;
  const evidence = (slide.bullets?.filter(Boolean) ?? []).slice(0, Math.max(1, count - 1));
  const keyMessage = slide.title.trim() || (language === 'zh-CN' ? `第 ${index + 1} 页核心信息` : `Slide ${index + 1} key message`);
  const purpose = index === 0 ? 'story opener' : index === total - 1 ? 'commitment close' : `${slide.type} decision support`;
  return {
    purpose,
    keyMessage,
    evidence: evidence.length ? evidence : [slide.subtitle?.trim() || slide.visualIntent?.trim() || keyMessage],
    visualMetaphor: slide.visualIntent?.trim() || ({ chart: 'signal and trend', process: 'connected path', timeline: 'progression', matrix: 'capability map', comparison: 'choice frame' }[slide.type] ?? 'focused editorial card'),
    layoutRecipe: { name: `${slide.type}-bento`, columns: count >= 4 ? 2 : 1, minSafeMarginPx: 48, minCardGapPx: 20 },
    bentoCells: Array.from({ length: count }, (_, cellIndex) => ({ id: `c${cellIndex + 1}`, role: cellIndex === 0 ? 'hero' : cellIndex === count - 1 ? 'action' : 'evidence', weight: cellIndex === 0 ? 3 : 1 })),
    artDirection: { paletteIntent: 'high-contrast restrained accent', typographyMood: 'clear editorial hierarchy', focalTreatment: 'one dominant message cell', density: count >= 5 ? 'dense' : count === 1 ? 'airy' : 'balanced' },
  };
}

export function adaptLegacySlideSpec(spec: LegacySlideSpecLike): SlidePlan[] {
  return spec.slides.map((slide, index) => planSlide(slide, index, spec.slides.length, spec.language));
}
