import type { SlideSpec, SlideSpecSlide } from './types.js';

export interface PptRevisionSnapshot {
  artifactId: string;
  pptxFile: string;
  previewFile: string;
  spec: SlideSpec;
  slideIds: string[];
}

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
