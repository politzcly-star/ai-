import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';

import {
  createPptAgentDelivery,
  createPptAgentRevisionDelivery,
  detectLanguageAndOutputPolicy,
} from '../src/ppt-agent.js';
import { createCleanGeometricR11Spec } from '../src/ai/ppt/clean-geometric-r11.js';
import { createProductionR11Ledger } from '../src/ai/ppt/production-visual-compiler.js';

const productionEvidenceCounts = [1, 1, 3, 3, 4, 3, 3, 3, 2, 1] as const;

function testEvidenceUnits(index: number, language: 'zh' | 'en' = 'zh') {
  return Array.from({ length: productionEvidenceCounts[index]! }, (_, unitIndex) => ({
    id: `unit-${index + 1}-${unitIndex + 1}`,
    claim: language === 'zh' ? `第${index + 1}页要点${unitIndex + 1}` : `P${index + 1} point ${unitIndex + 1}`,
    evidence: language === 'zh' ? `第${index + 1}页证据${unitIndex + 1}` : `P${index + 1} evidence ${unitIndex + 1}`,
    action: language === 'zh' ? `推进动作${unitIndex + 1}` : `Advance action ${unitIndex + 1}`,
  }));
}

function productionReadyPlannerSpec() {
  const planned = createCleanGeometricR11Spec();
  const roleUnits = [
    undefined,
    ['输入信号', '共同焦点', '管理判断'],
    ['核心结论', '支持依据', '执行动作'],
    ['数据起点', '阶段变化', '优先方向'],
    ['确认需求', '完成生成', '验收结果'],
    ['人工救火', '标准流程', '重复判断', '直接复用', '结果失散', '持续复盘'],
    ['验证路径', '扩展范围', '复盘结果'],
    ['模型能力', '工作场景', '交付结果'],
    ['经营周报场景', '偏差证据进入复盘', '负责人锁定纠偏期限'],
    ['选择试点', '明确负责人'],
  ] as const;
  planned.slides = planned.slides.map((slide, index) => ({
    ...slide,
    subtitle: slide.subtitle || `第 ${index + 1} 页说明`,
    bullets: roleUnits[index] ? [...roleUnits[index]!] : slide.bullets,
    evidenceUnits: testEvidenceUnits(index),
    ...(index === 3 ? { chart: { title: '季度信号', labels: ['Q1', 'Q2', 'Q3'], values: [32, 51, 74] } } : {}),
  }));
  return planned;
}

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
    expect(delivery.previewHtml).toContain('data-blueprint="cover"');
    expect(delivery.previewHtml).toContain('data-blueprint="opener"');
    expect(delivery.previewHtml).toContain('data-blueprint="capability-matrix"');
    expect(delivery.previewHtml).toContain('data-blueprint="closing"');
    expect(delivery.spec.templatePack.id).toBe('capital-story');
    expect(delivery.spec.visualSystemId).toBe('clean-geometric');
    expect((delivery.previewHtml.match(/data-blueprint=/g) ?? [])).toHaveLength(10);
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

  it('admits Executive Editorial native role markers through the same production quality gate', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '请生成一份 10 页中文 AI 产品战略汇报 PPT，面向管理层说明机会、选择、证据、能力建设和下一步行动。',
      projectName: '淘龙 AI',
      visualSystemId: 'executive-editorial',
    });

    expect(delivery.spec.visualSystemId).toBe('executive-editorial');
    expect((delivery.previewHtml.match(/data-role=/g) ?? [])).toHaveLength(10);
    expect(delivery.checks.previewVisualBlocks).toBe(10);
    expect(delivery.checks.visualPolishScore).toBeGreaterThanOrEqual(82);
    expect(delivery.checks.visualUsabilityScore).toBeGreaterThanOrEqual(84);
    expect(delivery.checks.templateFitScore).toBeGreaterThanOrEqual(78);
  });

  it('recompiles real Clean and Executive generation output through revision without changing role contracts', async () => {
    for (const visualSystemId of ['clean-geometric', 'executive-editorial'] as const) {
      const generated = await createPptAgentDelivery({
        prompt: '请生成十页中文 AI 产品战略汇报 PPT，说明机会、证据、能力建设和下一步行动。',
        projectName: '淘龙 AI',
        visualSystemId,
      });
      const revisedSource = JSON.parse(JSON.stringify(generated.spec)) as typeof generated.spec;
      revisedSource.slides[2] = {
        ...revisedSource.slides[2]!,
        title: visualSystemId === 'clean-geometric' ? '修订结论：先验证可靠交付' : '修订结论：聚焦可靠交付',
      };
      const revised = await createPptAgentRevisionDelivery({ spec: revisedSource });
      expect(revised.spec.visualSystemId).toBe(visualSystemId);
      expect(revised.spec.slides).toHaveLength(10);
      expect(revised.previewHtml).toContain(revisedSource.slides[2]!.title);
      const zip = await JSZip.loadAsync(revised.pptxBuffer);
      expect(await zip.file('ppt/slides/slide3.xml')!.async('string')).toContain(revisedSource.slides[2]!.title);
      expect(revised.checks.genericPlaceholderCount).toBe(0);
      expect(revised.checks.duplicateTitleCount).toBe(0);
    }
  });

  it('preserves all six comparison facts through planner coercion and production compilation', async () => {
    const planned = productionReadyPlannerSpec();
    planned.scenario = 'annual';
    const comparisonFacts = ['人工救火', '标准流程', '重复判断', '直接复用', '结果失散', '持续复盘'];
    planned.slides[5] = { ...planned.slides[5]!, type: 'comparison', bullets: comparisonFacts };
    const delivery = await createPptAgentDelivery({
      prompt: '请生成一份 10 页中文年度经营复盘 PPT。',
      projectName: '淘龙 AI',
      visualSystemId: 'clean-geometric',
      planner: async () => JSON.stringify(planned),
    });
    expect(delivery.spec.slides[5]!.bullets).toEqual(comparisonFacts);
    const comparison = createProductionR11Ledger('comparison', delivery.spec.slides[5]!);
    const rowCopy = comparison.items
      .filter(item => /option-[ab]-row/.test(item.slot))
      .map(item => item.text);
    expect(rowCopy).toEqual(comparisonFacts);
    expect(new Set(rowCopy).size).toBe(6);
  });

  it('fails closed when the total deadline expires after planner return and before local rendering', async () => {
    const controller = new AbortController();
    const planned = productionReadyPlannerSpec();
    let now = 10;
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => now);

    try {
      await expect(createPptAgentDelivery({
        prompt: 'Create a ten-slide annual review PPT.',
        projectName: 'Taolong AI',
        visualSystemId: 'clean-geometric',
        signal: controller.signal,
        deadlineAt: 100,
        planner: async () => {
          now = 100;
          return JSON.stringify(planned);
        },
      })).rejects.toMatchObject({ status: 504 });
      expect(controller.signal.aborted).toBe(false);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('honors explicit PPT language over input language', () => {
    expect(detectLanguageAndOutputPolicy('帮我做一个 8 页产品介绍 PPT，PPT 内容用英文。').pptLanguage).toBe('en-US');
    expect(detectLanguageAndOutputPolicy('Create a product deck, but write the PPT in Chinese.').pptLanguage).toBe('zh-CN');
  });

  it('recognizes Chinese slide counts and rejects unsupported eight- and twelve-page requests', async () => {
    await expect(createPptAgentDelivery({ prompt: '请生成八页年度经营复盘 PPT。' })).rejects.toThrow(/exactly 10 slides/);
    await expect(createPptAgentDelivery({ prompt: '请生成十二页年度经营复盘 PPT。' })).rejects.toThrow(/exactly 10 slides/);
    await expect(createPptAgentDelivery({ prompt: '请生成十页年度经营复盘 PPT。' })).resolves.toMatchObject({
      spec: { slides: expect.arrayContaining([expect.any(Object)]) },
    });
  });

  it('rejects a title-only ten-page planner payload before repair can invent evidence', async () => {
    const planned = productionReadyPlannerSpec();
    planned.scenario = 'annual';
    planned.slides = planned.slides.map((slide, index) => ({ type: slide.type, title: `年度判断第${index + 1}页` }));
    await expect(createPptAgentDelivery({
      prompt: '请生成十页年度经营复盘 PPT。',
      planner: async () => planned,
    })).rejects.toThrow(/evidenceUnits is required/);
  });

  it('uses the approved deterministic visual system when a production planner payload is rejected', async () => {
    const planned = productionReadyPlannerSpec();
    planned.scenario = 'annual';
    planned.slides = planned.slides.map((slide, index) => ({ type: slide.type, title: `年度判断第 ${index + 1} 页` }));

    const delivery = await createPptAgentDelivery({
      prompt: '请生成十页年度经营复盘 PPT。',
      planner: async () => planned,
      fallbackOnPlannerError: true,
    });

    expect(delivery.modelEnhanced).toBe(false);
    expect(delivery.plannerFallback).toEqual({ phase: 'model_output', reason: 'planner_output_rejected' });
    expect(delivery.checks.slideCount).toBe(10);
  });

  it('does not hide provider failures behind the production planner fallback', async () => {
    await expect(createPptAgentDelivery({
      prompt: '请生成十页年度经营复盘 PPT。',
      planner: async () => { throw new Error('provider transport failed'); },
      fallbackOnPlannerError: true,
    })).rejects.toThrow('provider transport failed');
  });

  it('rejects overlong planner title, bullet, and strategy copy instead of truncating it', async () => {
    const cases = [
      (planned: ReturnType<typeof productionReadyPlannerSpec>) => { planned.slides[2]!.title = '长'.repeat(77); },
      (planned: ReturnType<typeof productionReadyPlannerSpec>) => { planned.slides[2]!.bullets![0] = '长'.repeat(97); },
      (planned: ReturnType<typeof productionReadyPlannerSpec>) => {
        planned.slides[2]!.contentStrategy = { role: '结论', decisionQuestion: '是否行动', message: '长'.repeat(111), evidence: '三项独立证据', takeaway: '明确下一步' };
      },
    ];
    for (const mutate of cases) {
      const planned = productionReadyPlannerSpec();
      planned.scenario = 'annual';
      mutate(planned);
      await expect(createPptAgentDelivery({
        prompt: '请生成十页年度经营复盘 PPT。',
        planner: async () => planned,
      })).rejects.toThrow(/never truncated/);
    }
  });

  it('rejects string, non-finite, and out-of-range planner chart values before normalization', async () => {
    const invalidValues: unknown[][] = [['20', '40', '60'], [20, Number.POSITIVE_INFINITY, 60], [20, 101, 60]];
    for (const values of invalidValues) {
      const planned = productionReadyPlannerSpec();
      planned.scenario = 'annual';
      planned.slides[3]!.chart = { ...planned.slides[3]!.chart!, values: values as number[] };
      await expect(createPptAgentDelivery({
        prompt: '请生成十页年度经营复盘 PPT。',
        planner: async () => planned,
      })).rejects.toThrow(/never coerced or clamped/);
    }
  });

  it('rejects excess bullets and invalid metrics before normalization can discard or truncate them', async () => {
    const mutations = [
      (planned: ReturnType<typeof productionReadyPlannerSpec>) => { planned.slides[2]!.bullets = ['一', '二', '三', '四', '五']; },
      (planned: ReturnType<typeof productionReadyPlannerSpec>) => { planned.slides[3]!.metrics = [1, 2, 3, 4].map((value) => ({ label: `指标${value}`, value: String(value) })); },
      (planned: ReturnType<typeof productionReadyPlannerSpec>) => { planned.slides[3]!.metrics = [{ label: '长'.repeat(27), value: '42' }]; },
      (planned: ReturnType<typeof productionReadyPlannerSpec>) => { planned.slides[3]!.metrics = [{ label: '有效指标', value: '' }]; },
      (planned: ReturnType<typeof productionReadyPlannerSpec>) => { planned.slides[3]!.metrics = [{ label: 'placeholder', value: '42' }]; },
    ];
    for (const mutate of mutations) {
      const planned = productionReadyPlannerSpec();
      planned.scenario = 'annual';
      mutate(planned);
      await expect(createPptAgentDelivery({
        prompt: '请生成十页年度经营复盘 PPT。',
        planner: async () => planned,
      })).rejects.toThrow(/never discarded|never truncated|required|unsafe placeholder/);
    }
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
          evidenceUnits: testEvidenceUnits(index),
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
      prompt: '帮我做一个 10 页产品介绍 PPT，PPT 内容用英文。',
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
          { type: 'section', title: 'The user problem is delivery quality', subtitle: 'Speed is not enough', bullets: ['Drafts are not deliverables', 'Teams need reviewable files', 'Quality needs a repeatable gate'] },
          { type: 'big-number', title: 'Three numbers frame the product value', metrics: [{ value: '10x', label: 'Faster delivery' }, { value: '8-12', label: 'Slides per deck' }, { value: '6+', label: 'Layout types' }] },
          { type: 'matrix', title: 'Core capabilities compound together', bullets: ['Prompt understanding', 'Structured spec', 'PPTX rendering', 'Quality checks'] },
          { type: 'comparison', title: 'A project team can move from prompt to file', subtitle: 'One practical workflow', bullets: ['Manual assembly', 'Structured planning', 'Scattered review', 'Shared preview', 'One-off output', 'Reusable PPTX'] },
          { type: 'process', title: 'A governed workflow turns intent into delivery', bullets: ['Capture intent', 'Validate structure', 'Deliver the file'] },
          { type: 'comparison', title: 'Reusable delivery beats one-off assembly', bullets: ['Manual', 'System', 'Repeated', 'Reusable', 'Opaque', 'Reviewable'] },
          { type: 'roadmap', title: 'The roadmap moves from file delivery to templates', bullets: ['Phase 1', 'Phase 1.5', 'Template layer', 'Evaluation layer'] },
          { type: 'closing', title: 'Start with a pilot deck', subtitle: 'Measure quality, not just speed' },
        ].map((slide, index) => ({ ...slide, evidenceUnits: testEvidenceUnits(index, 'en') })),
      }),
    });

    expect(delivery.modelEnhanced).toBe(true);
    expect(delivery.spec.language).toBe('en-US');
    expect(delivery.spec.slides).toHaveLength(10);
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
    expect(delivery.previewHtml).toContain('data-blueprint="capability-matrix"');
    expect(delivery.spec.templatePack.id).toBe('product-system');
    expect(delivery.spec.visualSystemId).toBe('clean-geometric');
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
      expect(delivery.previewHtml).toContain('data-blueprint="cover"');
      expect(delivery.previewHtml).toContain('data-blueprint="closing"');
      expect(delivery.spec.visualSystemId).toBe('clean-geometric');
    }
  });

  it('renders brand strategy decks as audience-facing studio previews', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: '\u8bf7\u751f\u6210\u4e00\u4efd 10 \u9875\u4e2d\u6587\u54c1\u724c\u5347\u7ea7\u65b9\u6848 PPT\uff0c\u4e3b\u9898\u662f\u201c\u6dd8\u9f99 AI \u54c1\u724c\u5b9a\u4f4d\u4e0e\u89c6\u89c9\u5347\u7ea7\u63d0\u6848\u201d\u3002',
      projectName: '\u6dd8\u9f99 AI',
    });

    expect(delivery.spec.scenario).toBe('brand');
    expect(delivery.spec.templatePack.id).toBe('brand-studio');
    expect(delivery.previewHtml).toContain('data-blueprint="capability-matrix"');
    expect(delivery.previewHtml).toContain('data-blueprint="comparison"');
    expect(delivery.previewHtml).not.toContain('\u9875\u9762\u4efb\u52a1');
    expect(delivery.previewHtml).not.toContain('\u51b3\u7b56\u95ee\u9898');
    expect(delivery.previewHtml).not.toContain('\u5173\u952e\u7ed3\u8bba');
    expect(delivery.checks.visualUsabilityScore).toBeGreaterThanOrEqual(84);
    expect(delivery.checks.visualSignatureScore).toBeGreaterThanOrEqual(75);
  });

  it('preserves industry scenarios inside the safe default visual system', async () => {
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

    expect(finance.spec.scenario).toBe('finance');
    expect(healthcare.spec.scenario).toBe('healthcare');
    expect(event.spec.scenario).toBe('event');
    expect(new Set([finance.spec.theme.primaryColor, healthcare.spec.theme.primaryColor, event.spec.theme.primaryColor])).toEqual(new Set(['0B5FFF']));
    expect(finance.spec.visualSystemId).toBe('clean-geometric');
    expect(healthcare.spec.visualSystemId).toBe('clean-geometric');
    expect(event.spec.visualSystemId).toBe('clean-geometric');
    expect(event.previewHtml).toContain('data-blueprint="data"');
    expect(finance.previewHtml).toContain('data-blueprint="data"');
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
    expect(pitch.previewHtml).toContain('data-blueprint="synthesis"');
    expect(training.previewHtml).toContain('data-blueprint="synthesis"');
    expect(franchise.previewHtml).toContain('data-blueprint="synthesis"');
    expect(new Set([signature(pitch), signature(training), signature(franchise)]).size).toBe(3);
    expect([pitch.previewHtml, training.previewHtml, franchise.previewHtml].join('\n')).not.toMatch(/```|\{\s*"slides"|tool_call|stack trace/i);
  });
});
