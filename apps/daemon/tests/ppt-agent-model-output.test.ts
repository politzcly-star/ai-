import { describe, expect, it } from 'vitest';

import {
  parseJsonObject,
  slideSpecMatchesLanguage,
  slideSpecMatchesPromptAnchors,
  slideSpecSearchText,
} from '../src/ai/ppt/model-output.js';
import type { SlideSpec } from '../src/ai/ppt/types.js';

function makeSpec(overrides: Partial<SlideSpec> = {}): SlideSpec {
  return {
    title: 'Taolong AI investor pitch deck',
    language: 'en-US',
    scenario: 'pitch',
    templatePack: {
      id: 'capital-story',
      name: 'Capital Story',
      rhythm: 'problem to proof rhythm',
      proofPattern: 'market traction funding proof',
      preferredTypes: ['cover', 'agenda', 'chart', 'closing'],
    },
    theme: {
      id: 'investor-dark',
      style: 'investor dark',
      primaryColor: 'F97316',
      accentColor: 'FED7AA',
      backgroundColor: '111827',
      textColor: 'F8FAFC',
      fontFamily: 'Aptos',
    },
    slides: [
      {
        type: 'cover',
        title: 'Funding plan for Taolong AI',
        subtitle: 'Investor narrative',
        bullets: ['Market wedge', 'Product proof'],
        metrics: [{ label: 'Pipeline', value: '12 pilots', note: 'illustrative metric note' }],
        chart: { title: 'Capital allocation', labels: ['Product', 'Growth'], values: [60, 40] },
        speakerNotes: 'Presenter note for the investor meeting.',
        visualIntent: 'Confident orange system.',
        contentStrategy: {
          role: 'Frame the capital story',
          decisionQuestion: 'Why invest now?',
          message: 'The platform is ready for growth capital.',
          evidence: 'Pilot demand and repeatable delivery support scale.',
          takeaway: 'Use funding to accelerate the strongest use cases.',
        },
      },
    ],
    ...overrides,
  };
}

describe('ppt model output helpers', () => {
  it('parses plain JSON, fenced JSON, and explanatory text with embedded JSON', () => {
    expect(parseJsonObject('{"ok":true,"count":2}')).toEqual({ ok: true, count: 2 });
    expect(parseJsonObject('```json\n{"ok":true}\n```')).toEqual({ ok: true });
    expect(parseJsonObject('Here is the object:\n{"ok":true,"nested":{"value":1}}\nDone.')).toEqual({
      ok: true,
      nested: { value: 1 },
    });
    expect(() => parseJsonObject('not json')).toThrow('Model returned malformed JSON');
  });

  it('collects title, template, slide bullets, metrics, chart labels, and content strategy in search text', () => {
    const text = slideSpecSearchText(makeSpec());

    expect(text).toContain('Taolong AI investor pitch deck');
    expect(text).toContain('Capital Story');
    expect(text).toContain('problem to proof rhythm');
    expect(text).toContain('Market wedge');
    expect(text).toContain('Pipeline');
    expect(text).toContain('12 pilots');
    expect(text).toContain('Product');
    expect(text).toContain('Frame the capital story');
    expect(text).toContain('Why invest now?');
    expect(text).toContain('Use funding to accelerate the strongest use cases.');
  });

  it('checks English language sufficiency', () => {
    expect(slideSpecMatchesLanguage(makeSpec({
      slides: [{
        ...makeSpec().slides[0]!,
        title: 'Funding narrative proves product traction and investor readiness for capital deployment',
        bullets: [
          'Market demand creates a focused entry point for platform adoption',
          'Product delivery quality supports repeatable customer expansion',
          'Capital accelerates roadmap execution and commercial proof',
        ],
      }],
    }), 'en-US')).toBe(true);

    expect(slideSpecMatchesLanguage(makeSpec({
      title: 'Pitch',
      templatePack: { ...makeSpec().templatePack, name: '', rhythm: '', proofPattern: '' },
      slides: [{
        type: 'cover',
        title: 'Pitch',
        bullets: ['Go'],
      }],
    }), 'en-US')).toBe(false);
  });

  it('checks Chinese language sufficiency', () => {
    expect(slideSpecMatchesLanguage(makeSpec({
      language: 'zh-CN',
      title: '\u6dd8\u9f99 AI \u878d\u8d44\u8def\u6f14',
      templatePack: {
        ...makeSpec().templatePack,
        name: '\u8d44\u672c\u53d9\u4e8b',
        rhythm: '\u95ee\u9898\u673a\u4f1a\u8bc1\u660e\u8282\u594f',
        proofPattern: '\u5e02\u573a\u7275\u5f15\u4ea7\u54c1\u9a8c\u8bc1\u8d44\u91d1\u7528\u9014',
      },
      slides: [{
        ...makeSpec().slides[0]!,
        title: '\u878d\u8d44\u53d9\u4e8b\u8bc1\u660e\u4ea7\u54c1\u7275\u5f15\u529b\u548c\u8d44\u91d1\u4f7f\u7528\u8282\u594f',
        bullets: [
          '\u5e02\u573a\u9700\u6c42\u5f62\u6210\u6e05\u6670\u5207\u5165\u53e3',
          '\u4ea7\u54c1\u4ea4\u4ed8\u8d28\u91cf\u652f\u6491\u5ba2\u6237\u6269\u5f20',
          '\u8d44\u91d1\u6295\u5165\u52a0\u901f\u8def\u7ebf\u56fe\u9a8c\u8bc1',
        ],
        speakerNotes: '',
        visualIntent: '',
        contentStrategy: undefined,
      }],
    }), 'zh-CN')).toBe(true);

    expect(slideSpecMatchesLanguage(makeSpec({
      language: 'zh-CN',
      title: '\u878d\u8d44',
      templatePack: { ...makeSpec().templatePack, name: '', rhythm: '', proofPattern: '' },
      slides: [{
        type: 'cover',
        title: '\u878d\u8d44',
        bullets: ['\u589e\u957f'],
      }],
    }), 'zh-CN')).toBe(false);
  });

  it('rejects education drift when the prompt does not ask for education', () => {
    const spec = makeSpec({
      title: 'K12 education growth deck',
      slides: [{ ...makeSpec().slides[0]!, title: 'School classroom adoption', bullets: ['Course delivery'] }],
    });

    expect(slideSpecMatchesPromptAnchors(spec, {
      prompt: 'Create an investor pitch deck for Taolong AI.',
      scenario: 'pitch',
    })).toBe(false);
  });

  it('requires pitch anchors for pitch scenarios and accepts them when present', () => {
    const withoutAnchor = makeSpec({
      title: 'Taolong AI product overview',
      templatePack: {
        ...makeSpec().templatePack,
        name: 'Product Story',
        rhythm: 'workflow quality adoption rhythm',
        proofPattern: 'workflow quality adoption proof',
      },
      slides: [{
        type: 'cover',
        title: 'Workflow quality overview',
        bullets: ['Product value'],
      }],
    });

    expect(slideSpecMatchesPromptAnchors(withoutAnchor, {
      prompt: 'Create a pitch deck for Taolong AI.',
      scenario: 'pitch',
    })).toBe(false);
    expect(slideSpecMatchesPromptAnchors(makeSpec(), {
      prompt: 'Create a pitch deck for Taolong AI.',
      scenario: 'pitch',
    })).toBe(true);
  });
});
