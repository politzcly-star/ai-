import { describe, expect, it } from 'vitest';
import { templatePackFor } from '../src/ai/ppt/catalog.js';
import { createSlidePlan, hasSafeBentoGeometry } from '../src/ai/ppt/quality-plan.js';
import type { SlideSpec } from '../src/ai/ppt/types.js';

const spec: SlideSpec = {
  title: 'Q1 plan', language: 'en-US', scenario: 'pitch', templatePack: templatePackFor('pitch', 'en-US'),
  theme: { id: 'minimal-orange', style: 'minimal', primaryColor: 'F97316', accentColor: 'FED7AA', backgroundColor: 'FFFFFF', textColor: '172033', fontFamily: 'Aptos' }, slides: [],
};

describe('PPT Q1-B quality plan', () => {
  it('maps five legacy content kinds to distinct safe visual families', () => {
    const plans = ['content', 'comparison', 'process', 'matrix', 'chart'].map((type) => createSlidePlan(spec, { type: type as any, title: type }, 1));
    expect(plans.map((plan) => plan.family)).toEqual(['focus', 'comparison', 'path', 'ecosystem', 'data']);
    expect(plans.every(hasSafeBentoGeometry)).toBe(true);
    expect(plans.every((plan) => plan.artDirection.focalTreatment === 'one dominant hero cell')).toBe(true);
  });
});
