import { describe, expect, it } from 'vitest';

import {
  normalizeChart,
  normalizeHex,
  normalizeMetrics,
  normalizeSlide,
  normalizeTemplatePack,
} from '../src/ai/ppt/normalize.js';
import { templatePackFor } from '../src/ai/ppt/catalog.js';
import type { SlideSpecSlide } from '../src/ai/ppt/types.js';

describe('ppt-agent normalize helpers', () => {
  it('normalizes template packs with fallback id, cleaned text, and legal preferred types', () => {
    const fallback = templatePackFor('pitch', 'en-US');
    const pack = normalizeTemplatePack({
      id: 'wrong-id',
      name: '  Custom {Capital} Pack  ',
      rhythm: '  problem   ->   proof `fast`  ',
      proofPattern: '  use [evidence] to win  ',
      preferredTypes: ['chart', 'bad-type', 'matrix', 1, 'roadmap', 'quote', 'closing', 'agenda', 'content'],
    }, 'pitch', 'en-US');

    expect(pack.id).toBe(fallback.id);
    expect(pack.name).toBe('Custom Capital Pack');
    expect(pack.rhythm).toBe('problem -> proof fast');
    expect(pack.proofPattern).toBe('use evidence to win');
    expect(pack.preferredTypes).toEqual(['chart', 'matrix', 'roadmap', 'quote', 'closing', 'agenda']);
  });

  it('normalizes slides with type fallback, bullet cleanup, chart, metrics, and content strategy', () => {
    const fallback: SlideSpecSlide = {
      type: 'content',
      title: 'Fallback title',
      subtitle: 'Fallback subtitle',
      bullets: ['Fallback bullet'],
      chart: { title: 'Fallback chart', labels: ['A', 'B'], values: [10, 20] },
      metrics: [{ label: 'Fallback metric', value: '1x' }],
      speakerNotes: 'Fallback notes',
      visualIntent: 'Fallback visual',
      contentStrategy: {
        role: 'Fallback role',
        decisionQuestion: 'Fallback question',
        message: 'Fallback message',
        evidence: 'Fallback evidence',
        takeaway: 'Fallback takeaway',
      },
    };
    const longBullet = `${'A'.repeat(120)}   `;

    const slide = normalizeSlide({
      type: 'illegal',
      title: '  New {title}  ',
      subtitle: '  New subtitle  ',
      bullets: ['  First   bullet  ', '', '{}', longBullet, 'Fifth bullet'],
      chart: { labels: ['Q1', 'Q2'], values: [25, 125] },
      metrics: [
        { label: 'Revenue', value: '42m', note: '  tracked  ' },
        { label: '', value: 'skip' },
        { label: 'Users', value: '10k' },
      ],
      speakerNotes: '  New notes  ',
      visualIntent: '  New visual  ',
      contentStrategy: {
        role: '  Owner  ',
        decisionQuestion: '  Why now?  ',
        message: '  Growth  ',
        evidence: '  Pipeline  ',
        takeaway: '  Invest  ',
      },
    }, fallback, { policy: { pptLanguage: 'en-US' } });

    expect(slide.type).toBe('content');
    expect(slide.title).toBe('New title');
    expect(slide.bullets).toHaveLength(3);
    expect(slide.bullets?.[0]).toBe('First bullet');
    expect(slide.bullets?.[1]).toHaveLength(96);
    expect(slide.chart).toEqual({ title: 'Trend', labels: ['Q1', 'Q2'], values: [25, 100] });
    expect(slide.metrics).toEqual([
      { label: 'Revenue', value: '42m', note: 'tracked' },
      { label: 'Users', value: '10k', note: undefined },
    ]);
    expect(slide.contentStrategy).toEqual({
      role: 'Owner',
      decisionQuestion: 'Why now?',
      message: 'Growth',
      evidence: 'Pipeline',
      takeaway: 'Invest',
    });
  });

  it('returns null for underspecified charts and clamps values to 0-100', () => {
    expect(normalizeChart({ labels: ['Only one'], values: [50] }, false)).toBeNull();
    expect(normalizeChart({ labels: ['A', 'B', 'C'], values: [-10, 50, 120] }, false)).toEqual({
      title: 'Trend',
      labels: ['A', 'B', 'C'],
      values: [0, 50, 100],
    });
    expect(normalizeChart({ labels: ['起步', '验证'], values: [20, 80] }, true)?.title).toBe('趋势');
  });

  it('normalizes metrics by filtering blank label/value pairs and keeping at most three', () => {
    expect(normalizeMetrics([
      { label: ' Revenue ', value: ' 10m ', note: ' up ' },
      { label: '', value: 'skip' },
      { label: 'Users', value: '' },
      { label: 'Retention', value: '92%' },
      { label: 'NPS', value: '60' },
      { label: 'Ignored', value: '4' },
    ])).toEqual([
      { label: 'Revenue', value: '10m', note: 'up' },
      { label: 'Retention', value: '92%', note: undefined },
      { label: 'NPS', value: '60', note: undefined },
    ]);
  });

  it('normalizes hex values by stripping a leading hash and uppercasing, otherwise fallback', () => {
    expect(normalizeHex('#f97316', '000000')).toBe('F97316');
    expect(normalizeHex('0f766e', '000000')).toBe('0F766E');
    expect(normalizeHex('not-hex', 'ABCDEF')).toBe('ABCDEF');
  });
});
