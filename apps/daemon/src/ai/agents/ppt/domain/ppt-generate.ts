import type { PptLanguage } from '../../../ppt/types.js';

export interface PptGenerateBrief {
  subject: string;
  purpose: string;
  audience: string;
  slideCount: number;
  language: PptLanguage;
}

export interface PptPlannedSlide {
  id: string;
  title: string;
}

export interface PptDeckPlan {
  title: string;
  slides: readonly PptPlannedSlide[];
}

export interface PptRenderedDeck {
  bytes: Uint8Array;
  contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  slideCount: number;
}

export interface PptArtifactRef {
  artifactId: string;
  revisionId: string;
}
