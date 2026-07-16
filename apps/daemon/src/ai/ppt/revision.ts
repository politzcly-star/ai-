import type { SlideSpec, SlideSpecSlide } from './types.js';

export interface PptRevisionSnapshot {
  artifactId: string;
  pptxFile: string;
  previewFile: string;
  spec: SlideSpec;
  slideIds: string[];
}

export type PptRevisionPlanner = (input: { systemPrompt: string; userPrompt: string }) => Promise<string | null | undefined>;

export function createPptRevisionSnapshot(input: {
  artifactId: string;
  pptxFile: string;
  previewFile: string;
  spec: SlideSpec;
}): PptRevisionSnapshot {
  if (!input.artifactId || !input.pptxFile || !input.previewFile) throw new Error('PPT revision snapshot requires artifact files');
  if (!Array.isArray(input.spec.slides) || input.spec.slides.length === 0) throw new Error('PPT revision snapshot requires slides');
  return {
    artifactId: input.artifactId,
    pptxFile: input.pptxFile,
    previewFile: input.previewFile,
    spec: input.spec,
    slideIds: input.spec.slides.map((_, index) => `${input.artifactId}:slide:${index + 1}`),
  };
}

export function parsePptRevisionSnapshot(value: unknown): PptRevisionSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const snapshot = value as Partial<PptRevisionSnapshot>;
  if (typeof snapshot.artifactId !== 'string' || typeof snapshot.pptxFile !== 'string' || typeof snapshot.previewFile !== 'string') return null;
  if (!snapshot.spec || !Array.isArray(snapshot.spec.slides) || !Array.isArray(snapshot.slideIds)) return null;
  if (snapshot.spec.slides.length === 0 || snapshot.spec.slides.length !== snapshot.slideIds.length) return null;
  if (snapshot.slideIds.some((id) => typeof id !== 'string' || !id) || new Set(snapshot.slideIds).size !== snapshot.slideIds.length) return null;
  return snapshot as PptRevisionSnapshot;
}

export function revisePptRevisionSnapshot(
  snapshot: PptRevisionSnapshot,
  input: { slideId: string; instruction: string },
): PptRevisionSnapshot {
  const valid = parsePptRevisionSnapshot(snapshot);
  if (!valid) throw new Error('PPT revision snapshot is invalid');
  const index = valid.slideIds.indexOf(input.slideId);
  if (index < 0) throw new Error('PPT slide was not found in revision snapshot');
  const instruction = input.instruction.trim();
  if (!instruction) throw new Error('PPT revision instruction is required');
  return {
    ...valid,
    spec: {
      ...valid.spec,
      slides: valid.spec.slides.map((slide, slideIndex) => slideIndex === index ? reviseSelectedSlide(slide, instruction) : slide),
    },
  };
}

export async function planPptRevisionSnapshot(
  snapshot: PptRevisionSnapshot,
  input: { slideId: string; instruction: string },
  planner: PptRevisionPlanner | null,
): Promise<PptRevisionSnapshot> {
  const valid = parsePptRevisionSnapshot(snapshot);
  if (!valid) throw new Error('PPT revision snapshot is invalid');
  const index = valid.slideIds.indexOf(input.slideId);
  if (index < 0) throw new Error('PPT slide was not found in revision snapshot');
  const instruction = input.instruction.trim();
  if (!instruction) throw new Error('PPT revision instruction is required');

  if (!planner) return revisePptRevisionSnapshot(valid, { slideId: input.slideId, instruction });
  const planned = await planner(createPptRevisionPlannerPrompt(valid.spec.slides[index]!, instruction));
  if (!planned?.trim()) return revisePptRevisionSnapshot(valid, { slideId: input.slideId, instruction });
  return replaceSelectedSlide(valid, index, parsePlannedSlide(planned));
}

export function withPptRevisionFiles(
  snapshot: PptRevisionSnapshot,
  files: { pptxFile: string; previewFile: string },
): PptRevisionSnapshot {
  const valid = parsePptRevisionSnapshot(snapshot);
  if (!valid || !files.pptxFile || !files.previewFile) throw new Error('PPT revision files are invalid');
  return { ...valid, pptxFile: files.pptxFile, previewFile: files.previewFile };
}

