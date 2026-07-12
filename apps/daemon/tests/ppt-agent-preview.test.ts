import { describe, expect, it } from 'vitest';

import { templatePackFor } from '../src/ai/ppt/catalog.js';
import { brandItems, renderPreview } from '../src/ai/ppt/preview.js';
import type { DeckScenario, SlideSpec, SlideSpecSlide } from '../src/ai/ppt/types.js';

function specFor(scenario: DeckScenario, slides: SlideSpecSlide[]): SlideSpec {
  return {
    title: 'Preview test deck',
    language: 'en-US',
    scenario,
    templatePack: templatePackFor(scenario, 'en-US'),
    theme: {
      id: 'minimal-orange',
      style: 'minimal orange',
      primaryColor: 'F97316',
      accentColor: 'FED7AA',
      backgroundColor: 'FFFFFF',
      textColor: '111827',
      fontFamily: 'Aptos',
    },
    slides,
  };
}

describe('ppt preview rendering', () => {
  it('renders the preview skeleton and phase markers for slide sections', () => {
    const html = renderPreview(specFor('product', [
      {
        type: 'content',
        title: 'A product story needs clear delivery',
        bullets: ['One workflow', 'Reusable outputs'],
      },
    ]));

    expect(html).toContain('<!doctype html>');
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<body><main>');
    expect(html).toContain('<section class="slide content ');
    expect(html).toContain('data-layout="content"');
    expect(html).toContain('data-template-pack="product-system"');
    expect(html).toContain('data-content-strategy="message-evidence-takeaway"');
    expect(html).toContain('class="visual-usability-rail"');
  });

  it('renders chart preview labels and values', () => {
    const html = renderPreview(specFor('pitch', [
      {
        type: 'chart',
        title: 'Commercialization scales by segment',
        chart: {
          title: 'Revenue mix',
          labels: ['Pilot', 'Team', 'Enterprise', 'Marketplace'],
          values: [18, 42, 67, 91],
        },
      },
    ]));

    expect(html).toContain('class="chart-preview"');
    expect(html).toContain('Revenue mix');
    expect(html).toContain('Pilot');
    expect(html).toContain('18%');
    expect(html).toContain('Team');
    expect(html).toContain('42%');
    expect(html).toContain('Enterprise');
    expect(html).toContain('67%');
  });

  it('renders brand positioning preview markers', () => {
    const html = renderPreview(specFor('brand', [
      {
        type: 'comparison',
        title: 'Move from generic AI promise to a memorable claim',
        bullets: ['Generic productivity tool', 'Deliverable AI workspace', 'Orange proof cue'],
      },
    ]));

    expect(html).toContain('data-brand-visual="positioning"');
    expect(html).toContain('class="comparison-preview brand-positioning-preview"');
  });

  it('pads brand items from fallback labels when bullets are short', () => {
    expect(brandItems({ type: 'comparison', title: 'Positioning', bullets: ['Only one'] }, false)).toEqual([
      'Only one',
      'Positioning',
      'Visual system',
      'Touchpoints',
    ]);
  });
});
