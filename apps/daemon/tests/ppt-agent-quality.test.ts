import { describe, expect, it } from 'vitest';

import { templatePackFor } from '../src/ai/ppt/catalog.js';
import {
  countPreviewVisualBlocks,
  isPointOfViewTitle,
  scoreScenarioFit,
  scoreTemplateFit,
  scoreVisualUsability,
} from '../src/ai/ppt/quality.js';
import type { SlideSpec, SlideType } from '../src/ai/ppt/types.js';

const pitchTypes: SlideType[] = [
  'cover',
  'agenda',
  'big-number',
  'comparison',
  'chart',
  'matrix',
  'roadmap',
  'closing',
];

function makePitchSpec(): SlideSpec {
  return {
    title: 'Taolong AI investor pitch',
    language: 'en-US',
    scenario: 'pitch',
    templatePack: templatePackFor('pitch', 'en-US'),
    theme: {
      id: 'investor-dark',
      style: 'investor dark',
      primaryColor: 'F97316',
      accentColor: 'FED7AA',
      backgroundColor: '111827',
      textColor: 'F8FAFC',
      fontFamily: 'Aptos',
    },
    slides: pitchTypes.map((type, index) => ({
      type,
      title: index === 0
        ? 'Taolong AI turns fragmented workflows into investable growth'
        : `Slide ${index} proves the market growth case`,
      subtitle: 'Funding, market, product, and capital priorities stay visible.',
      bullets: [
        'Market growth evidence shows investor demand and funding urgency.',
        'Product capital plan links commercial proof to roadmap action.',
      ],
      speakerNotes: 'Use the evidence on this page to support the investor decision.',
    })),
  };
}

describe('ppt-agent quality scoring', () => {
  it('counts chart, matrix, metrics, and other preview visual blocks', () => {
    const previewHtml = [
      '<div class="chart-preview"></div>',
      '<div class="matrix-preview"></div>',
      '<div class="brand-message-preview"></div>',
      '<div class="metrics"></div>',
      '<div class="metrics"></div>',
    ].join('');

    expect(countPreviewVisualBlocks(previewHtml)).toBe(5);
  });

  it('scores template fit highly for matching template pack and markers', () => {
    const spec = makePitchSpec();
    const previewHtml = spec.slides.map(() => (
      '<section data-template-pack="capital-story"><div class="template-pack"></div></section>'
    )).join('');

    expect(scoreTemplateFit(spec, previewHtml)).toBeGreaterThanOrEqual(95);
  });

  it('scores scenario fit highly from required slide types and keywords', () => {
    expect(scoreScenarioFit(makePitchSpec())).toBeGreaterThanOrEqual(95);
  });

  it('scores visual usability highly for complete markers', () => {
    const spec = makePitchSpec();
    const previewHtml = [
      ...spec.slides.map(() => [
        '<section data-visual-usability="phase4">',
        '<div class="visual-usability-rail">',
        '<span data-usability-part="role"></span>',
        '<span data-usability-part="decision"></span>',
        '<span data-usability-part="takeaway"></span>',
        '</div></section>',
      ].join('')),
      '@media (max-width:720px)',
      'overflow-wrap:anywhere',
      'text-overflow:ellipsis',
      '.visual-usability-rail { position:absolute; width:1px; height:1px; overflow:hidden;',
    ].join('');

    expect(scoreVisualUsability(spec, previewHtml)).toBeGreaterThanOrEqual(95);
  });

  it('rejects generic titles and accepts English point-of-view titles', () => {
    expect(isPointOfViewTitle('Placeholder', 'content', 'en-US')).toBe(false);
    expect(isPointOfViewTitle('关键补充', 'content', 'zh-CN')).toBe(false);
    expect(isPointOfViewTitle('Focused onboarding reduces revenue risk before launch', 'content', 'en-US')).toBe(true);
  });
});
