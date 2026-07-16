import { templatePackFor } from './catalog.js';
import type { DeckScenario, DeckThemeId, SlideSpec, SlideType } from './types.js';

export const SLIDE_TYPES: SlideType[] = [
  'cover',
  'agenda',
  'section',
  'content',
  'big-number',
  'chart',
  'comparison',
  'timeline',
  'matrix',
  'process',
  'case-study',
  'roadmap',
  'quote',
  'closing',
];

export const SLIDE_SPEC_SCHEMA = {
  type: 'object',
  required: ['title', 'language', 'scenario', 'theme', 'slides'],
  properties: {
    title: { type: 'string' },
    language: { enum: ['zh-CN', 'en-US'] },
    scenario: { enum: ['pitch', 'annual', 'launch', 'training', 'franchise', 'product', 'finance', 'healthcare', 'government', 'event', 'brand'] },
    templatePack: {
      type: 'object',
      properties: {
        id: { enum: ['capital-story', 'operations-review', 'launch-stage', 'learning-workshop', 'partner-growth', 'product-system', 'finance-control', 'healthcare-trust', 'civic-program', 'event-command', 'brand-studio'] },
        name: { type: 'string' },
        rhythm: { type: 'string' },
        proofPattern: { type: 'string' },
        preferredTypes: { type: 'array', items: { enum: SLIDE_TYPES } },
      },
    },
    theme: {
      type: 'object',
      required: ['id', 'style', 'primaryColor', 'accentColor', 'backgroundColor', 'textColor', 'fontFamily'],
      properties: {
        id: { enum: ['tech-orange-dark', 'minimal-orange', 'investor-dark', 'education-fresh', 'enterprise-stable', 'launch-show'] },
        style: { type: 'string' },
        primaryColor: { type: 'string' },
        accentColor: { type: 'string' },
        backgroundColor: { type: 'string' },
        textColor: { type: 'string' },
        fontFamily: { type: 'string' },
      },
    },
    slides: {
      type: 'array',
      minItems: 4,
      maxItems: 20,
      items: {
        type: 'object',
        required: ['type', 'title'],
        properties: {
          type: { enum: SLIDE_TYPES },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
          chart: { type: 'object' },
          metrics: { type: 'array', items: { type: 'object' } },
          speakerNotes: { type: 'string' },
          visualIntent: { type: 'string' },
          contentStrategy: {
            type: 'object',
            properties: {
              role: { type: 'string' },
              decisionQuestion: { type: 'string' },
              message: { type: 'string' },
              evidence: { type: 'string' },
              takeaway: { type: 'string' },
            },
          },
          evidenceUnits: {
            type: 'array',
            maxItems: 4,
            items: {
              type: 'object',
              required: ['id', 'claim', 'evidence', 'action'],
              properties: {
                id: { type: 'string' }, claim: { type: 'string' }, evidence: { type: 'string' }, action: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
} as const;

export function validateSlideSpec(spec: SlideSpec): void {
  if (!spec.title.trim()) throw new Error('SlideSpec title is required');
  if (spec.language !== 'zh-CN' && spec.language !== 'en-US') throw new Error('SlideSpec language is invalid');
  if (!isScenario(spec.scenario)) throw new Error('SlideSpec scenario is invalid');
  if (!spec.templatePack || spec.templatePack.id !== templatePackFor(spec.scenario, spec.language).id) {
    throw new Error('SlideSpec templatePack is invalid');
  }
  if (!isHex(spec.theme.primaryColor) || !isHex(spec.theme.accentColor) || !isHex(spec.theme.backgroundColor) || !isHex(spec.theme.textColor)) {
    throw new Error('SlideSpec theme colors must be hex RGB');
  }
  if (!Array.isArray(spec.slides) || spec.slides.length < 4 || spec.slides.length > 20) {
    throw new Error('SlideSpec slides must contain 4-20 slides');
  }
  for (const [index, slide] of spec.slides.entries()) {
    if (!SLIDE_TYPES.includes(slide.type)) throw new Error(`Slide ${index + 1} type is invalid`);
    if (!slide.title.trim()) throw new Error(`Slide ${index + 1} title is required`);
    for (const bullet of slide.bullets ?? []) {
      if (typeof bullet !== 'string' || !bullet.trim()) throw new Error(`Slide ${index + 1} has an empty bullet`);
    }
  }
}

export function isHex(value: string): boolean {
  return /^[0-9a-f]{6}$/i.test(value);
}

export function isScenario(value: unknown): value is DeckScenario {
  return [
    'pitch',
    'annual',
    'launch',
    'training',
    'franchise',
    'product',
    'finance',
    'healthcare',
    'government',
    'event',
    'brand',
  ].includes(String(value));
}

export function isTheme(value: string): value is DeckThemeId {
  return ['tech-orange-dark', 'minimal-orange', 'investor-dark', 'education-fresh', 'enterprise-stable', 'launch-show'].includes(value);
}

export function isDarkTheme(id: DeckThemeId): boolean {
  return id === 'tech-orange-dark' || id === 'investor-dark' || id === 'launch-show';
}
