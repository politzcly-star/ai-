import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import { assertPlannerAudienceContent, isGenericAudienceResidue } from '../src/ai/ppt/planner-content-contract.js';
import { createPptAgentDelivery, createPptAgentRevisionDelivery } from '../src/ppt-agent.js';

const forbidden = /方案一|方案二|维度一|维度二|维度三|连续证据|明确行动|(?:^|[>\s])取舍(?:[<\s]|$)/;

describe('M7 production planner content contract', () => {
  it('rejects bare generic audience residue without rejecting a concrete subject', () => {
    expect(isGenericAudienceResidue('维度一')).toBe(true);
    expect(isGenericAudienceResidue('方案二依据')).toBe(true);
    expect(isGenericAudienceResidue('对比帮助管理层看清交付取舍')).toBe(false);
    expect(() => assertPlannerAudienceContent({ title: 'AI 产品战略', slides: [{ type: 'comparison', title: '两条交付路径', bullets: ['方案一'] }] as any })).toThrow(/forbidden generic audience residue/);
    expect(() => assertPlannerAudienceContent({ title: 'AI 产品战略', slides: [{ type: 'opener', title: '交付标准', speakerNotes: '方案一' }] as any })).toThrow(/slide 1 speaker notes/);
    expect(() => assertPlannerAudienceContent({ title: 'AI 产品战略', slides: [{ type: 'opener', title: '交付标准', contentStrategy: { role: '维度一' } }] as any })).toThrow(/slide 1 role/);
  });

  it('rejects planner output that omits required production evidence units', async () => {
    const base = await createPptAgentDelivery({ prompt: '请生成十页中文 AI 产品战略汇报 PPT' });
    const planned = JSON.parse(JSON.stringify(base.spec));
    delete planned.visualSystemId;
    delete planned.designCompiler;
    planned.slides.forEach((slide: Record<string, unknown>) => delete slide.evidenceUnits);
    await expect(createPptAgentDelivery({
      prompt: '请生成十页中文 AI 产品战略汇报 PPT',
      planner: async () => planned,
    })).rejects.toThrow(/slide 1 evidenceUnits is required/);
  });

  it('fails closed at the real planner seam before generic copy can be repaired', async () => {
    const base = await createPptAgentDelivery({ prompt: '请生成十页中文 AI 产品战略汇报 PPT' });
    const planned = JSON.parse(JSON.stringify(base.spec));
    delete planned.visualSystemId;
    delete planned.designCompiler;
    planned.slides[5].type = 'comparison';
    planned.slides[5].bullets[0] = '维度一';
    await expect(createPptAgentDelivery({
      prompt: '请生成十页中文 AI 产品战略汇报 PPT',
      planner: async () => planned,
    })).rejects.toThrow(/slide 6 bullet 1 contains forbidden generic audience residue/);
  });

  it.each(['clean-geometric', 'executive-editorial'] as const)('uses concrete no-provider content and retains it through %s revision', async (visualSystemId) => {
    const generated = await createPptAgentDelivery({
      prompt: '请生成十页中文 AI 产品战略汇报 PPT，面向管理层说明内容规划、可编辑 PPTX 与验收闭环。',
      visualSystemId,
    });
    expect(generated.spec.slides).toHaveLength(10);
    expect(generated.previewHtml).not.toMatch(forbidden);
    expect(generated.previewHtml).not.toContain('明确明确');
    if (visualSystemId === 'clean-geometric') {
      expect(generated.previewHtml).toMatch(/十页叙事/);
      expect(generated.previewHtml).toMatch(/双视觉/);
      expect(generated.previewHtml).toMatch(/PPTX交付/);
      expect(generated.previewHtml).toMatch(/目标输入/);
      expect(generated.previewHtml).toMatch(/质量交付/);
      expect(generated.previewHtml).not.toMatch(/>验证<|>扩展<|>复盘</);
      expect(generated.previewHtml).toContain('r11-chart-column');
      expect(generated.previewHtml).not.toContain('<small');
    } else {
      generated.spec.slides.forEach((slide, index) => expect(slide.contentStrategy?.role).toBe(`第${index + 1}页主题`));
    }
    const generatedZip = await JSZip.loadAsync(generated.pptxBuffer);
    const generatedXml = await Promise.all(generated.spec.slides.map((_, index) => generatedZip.file(`ppt/slides/slide${index + 1}.xml`)!.async('string')));
    expect(generatedXml.join('\n')).not.toMatch(forbidden);
    expect(generated.previewHtml).toMatch(/内容交付标准|可编辑\s*PPTX|内容规划/);

    const edited = JSON.parse(JSON.stringify(generated.spec));
    edited.slides[2].title = '主题内容门先行';
    const revised = await createPptAgentRevisionDelivery({ spec: edited });
    expect(revised.spec.visualSystemId).toBe(visualSystemId);
    expect(revised.previewHtml).toContain('主题内容门先行');
    expect(revised.previewHtml).not.toMatch(forbidden);
    const revisedZip = await JSZip.loadAsync(revised.pptxBuffer);
    expect(await revisedZip.file('ppt/slides/slide3.xml')!.async('string')).toContain('主题内容门先行');
  });

  it('keeps English topic language compatible with the same fail-closed gate', async () => {
    const delivery = await createPptAgentDelivery({
      prompt: 'Create a 10-slide AI product strategy PPT in English for executives, covering editable PPTX delivery and acceptance.',
    });
    expect(delivery.spec.language).toBe('en-US');
    expect(delivery.previewHtml).not.toMatch(/Option A|Option B|Dimension 1|Trade-off/);
    expect(delivery.previewHtml).toContain('editable PPTX');
  });
});
