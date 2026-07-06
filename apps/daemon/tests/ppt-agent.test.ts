import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import {
  createPptAgentDelivery,
  detectLanguageAndOutputPolicy,
} from '../src/ppt-agent.js';

describe('ppt-agent', () => {
  it('generates a Chinese PPTX deck with preview HTML and stronger quality gates', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '帮我做一个 10 页的淘龙 AI 平台融资路演 PPT，科技感，橙色品牌风格。',
      projectName: '淘龙 AI',
    });

    expect(delivery.spec.language).toBe('zh-CN');
    expect(delivery.spec.slides).toHaveLength(10);
    expect(delivery.checks.layoutVariety).toBeGreaterThanOrEqual(6);
    expect(delivery.checks.designComplexity).toBeGreaterThanOrEqual(24);
    expect(delivery.checks.genericPlaceholderCount).toBe(0);
    expect(delivery.checks.duplicateTitleCount).toBe(0);
    expect(delivery.checks.slidesWithSpeakerNotes).toBeGreaterThanOrEqual(8);
    expect(delivery.checks.structuredVisualSlides).toBeGreaterThanOrEqual(4);
    expect(delivery.checks.previewVisualBlocks).toBeGreaterThanOrEqual(4);
    expect(delivery.checks.visualPolishScore).toBeGreaterThanOrEqual(82);
    expect(delivery.checks.visualRichnessScore).toBeGreaterThanOrEqual(82);
    expect(delivery.checks.visualUsabilityScore).toBeGreaterThanOrEqual(84);
    expect(delivery.checks.templateFitScore).toBeGreaterThanOrEqual(78);
    expect(delivery.checks.narrativeQualityScore).toBeGreaterThanOrEqual(78);
    expect(delivery.checks.contentDensityScore).toBeGreaterThanOrEqual(72);
    expect(delivery.checks.scenarioFitScore).toBeGreaterThanOrEqual(68);
    expect(delivery.checks.visualSignatureScore).toBeGreaterThanOrEqual(75);
    expect(delivery.pptxBuffer.length).toBeGreaterThan(12_000);
    expect(delivery.previewHtml).toContain('<section class="slide cover is-dark composition-investor-cinema"');
    expect(delivery.previewHtml).toContain('data-scenario="pitch"');
    expect(delivery.spec.templatePack.id).toBe('capital-story');
    expect(delivery.previewHtml).toContain('data-template-pack="capital-story"');
    expect(delivery.previewHtml).toContain('data-composition="investor-cinema"');
    expect(delivery.previewHtml).toContain('data-template-polish="phase110"');
    expect(delivery.previewHtml).toContain('data-content-phase="phase111"');
    expect(delivery.previewHtml).toContain('data-visual-usability="phase4"');
    expect(delivery.previewHtml).toContain('data-usability-layer="phase4-reading-spine"');
    expect(delivery.previewHtml).toContain('class="visual-usability-rail"');
    expect(delivery.previewHtml).toContain('@media (max-width:720px)');
    expect(delivery.previewHtml).toContain('data-content-strategy="message-evidence-takeaway"');
    expect(delivery.previewHtml).toContain('class="narrative-strip"');
    expect(delivery.previewHtml).toContain('data-template-visual="trajectory"');
    expect(delivery.previewHtml).toContain('class="template-hero template-hero-trajectory"');
    expect(delivery.previewHtml).toContain('class="template-pack"');
    expect(delivery.previewHtml).toContain('data-polish="phase18"');
    expect(delivery.previewHtml).toContain('class="master-frame"');
    expect(delivery.previewHtml).toContain('class="motif motif-pitch"');
    expect(delivery.previewHtml).toContain('class="insight-strip"');
    expect(delivery.previewHtml).toContain('.insight-strip { position:absolute; width:1px; height:1px; overflow:hidden;');
    expect(delivery.previewHtml).toContain('.speaker-note { position:absolute; width:1px; height:1px; overflow:hidden;');
    expect(delivery.previewHtml).toContain('data-layout="chart"');
    expect(delivery.previewHtml).toContain('class="scenario-badge"');
    expect(delivery.previewHtml).toContain('class="chart-preview"');
    expect(delivery.previewHtml).toContain('class="speaker-note"');
    expect(delivery.spec.slides.every((slide) => slide.contentStrategy?.message && slide.contentStrategy.evidence && slide.contentStrategy.takeaway)).toBe(true);
    expect(delivery.message).toContain('生成 10 页 PPT');

    const zip = await JSZip.loadAsync(delivery.pptxBuffer);
    const slideFiles = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name));
    expect(slideFiles).toHaveLength(10);
  });

  it('does not classify a clean pitch deck as an education theme', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '\u5e2e\u6211\u505a\u4e00\u4e2a 10 \u9875\u7684\u6dd8\u9f99 AI \u5e73\u53f0\u878d\u8d44\u8def\u6f14 PPT\uff0c\u9875\u9762\u6e05\u723d\uff0c\u6a59\u8272\u54c1\u724c\u98ce\u683c\u3002',
      projectName: '\u6dd8\u9f99 AI',
    });

    expect(delivery.spec.language).toBe('zh-CN');
    expect(delivery.spec.scenario).toBe('pitch');
    expect(delivery.spec.theme.id).not.toBe('education-fresh');
    expect(delivery.previewHtml).not.toContain('\u6559\u80b2\u6e05\u723d');
  });

  it('uses English PPT content for English input by default', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: 'Create a 10-slide investor pitch deck for Taolong AI, tech style, orange brand color.',
      projectName: 'Taolong AI',
    });

    expect(delivery.spec.language).toBe('en-US');
    expect(delivery.responseLanguage).toBe('en-US');
    expect(delivery.spec.slides[1]?.type).toBe('agenda');
    expect(delivery.checks.contentDensityScore).toBeGreaterThanOrEqual(72);
    expect(delivery.checks.visualPolishScore).toBeGreaterThanOrEqual(82);
    expect(delivery.checks.visualRichnessScore).toBeGreaterThanOrEqual(82);
    expect(delivery.checks.visualUsabilityScore).toBeGreaterThanOrEqual(84);
    expect(delivery.checks.templateFitScore).toBeGreaterThanOrEqual(78);
    expect(delivery.checks.narrativeQualityScore).toBeGreaterThanOrEqual(78);
    expect(delivery.checks.scenarioFitScore).toBeGreaterThanOrEqual(68);
    expect(delivery.checks.visualSignatureScore).toBeGreaterThanOrEqual(75);
    expect(delivery.message).toContain('Done.');
  });

  it('honors explicit PPT language over input language', () => {
    expect(detectLanguageAndOutputPolicy('帮我做一个 8 页产品介绍 PPT，PPT 内容用英文。').pptLanguage).toBe('en-US');
    expect(detectLanguageAndOutputPolicy('Create a product deck, but write the PPT in Chinese.').pptLanguage).toBe('zh-CN');
  });

  it('falls back when the model planner violates the requested PPT language', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '\u5e2e\u6211\u505a\u4e00\u4e2a 10 \u9875\u7684\u6dd8\u9f99 AI \u5e73\u53f0\u878d\u8d44\u8def\u6f14 PPT\uff0c\u79d1\u6280\u611f\uff0c\u6a59\u8272\u54c1\u724c\u98ce\u683c\u3002',
      projectName: '\u6dd8\u9f99 AI',
      planner: async () => JSON.stringify({
        title: 'Taolong AI Investor Pitch Deck',
        language: 'en-US',
        scenario: 'pitch',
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
          { type: 'cover', title: 'Taolong AI investor pitch' },
          { type: 'agenda', title: 'Three things this deck proves', bullets: ['Market', 'Product', 'Funding'] },
          { type: 'section', title: 'The market window is open' },
          { type: 'big-number', title: 'The opportunity supports a platform company' },
          { type: 'content', title: 'Users need deliverable outcomes' },
          { type: 'comparison', title: 'Taolong turns generation into file delivery' },
          { type: 'chart', title: 'Commercialization scales by use case', chart: { title: 'Growth', labels: ['A', 'B'], values: [30, 70] } },
          { type: 'matrix', title: 'The moat combines model and workflow' },
          { type: 'roadmap', title: 'The next 12 months prove repeatable growth' },
          { type: 'closing', title: 'Funding accelerates product proof' },
        ],
      }),
    });

    expect(delivery.modelEnhanced).toBe(false);
    expect(delivery.spec.language).toBe('zh-CN');
    expect(delivery.responseLanguage).toBe('zh-CN');
    expect(/[\u3400-\u9fff]/.test(delivery.spec.slides[0]?.title ?? '')).toBe(true);
    expect(delivery.message).toContain('PPT \u5185\u5bb9\u4e3a\u4e2d\u6587');
  });

  it('falls back when model content drifts into an unsupported domain', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '\u5e2e\u6211\u505a\u4e00\u4e2a 10 \u9875\u7684\u6dd8\u9f99 AI \u5e73\u53f0\u878d\u8d44\u8def\u6f14 PPT\uff0c\u79d1\u6280\u611f\uff0c\u6a59\u8272\u54c1\u724c\u98ce\u683c\u3002',
      projectName: '\u6dd8\u9f99 AI',
      planner: async () => JSON.stringify({
        title: '\u6dd8\u9f99 AI\uff1a\u8ba9 K12 \u6559\u80b2\u667a\u80fd\u771f\u6b63\u53ef\u843d\u5730',
        language: 'zh-CN',
        scenario: 'pitch',
        theme: {
          id: 'investor-dark',
          style: '\u79d1\u6280\u6a59\u8272',
          primaryColor: 'F97316',
          accentColor: 'FED7AA',
          backgroundColor: '111827',
          textColor: 'F8FAFC',
          fontFamily: 'Microsoft YaHei',
        },
        slides: Array.from({ length: 10 }, (_, index) => ({
          type: index === 0 ? 'cover' : index === 9 ? 'closing' : 'content',
          title: `K12 \u6559\u80b2\u667a\u80fd\u7b2c ${index + 1} \u9875`,
          bullets: ['\u6559\u5b66\u573a\u666f', '\u8bfe\u5802\u63d0\u6548', '\u5b66\u6821\u843d\u5730'],
          speakerNotes: '\u8fd9\u4e00\u9875\u8bb2\u6559\u80b2\u4e1a\u52a1\u3002',
        })),
      }),
    });

    const allText = delivery.spec.slides.map((slide) => [slide.title, slide.subtitle, ...(slide.bullets ?? [])].join(' ')).join(' ');
    expect(delivery.modelEnhanced).toBe(false);
    expect(delivery.spec.language).toBe('zh-CN');
    expect(delivery.spec.title).toContain('\u878d\u8d44\u8def\u6f14');
    expect(allText).not.toMatch(/K\s*12|\u6559\u80b2|\u6559\u5b66|\u8bfe\u5802|\u5b66\u6821/i);
  });

  it('uses a model-planned SlideSpec when the planner returns valid JSON', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '帮我做一个 8 页产品介绍 PPT，PPT 内容用英文。',
      projectName: 'Taolong AI',
      planner: async () => JSON.stringify({
        title: 'Taolong AI Product Deck',
        language: 'en-US',
        scenario: 'product',
        theme: {
          id: 'minimal-orange',
          style: 'minimal orange',
          primaryColor: 'F97316',
          accentColor: 'FED7AA',
          backgroundColor: 'FFFFFF',
          textColor: '111827',
          fontFamily: 'Aptos',
        },
        slides: [
          { type: 'cover', title: 'Taolong AI turns ideas into deliverable files', subtitle: 'Product overview' },
          { type: 'agenda', title: 'The product story in four parts', bullets: ['Problem', 'Capability', 'Workflow', 'Rollout'] },
          { type: 'section', title: 'The user problem is delivery quality', subtitle: 'Speed is not enough' },
          { type: 'big-number', title: 'Three numbers frame the product value', metrics: [{ value: '10x', label: 'Faster delivery' }, { value: '8-12', label: 'Slides per deck' }, { value: '6+', label: 'Layout types' }] },
          { type: 'matrix', title: 'Core capabilities compound together', bullets: ['Prompt understanding', 'Structured spec', 'PPTX rendering', 'Quality checks'] },
          { type: 'case-study', title: 'A project team can move from prompt to file', subtitle: 'One practical workflow', bullets: ['Describe the deck', 'Preview the result', 'Download PPTX'] },
          { type: 'roadmap', title: 'The roadmap moves from file delivery to templates', bullets: ['Phase 1', 'Phase 1.5', 'Template layer', 'Evaluation layer'] },
          { type: 'closing', title: 'Start with a pilot deck', subtitle: 'Measure quality, not just speed' },
        ],
      }),
    });

    expect(delivery.modelEnhanced).toBe(true);
    expect(delivery.spec.language).toBe('en-US');
    expect(delivery.spec.slides).toHaveLength(8);
    expect(delivery.spec.slides[4]?.type).toBe('matrix');
    expect(delivery.checks.layoutVariety).toBeGreaterThanOrEqual(6);
    expect(delivery.checks.designComplexity).toBeGreaterThanOrEqual(24);
    expect(delivery.checks.previewVisualBlocks).toBeGreaterThanOrEqual(4);
    expect(delivery.checks.visualPolishScore).toBeGreaterThanOrEqual(82);
    expect(delivery.checks.visualRichnessScore).toBeGreaterThanOrEqual(82);
    expect(delivery.checks.visualUsabilityScore).toBeGreaterThanOrEqual(84);
    expect(delivery.checks.templateFitScore).toBeGreaterThanOrEqual(78);
    expect(delivery.checks.narrativeQualityScore).toBeGreaterThanOrEqual(78);
    expect(delivery.checks.contentDensityScore).toBeGreaterThanOrEqual(72);
    expect(delivery.checks.scenarioFitScore).toBeGreaterThanOrEqual(68);
    expect(delivery.checks.visualSignatureScore).toBeGreaterThanOrEqual(75);
    expect(delivery.checks.genericPlaceholderCount).toBe(0);
    expect(delivery.previewHtml).toContain('data-layout="matrix"');
    expect(delivery.previewHtml).toContain('data-scenario="product"');
    expect(delivery.spec.templatePack.id).toBe('product-system');
    expect(delivery.previewHtml).toContain('data-template-pack="product-system"');
    expect(delivery.previewHtml).toContain('data-composition="product-system"');
    expect(delivery.previewHtml).toContain('data-template-polish="phase110"');
    expect(delivery.previewHtml).toContain('data-content-phase="phase111"');
    expect(delivery.previewHtml).toContain('data-visual-usability="phase4"');
    expect(delivery.previewHtml).toContain('data-content-strategy="message-evidence-takeaway"');
    expect(delivery.previewHtml).toContain('class="narrative-strip"');
    expect(delivery.previewHtml).toContain('data-template-visual="system"');
    expect(delivery.previewHtml).toContain('class="motif motif-product"');
  });

  it('routes Phase 5-A benchmark domains to dedicated scenarios and template packs', async () => {
    const cases = [
      {
        prompt: '请生成一份 10 页中文财务经营分析 PPT，主题是“某 AI SaaS 公司 2026 年 Q2 财务分析报告”。',
        scenario: 'finance',
        templatePack: 'finance-control',
      },
      {
        prompt: '请生成一份 10 页中文医疗行业解决方案 PPT，主题是“淘龙 AI 医院科室内容管理与智能办公方案”。',
        scenario: 'healthcare',
        templatePack: 'healthcare-trust',
      },
      {
        prompt: '请生成一份 10 页中文政府数字化建设方案 PPT，主题是“城市中小企业 AI 服务平台建设方案”。',
        scenario: 'government',
        templatePack: 'civic-program',
      },
      {
        prompt: '请生成一份 10 页中文活动策划 PPT，主题是“淘龙 AI 城市发布会暨客户体验日”。',
        scenario: 'event',
        templatePack: 'event-command',
      },
      {
        prompt: '请生成一份 10 页中文品牌升级方案 PPT，主题是“淘龙 AI 品牌定位与视觉升级提案”。',
        scenario: 'brand',
        templatePack: 'brand-studio',
      },
    ] as const;

    for (const item of cases) {
      const delivery = await createPptAgentDelivery({
        prompt: item.prompt,
        projectName: '淘龙 AI',
      });

      expect(delivery.spec.language).toBe('zh-CN');
      expect(delivery.spec.slides).toHaveLength(10);
      expect(delivery.spec.scenario).toBe(item.scenario);
      expect(delivery.spec.templatePack.id).toBe(item.templatePack);
      expect(delivery.checks.scenarioFitScore).toBeGreaterThanOrEqual(85);
      expect(delivery.previewHtml).toContain(`data-scenario="${item.scenario}"`);
      expect(delivery.previewHtml).toContain(`data-template-pack="${item.templatePack}"`);
      expect(delivery.previewHtml).toContain(`class="motif motif-${item.scenario}"`);
    }
  });

  it('renders brand strategy decks as audience-facing studio previews', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '\u8bf7\u751f\u6210\u4e00\u4efd 10 \u9875\u4e2d\u6587\u54c1\u724c\u5347\u7ea7\u65b9\u6848 PPT\uff0c\u4e3b\u9898\u662f\u201c\u6dd8\u9f99 AI \u54c1\u724c\u5b9a\u4f4d\u4e0e\u89c6\u89c9\u5347\u7ea7\u63d0\u6848\u201d\u3002',
      projectName: '\u6dd8\u9f99 AI',
    });

    expect(delivery.spec.scenario).toBe('brand');
    expect(delivery.spec.templatePack.id).toBe('brand-studio');
    expect(delivery.previewHtml).toContain('data-brand-visual="moodboard"');
    expect(delivery.previewHtml).toContain('class="matrix-preview brand-moodboard-preview"');
    expect(delivery.previewHtml).toContain('class="comparison-preview brand-positioning-preview"');
    expect(delivery.previewHtml).toContain('.visual-usability-rail { position:absolute; width:1px; height:1px; overflow:hidden;');
    expect(delivery.previewHtml).not.toContain('\u9875\u9762\u4efb\u52a1');
    expect(delivery.previewHtml).not.toContain('\u51b3\u7b56\u95ee\u9898');
    expect(delivery.previewHtml).not.toContain('\u5173\u952e\u7ed3\u8bba');
    expect(delivery.checks.visualUsabilityScore).toBeGreaterThanOrEqual(84);
    expect(delivery.checks.visualSignatureScore).toBeGreaterThanOrEqual(75);
  });

  it('uses distinct visual systems for industry scenarios', async () => {
    const finance = await createPptAgentDelivery({
      prompt: '\u8bf7\u751f\u6210\u4e00\u4efd 10 \u9875\u4e2d\u6587\u8d22\u52a1\u7ecf\u8425\u5206\u6790 PPT\uff0c\u4e3b\u9898\u662f\u201c\u67d0 AI SaaS \u516c\u53f8 2026 \u5e74 Q2 \u8d22\u52a1\u5206\u6790\u62a5\u544a\u201d\u3002',
      projectName: '\u6dd8\u9f99 AI',
    });
    const healthcare = await createPptAgentDelivery({
      prompt: '\u8bf7\u751f\u6210\u4e00\u4efd 10 \u9875\u4e2d\u6587\u533b\u7597\u884c\u4e1a\u89e3\u51b3\u65b9\u6848 PPT\uff0c\u4e3b\u9898\u662f\u201c\u6dd8\u9f99 AI \u533b\u9662\u79d1\u5ba4\u5185\u5bb9\u7ba1\u7406\u4e0e\u667a\u80fd\u529e\u516c\u65b9\u6848\u201d\u3002',
      projectName: '\u6dd8\u9f99 AI',
    });
    const event = await createPptAgentDelivery({
      prompt: '\u8bf7\u751f\u6210\u4e00\u4efd 10 \u9875\u4e2d\u6587\u6d3b\u52a8\u7b56\u5212 PPT\uff0c\u4e3b\u9898\u662f\u201c\u6dd8\u9f99 AI \u57ce\u5e02\u53d1\u5e03\u4f1a\u66a8\u5ba2\u6237\u4f53\u9a8c\u65e5\u201d\u3002',
      projectName: '\u6dd8\u9f99 AI',
    });

    expect(finance.spec.theme.primaryColor).toBe('0F766E');
    expect(healthcare.spec.theme.primaryColor).toBe('2563EB');
    expect(event.spec.theme.primaryColor).toBe('E11D48');
    expect(new Set([finance.spec.theme.primaryColor, healthcare.spec.theme.primaryColor, event.spec.theme.primaryColor]).size).toBe(3);
    expect(finance.previewHtml).toContain('data-visual-system="finance"');
    expect(healthcare.previewHtml).toContain('data-visual-system="healthcare"');
    expect(event.previewHtml).toContain('data-visual-system="event"');
    expect(event.previewHtml).toContain('class="slide big-number is-dark');
    expect(finance.previewHtml).toContain('class="slide chart is-light');
  });

  it('renders finance charts with business units instead of fake percent labels', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '\u8bf7\u751f\u6210\u4e00\u4efd 10 \u9875\u4e2d\u6587\u8d22\u52a1\u7ecf\u8425\u5206\u6790 PPT\uff0c\u4e3b\u9898\u662f\u201c\u67d0 AI SaaS \u516c\u53f8 2026 \u5e74 Q2 \u8d22\u52a1\u5206\u6790\u62a5\u544a\u201d\u3002',
      projectName: '\u6dd8\u9f99 AI',
      planner: async () => JSON.stringify({
        title: '\u67d0 AI SaaS \u516c\u53f8 2026 \u5e74 Q2 \u8d22\u52a1\u5206\u6790\u62a5\u544a',
        language: 'zh-CN',
        scenario: 'finance',
        theme: {
          id: 'minimal-orange',
          style: '\u8d22\u52a1\u4eea\u8868\u76d8',
          primaryColor: '0F766E',
          accentColor: 'F59E0B',
          backgroundColor: 'F8FAFC',
          textColor: '0F172A',
          fontFamily: 'Microsoft YaHei',
        },
        slides: [
          { type: 'cover', title: '\u8d22\u52a1\u5206\u6790\u62a5\u544a' },
          { type: 'agenda', title: '\u8d22\u52a1\u7ed3\u8bba\u9700\u8981\u56de\u5230\u7ecf\u8425\u52a8\u4f5c' },
          {
            type: 'chart',
            title: '\u7ecf\u8425\u6027\u73b0\u91d1\u6d41\u5065\u5eb7\uff0c\u4f46\u6295\u8d44\u6027\u73b0\u91d1\u6d41\u6301\u7eed\u51c0\u6d41\u51fa',
            subtitle: '\u7528\u8d8b\u52bf\u56fe\u8868\u8fbe\u9636\u6bb5\u6027\u589e\u957f\u903b\u8f91',
            chart: {
              title: 'Q2 \u73b0\u91d1\u6d41\u6784\u6210\uff08\u4e07\u5143\uff09',
              labels: ['\u671f\u521d\u73b0\u91d1', '\u7ecf\u8425\u6027\u73b0\u91d1\u6d41', '\u6295\u8d44\u6027\u73b0\u91d1\u6d41', '\u878d\u8d44\u6027\u73b0\u91d1\u6d41', '\u671f\u672b\u73b0\u91d1'],
              values: [100, 100, 0, 0, 100],
            },
            bullets: ['\u7ecf\u8425\u73b0\u91d1\u6d41\u4ecd\u662f\u4e3b\u8981\u652f\u6491', '\u6295\u8d44\u548c\u878d\u8d44\u9700\u8981\u66f4\u660e\u786e\u7684\u8282\u594f', '\u9884\u7b97\u52a8\u4f5c\u5e94\u8fdb\u5165\u6708\u5ea6\u590d\u76d8'],
          },
          { type: 'closing', title: '\u628a\u8d22\u52a1\u5206\u6790\u8f6c\u6210\u7ecf\u8425\u52a8\u4f5c' },
        ],
      }),
    });

    expect(delivery.spec.scenario).toBe('finance');
    expect(delivery.previewHtml).toContain('data-chart-unit="\u4e07\u5143"');
    expect(delivery.previewHtml).toContain('128\u4e07\u5143');
    expect(delivery.previewHtml).toContain('.slide.chart h2');
    expect(delivery.previewHtml).not.toContain('100%</i>');
    expect(delivery.previewHtml).not.toContain('0%</i>');
  });

  it('keeps scenario narrative arcs distinct across deck types', async () => {
    const pitch = await createPptAgentDelivery({
      prompt: 'Create a 10-slide investor pitch deck for Taolong AI, tech style, orange brand color.',
      projectName: 'Taolong AI',
    });
    const training = await createPptAgentDelivery({
      prompt: 'Create a 10-slide operator training deck for Taolong AI workflow adoption.',
      projectName: 'Taolong AI',
    });
    const franchise = await createPptAgentDelivery({
      prompt: 'Create a 10-slide franchise partner introduction deck for Taolong AI.',
      projectName: 'Taolong AI',
    });

    const signature = (delivery: Awaited<ReturnType<typeof createPptAgentDelivery>>) => delivery.spec.slides
      .map((slide) => `${slide.type}:${slide.contentStrategy?.role}:${slide.contentStrategy?.decisionQuestion}`)
      .join('|');

    expect(pitch.checks.narrativeQualityScore).toBeGreaterThanOrEqual(78);
    expect(training.checks.narrativeQualityScore).toBeGreaterThanOrEqual(78);
    expect(franchise.checks.narrativeQualityScore).toBeGreaterThanOrEqual(78);
    expect(pitch.previewHtml).toContain('data-content-phase="phase111"');
    expect(training.previewHtml).toContain('data-content-phase="phase111"');
    expect(franchise.previewHtml).toContain('data-content-phase="phase111"');
    expect(new Set([signature(pitch), signature(training), signature(franchise)]).size).toBe(3);
    expect([pitch.previewHtml, training.previewHtml, franchise.previewHtml].join('\n')).not.toMatch(/```|\{\s*"slides"|tool_call|stack trace/i);
  });
});
