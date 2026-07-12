import type { SlideSpec, SlideSpecSlide } from './types.js';

export type QualityFamily = 'focus' | 'comparison' | 'path' | 'ecosystem' | 'data';

export interface BentoCell {
  id: string;
  role: 'hero' | 'evidence' | 'support' | 'action';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SlidePlan {
  purpose: string;
  keyMessage: string;
  visualMetaphor: string;
  family: QualityFamily;
  artDirection: { paletteIntent: string; focalTreatment: string; density: 'airy' | 'balanced' | 'dense' };
  cells: BentoCell[];
}

const SAFE = { x: 0.5, y: 0.48, w: 12.33, h: 6.54 };

function familyFor(slide: SlideSpecSlide): QualityFamily {
  if (slide.type === 'comparison') return 'comparison';
  if (slide.type === 'process' || slide.type === 'timeline' || slide.type === 'roadmap') return 'path';
  if (slide.type === 'matrix' || slide.type === 'case-study') return 'ecosystem';
  if (slide.type === 'chart' || slide.type === 'big-number') return 'data';
  return 'focus';
}

function cells(family: QualityFamily): BentoCell[] {
  // Inches on a 13.333 x 7.5 page. All cells retain a 0.5in (~48px) safe rail.
  if (family === 'comparison') return [
    { id: 'hero', role: 'hero', x: 0.65, y: 2.05, w: 3.65, h: 3.65 },
    { id: 'evidence', role: 'evidence', x: 4.7, y: 2.05, w: 3.25, h: 3.65 },
    { id: 'action', role: 'action', x: 8.35, y: 2.05, w: 4.32, h: 3.65 },
  ];
  if (family === 'path') return [
    { id: 'hero', role: 'hero', x: 0.65, y: 2.82, w: 2.3, h: 1.45 },
    { id: 'evidence-1', role: 'evidence', x: 3.23, y: 1.72, w: 2.3, h: 1.45 },
    { id: 'evidence-2', role: 'evidence', x: 5.81, y: 2.82, w: 2.3, h: 1.45 },
    { id: 'evidence-3', role: 'evidence', x: 8.39, y: 1.72, w: 2.3, h: 1.45 },
    { id: 'action', role: 'action', x: 10.97, y: 2.82, w: 1.7, h: 1.45 },
  ];
  if (family === 'ecosystem') return [
    { id: 'hero', role: 'hero', x: 4.76, y: 2.45, w: 3.75, h: 2.18 },
    { id: 'evidence-1', role: 'evidence', x: 0.72, y: 1.7, w: 2.8, h: 1.25 },
    { id: 'evidence-2', role: 'evidence', x: 9.82, y: 1.7, w: 2.8, h: 1.25 },
    { id: 'support-1', role: 'support', x: 1.7, y: 4.82, w: 2.8, h: 1.05 },
    { id: 'action', role: 'action', x: 8.8, y: 4.82, w: 2.8, h: 1.05 },
  ];
  if (family === 'data') return [
    { id: 'hero', role: 'hero', x: 0.65, y: 1.72, w: 4.0, h: 4.45 },
    { id: 'evidence', role: 'evidence', x: 5.05, y: 1.72, w: 7.62, h: 3.05 },
    { id: 'action', role: 'action', x: 5.05, y: 5.18, w: 7.62, h: 0.98 },
  ];
  return [
    { id: 'hero', role: 'hero', x: 0.65, y: 1.7, w: 7.35, h: 4.45 },
    { id: 'evidence', role: 'evidence', x: 8.4, y: 1.7, w: 4.27, h: 2.05 },
    { id: 'action', role: 'action', x: 8.4, y: 4.15, w: 4.27, h: 2.0 },
  ];
}

export function createSlidePlan(spec: SlideSpec, slide: SlideSpecSlide, index: number): SlidePlan {
  const family = familyFor(slide);
  return {
    purpose: index === 0 ? 'story opener' : index === spec.slides.length - 1 ? 'commitment close' : `${family} decision support`,
    keyMessage: slide.title.trim(),
    visualMetaphor: ({ focus: 'editorial spotlight', comparison: 'decision contrast', path: 'connected progression', ecosystem: 'capability constellation', data: 'signal dashboard' } as const)[family],
    family,
    artDirection: { paletteIntent: 'high contrast, restrained accent', focalTreatment: 'one dominant hero cell', density: family === 'path' || family === 'ecosystem' ? 'balanced' : 'airy' },
    cells: cells(family),
  };
}

export function hasSafeBentoGeometry(plan: SlidePlan): boolean {
  return plan.cells.every((cell) => cell.x >= SAFE.x && cell.y >= SAFE.y && cell.x + cell.w <= SAFE.x + SAFE.w && cell.y + cell.h <= SAFE.y + SAFE.h);
}

/** The five Q1 families are the only plans rendered by the quality PPTX path. */
export function isQualityFamilyRenderable(slide: SlideSpecSlide, plan: SlidePlan): boolean {
  return (plan.family === 'focus' && (slide.type === 'content' || slide.type === 'agenda'))
    || (plan.family === 'comparison' && slide.type === 'comparison')
    || (plan.family === 'path' && ['process', 'timeline', 'roadmap'].includes(slide.type))
    || (plan.family === 'ecosystem' && ['matrix', 'case-study'].includes(slide.type))
    || (plan.family === 'data' && (slide.type === 'chart' || slide.type === 'big-number'));
}