function reviseSelectedSlide(slide: SlideSpecSlide, instruction: string): SlideSpecSlide {
  const conciseInstruction = instruction.replace(/\s+/g, ' ').slice(0, 220);
  const bullets = slide.bullets?.length
    ? [conciseInstruction, ...slide.bullets.slice(1)]
    : [conciseInstruction];
  return {
    ...slide,
    subtitle: conciseInstruction,
    bullets,
    speakerNotes: conciseInstruction,
    visualIntent: conciseInstruction,
    contentStrategy: slide.contentStrategy
      ? { ...slide.contentStrategy, message: conciseInstruction, takeaway: conciseInstruction }
      : slide.contentStrategy,
  };
}

function createPptRevisionPlannerPrompt(slide: SlideSpecSlide, instruction: string): { systemPrompt: string; userPrompt: string } {
  return {
    systemPrompt: 'Revise exactly one existing presentation slide. Return only one JSON object matching SlideSpecSlide; do not return a deck, wrapper, markdown, or explanation. Preserve the slide type unless the instruction explicitly requires a different valid slide type.',
    userPrompt: JSON.stringify({ instruction, sourceSlide: slide }),
  };
}

function replaceSelectedSlide(snapshot: PptRevisionSnapshot, index: number, slide: SlideSpecSlide): PptRevisionSnapshot {
  return {
    ...snapshot,
    spec: {
      ...snapshot.spec,
      slides: snapshot.spec.slides.map((source, slideIndex) => slideIndex === index ? slide : source),
    },
  };
}

function parsePlannedSlide(value: string): SlideSpecSlide {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('PPT revision planner returned an invalid slide');
  }
  if (!isSlideSpecSlide(parsed)) throw new Error('PPT revision planner returned an invalid slide');
  return parsed;
}

function isSlideSpecSlide(value: unknown): value is SlideSpecSlide {
  if (!value || typeof value !== 'object') return false;
  const slide = value as Record<string, unknown>;
  if (!isSlideType(slide.type) || !isNonEmptyString(slide.title)) return false;
  if (slide.subtitle !== undefined && typeof slide.subtitle !== 'string') return false;
  if (slide.speakerNotes !== undefined && typeof slide.speakerNotes !== 'string') return false;
  if (slide.visualIntent !== undefined && typeof slide.visualIntent !== 'string') return false;
  if (slide.bullets !== undefined && (!Array.isArray(slide.bullets) || slide.bullets.some((item) => !isNonEmptyString(item)))) return false;
  if (slide.chart !== undefined && !isChartSpec(slide.chart)) return false;
  if (slide.metrics !== undefined && (!Array.isArray(slide.metrics) || slide.metrics.some((metric) => !isMetricSpec(metric)))) return false;
  if (slide.contentStrategy !== undefined && !isContentStrategy(slide.contentStrategy)) return false;
  if (slide.evidenceUnits !== undefined && (!Array.isArray(slide.evidenceUnits) || slide.evidenceUnits.some((unit) => {
    if (!unit || typeof unit !== 'object') return true;
    const item = unit as Record<string, unknown>;
    return !isNonEmptyString(item.id) || !isNonEmptyString(item.claim) || !isNonEmptyString(item.evidence) || !isNonEmptyString(item.action);
  }))) return false;
  return true;
}

function isSlideType(value: unknown): value is SlideSpecSlide['type'] {
  return typeof value === 'string' && ['cover', 'agenda', 'section', 'content', 'big-number', 'chart', 'comparison', 'timeline', 'matrix', 'process', 'case-study', 'roadmap', 'quote', 'closing'].includes(value);
}

function isChartSpec(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const chart = value as Record<string, unknown>;
  return isNonEmptyString(chart.title)
    && Array.isArray(chart.labels) && chart.labels.every(isNonEmptyString)
    && Array.isArray(chart.values) && chart.values.every((item) => typeof item === 'number' && Number.isFinite(item));
}

function isMetricSpec(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const metric = value as Record<string, unknown>;
  return isNonEmptyString(metric.label) && isNonEmptyString(metric.value) && (metric.note === undefined || typeof metric.note === 'string');
}

function isContentStrategy(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const strategy = value as Record<string, unknown>;
  return ['role', 'decisionQuestion', 'message', 'evidence', 'takeaway'].every((key) => isNonEmptyString(strategy[key]));
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
