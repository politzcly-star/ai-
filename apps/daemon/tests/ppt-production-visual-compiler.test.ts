import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import { createCleanGeometricR11Spec, createR11Ledger } from '../src/ai/ppt/clean-geometric-r11.js';
import { compileProductionVisualSpec, createProductionR11Ledger, PRODUCTION_PAGE_ROLES } from '../src/ai/ppt/production-visual-compiler.js';
import { renderPreview } from '../src/ai/ppt/preview.js';
import { renderPptx } from '../src/ai/ppt/pptx-renderer.js';
import { resolveCustomerVisualSystemId } from '../src/ai/ppt/visual-system.js';

const source = () => {
  const spec = createCleanGeometricR11Spec();
  spec.title = '真实经营复盘';
  spec.slides = spec.slides.map((slide, index) => ({
    ...slide,
    title: `判断${index + 1}`,
    subtitle: `证据${index + 1}`,
    bullets: [`${index + 1}`, `行${index + 1}`, `果${index + 1}`, `行动${index + 1}`, `结果${index + 1}`, `复盘${index + 1}`],
    visualIntent: `重点${index + 1}`,
    speakerNotes: `讲解${index + 1}`,
    ...(index === 3 ? { chart: { title: '趋势', labels: ['起点', '终点'], values: [42, 84] } } : {}),
  }));
  delete spec.visualSystemId;
  return spec;
};

describe('M6 production visual compiler', () => {
  it('uses the one named default and rejects unavailable or unknown systems', () => {
    expect(resolveCustomerVisualSystemId(undefined)).toBe('clean-geometric');
    expect(() => resolveCustomerVisualSystemId('playful-consumer')).toThrow(/Unsupported visualSystemId/);
    expect(() => resolveCustomerVisualSystemId('unknown')).toThrow(/Unsupported visualSystemId/);
  });

  it('binds ten real roles into the shared Clean Geometric ledger without mutating the fixture', async () => {
    const fixtureBefore = JSON.stringify(createR11Ledger('opener'));
    const compiled = compileProductionVisualSpec(source(), 'clean-geometric');
    expect(compiled.visualSystemId).toBe('clean-geometric');
    expect(compiled.slides).toHaveLength(10);
    expect(PRODUCTION_PAGE_ROLES).toEqual(['cover', 'opener', 'conclusion', 'data', 'process', 'comparison', 'roadmap', 'capability-matrix', 'synthesis', 'closing']);
    expect(createProductionR11Ledger('opener', compiled.slides[1]!).items.some((item) => item.text === '判断2')).toBe(true);
    const sourceChart = createProductionR11Ledger('data', compiled.slides[3]!);
    expect(Object.values(sourceChart.charts!)[0]!.disclaimer).toContain('来源：');
    const structuralChart = createProductionR11Ledger('synthesis', compiled.slides[8]!);
    expect(Object.values(structuralChart.charts!)[0]!.disclaimer).toContain('结构计数');
    expect(Object.values(structuralChart.charts!)[0]!.series[0]!.values).not.toEqual([3, 1, 1]);
    expect(JSON.stringify(createR11Ledger('opener'))).toBe(fixtureBefore);
    const preview = renderPreview(compiled);
    expect(preview).toContain('判断2');
    const zip = await JSZip.loadAsync(await renderPptx(compiled));
    expect(await zip.file('ppt/slides/slide2.xml')!.async('string')).toContain('判断2');
  });

  it('binds the same source into Executive Editorial V4 and preserves revision metadata', async () => {
    const compiled = compileProductionVisualSpec(source(), 'executive-editorial');
    expect(compiled.visualSystemId).toBe('executive-editorial');
    expect(compiled.slides[4]!.speakerNotes).toBe('讲解6');
    expect(compiled.slides[5]!.speakerNotes).toBe('讲解8');
    expect(compiled.slides[6]!.speakerNotes).toBe('讲解5');
    expect(compiled.slides[7]!.speakerNotes).toBe('讲解7');
    const preview = renderPreview(compiled);
    expect(preview).toContain('判断7');
    const zip = await JSZip.loadAsync(await renderPptx(compiled));
    expect(await zip.file('ppt/slides/slide7.xml')!.async('string')).toContain('判断5');
  });

  it('round-robins distinct Executive fields without repeating complete strings', () => {
    const input = source();
    input.slides[4] = {
      ...input.slides[4]!,
      bullets: ['需求', '生成', '验收', '复盘'],
      subtitle: '四步流程形成质量闭环',
      visualIntent: '每一步都有独立检查点',
      contentStrategy: {
        role: 'process',
        decisionQuestion: '流程能否稳定交付',
        message: '需求、生成、验收、复盘依次推进',
        evidence: '四个步骤分别留下可检查结果',
        takeaway: '流程质量进入每次交付',
      },
    };
    const compiled = compileProductionVisualSpec(input, 'executive-editorial');
    const processPage = compiled.designCompiler!.pages[6]!;
    expect(processPage.evidenceUnits).toHaveLength(4);
    const completeStrings = processPage.evidenceUnits!.flatMap(unit => [unit.claim, unit.evidence, unit.action]);
    expect(new Set(completeStrings).size).toBe(completeStrings.length);
    expect(processPage.evidenceUnits!.map(unit => unit.claim)).toEqual(['需求', '生成', '验收', '复盘']);
  });

  it('fails closed when the four-step Executive process lacks a distinct fourth unit', () => {
    const input = source();
    input.slides[4] = { ...input.slides[4]!, bullets: ['需求', '生成', '验收', '验收'] };
    expect(() => compileProductionVisualSpec(input, 'executive-editorial')).toThrow(/page 7 requires 4 independent content units; received 3/);
  });

  it('fails closed for non-ten-page and non-finite data', () => {
    const short = source(); short.slides.pop();
    expect(() => compileProductionVisualSpec(short, 'clean-geometric')).toThrow(/exactly 10 slides/);
    const invalid = source(); invalid.slides[3]!.chart!.values[0] = Number.NaN;
    expect(() => compileProductionVisualSpec(invalid, 'clean-geometric')).toThrow(/non-finite chart data/);
  });

  it('fails closed when ten production roles contain titles but no audience evidence', () => {
    const titleOnly = source();
    titleOnly.slides = titleOnly.slides.map((slide, index) => ({ type: slide.type, title: `仅标题${index + 1}` }));
    expect(() => compileProductionVisualSpec(titleOnly, 'clean-geometric')).toThrow(/structural visual labels cannot replace audience evidence/);
    expect(() => compileProductionVisualSpec(titleOnly, 'executive-editorial')).toThrow(/structural visual labels cannot replace audience evidence/);
  });
});
