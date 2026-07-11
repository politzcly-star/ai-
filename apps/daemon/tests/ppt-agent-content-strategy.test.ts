import { describe, expect, it } from 'vitest';
import {
  decisionQuestionFor,
  deriveContentStrategy,
  repairContentStrategy,
  slideRole,
} from '../src/ai/ppt/content-strategy.js';
import type { SlideSpec, SlideSpecSlide } from '../src/ai/ppt/types.js';

const proofPattern = 'Use product proof points when no slide evidence exists';

function specFor(slides: SlideSpecSlide[]): Pick<SlideSpec, 'language' | 'scenario' | 'slides'> {
  return {
    language: 'en-US',
    scenario: 'pitch',
    slides,
  };
}

describe('ppt content strategy helpers', () => {
  it('uses the first metric as derived evidence', () => {
    const slide: SlideSpecSlide = {
      type: 'big-number',
      title: 'Usage proves the workflow has pull',
      metrics: [
        { label: 'Activation', value: '42%' },
        { label: 'Retention', value: '68%' },
      ],
    };

    const strategy = deriveContentStrategy(slide, 0, specFor([slide]), { templatePack: { proofPattern } });

    expect(strategy.evidence).toBe('Activation: 42%');
    expect(strategy.message).toBe('Usage proves the workflow has pull');
    expect(strategy.takeaway).toBe('Usage proves the workflow has pull');
  });

  it('uses chart title and the first three labels when metrics are absent', () => {
    const slide: SlideSpecSlide = {
      type: 'chart',
      title: 'Commercialization scales by use case',
      chart: {
        title: 'Revenue mix',
        labels: ['Pilot', 'Teams', 'Enterprise', 'Ecosystem'],
        values: [20, 35, 55, 70],
      },
    };

    const strategy = deriveContentStrategy(slide, 0, specFor([slide]), { templatePack: { proofPattern } });

    expect(strategy.evidence).toBe('Revenue mix: Pilot / Teams / Enterprise');
  });

  it('falls back to the template proof pattern when slide evidence is absent', () => {
    const slide: SlideSpecSlide = {
      type: 'content',
      title: 'The argument needs a default proof pattern',
    };

    const strategy = deriveContentStrategy(slide, 0, specFor([slide]), { templatePack: { proofPattern } });

    expect(strategy.evidence).toBe(proofPattern);
    expect(strategy.takeaway).toBe('The argument needs a default proof pattern');
  });

  it('cleans and truncates provided strategy fields while falling back to derived fields', () => {
    const slide: SlideSpecSlide = {
      type: 'content',
      title: 'A grounded product story wins adoption',
      bullets: ['Evidence from pilots', 'Turn proof into rollout'],
    };
    const repaired = repairContentStrategy(
      {
        role: '  custom   role {with} `noise`  ',
        decisionQuestion: 'x'.repeat(120),
        message: '  ',
        evidence: 'Evidence '.repeat(30),
        takeaway: '',
      },
      slide,
      0,
      specFor([slide]),
      { templatePack: { proofPattern } },
    );

    expect(repaired.role).toBe('custom role with noise');
    expect(repaired.decisionQuestion).toHaveLength(96);
    expect(repaired.message).toBe('A grounded product story wins adoption');
    expect(repaired.evidence).toHaveLength(130);
    expect(repaired.takeaway).toBe('Turn proof into rollout');
  });

  it('keeps slide roles for English structural and scenario slides', () => {
    expect(slideRole('cover', 0, 8, 'pitch', false)).toBe('story opener');
    expect(slideRole('agenda', 1, 8, 'pitch', false)).toBe('decision map');
    expect(slideRole('content', 2, 8, 'product', false)).toBe('core argument:product');
    expect(slideRole('chart', 3, 8, 'pitch', false)).toBe('trend proof:pitch');
    expect(slideRole('closing', 7, 8, 'pitch', false)).toBe('commitment close');
    expect(slideRole('content', 7, 8, 'pitch', false)).toBe('commitment close');
  });

  it('keeps English decision questions for structural, pitch, and product slides', () => {
    expect(decisionQuestionFor('pitch', 'cover', false)).toBe('What is the deck thesis?');
    expect(decisionQuestionFor('pitch', 'agenda', false)).toBe('How will the story be proven?');
    expect(decisionQuestionFor('pitch', 'closing', false)).toBe('What commitment comes next?');
    expect(decisionQuestionFor('pitch', 'content', false)).toBe('Why should investors believe this can become a scalable business?');
    expect(decisionQuestionFor('product', 'content', false)).toBe('Which user problem does this capability solve, and how can it land?');
  });
});
