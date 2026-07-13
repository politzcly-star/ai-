import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { createExecutiveEditorialPlan, createExecutiveEditorialProofSpec, EXECUTIVE_EDITORIAL_TOKENS, isExecutiveEditorial } from '../src/ai/ppt/design-compiler.js';
import { renderPptx } from '../src/ai/ppt/pptx-renderer.js';
import { renderPreview } from '../src/ai/ppt/preview.js';

describe('PPT Design Compiler V2-A Executive Editorial proof', () => {
  it('freezes a versioned offline three-page plan with a real role, wireframe, and asset boundary for every page', () => {
    const plan = createExecutiveEditorialPlan();
    expect(plan.brief.version).toBe('v2');
    expect(plan.brief.contentPolicy).toBe('illustrative-benchmark');
    expect(plan.pages.map((page) => page.role)).toEqual(['hero-cover', 'data-evidence', 'capability-matrix']);
    expect(plan.pages.every((page) => page.assetRequest.externalFetch === false && page.assetRequest.provenance === 'local-original')).toBe(true);
    expect(plan.pages.every((page) => page.wireframe.svgZones.length === 0 && page.wireframe.nativeZones.includes('original-shape-geometry'))).toBe(true);
    expect(EXECUTIVE_EDITORIAL_TOKENS.typography.display).toBe('Microsoft YaHei');
  });

  it('keeps legacy selection available while rendering the three page proof through both actual output paths', async () => {
    const spec = createExecutiveEditorialProofSpec();
    expect(isExecutiveEditorial(spec)).toBe(true);
    const preview = renderPreview(spec);
    expect(preview).toContain('data-style="executive-editorial"');
    expect(preview).toContain('data-role="hero-cover"');
    expect(preview).toContain('data-role="data-evidence"');
    expect(preview).toContain('data-role="capability-matrix"');
    expect(preview).not.toContain('data-q1-family=');
    expect(preview).not.toContain('TAKEAWAY');
    const pptx = await renderPptx(spec);
    expect(pptx.length).toBeGreaterThan(12_000);
    const zip = await JSZip.loadAsync(pptx);
    expect(Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))).toHaveLength(3);
  });

  it('does not declare the proof as a visual acceptance result', () => {
    const preview = renderPreview(createExecutiveEditorialProofSpec());
    expect(preview).not.toMatch(/pass|approved|acceptance/i);
    expect(preview).toContain('示例数据');
  });

  it('falls back safely for malformed plans, overlong titles, or dense benchmark copy', () => {
    const malformed = createExecutiveEditorialProofSpec();
    (malformed.designCompiler as any).pages = [{}];
    expect(isExecutiveEditorial(malformed)).toBe(false);
    expect(() => renderPreview(malformed)).not.toThrow();
    const overlong = createExecutiveEditorialProofSpec();
    overlong.slides[0]!.title = '这是一个故意超过 Executive Editorial 封面标题最大长度限制的中文标题，用来确认不会靠静默缩小字体掩盖排版失败';
    expect(isExecutiveEditorial(overlong)).toBe(false);
    const dense = createExecutiveEditorialProofSpec();
    dense.slides[1]!.bullets = ['one', 'two'];
    expect(isExecutiveEditorial(dense)).toBe(false);
  });

  it('retains the legacy renderer when no V2 plan is selected', () => {
    const legacy = createExecutiveEditorialProofSpec();
    delete legacy.designCompiler;
    expect(isExecutiveEditorial(legacy)).toBe(false);
    expect(renderPreview(legacy)).toContain('data-q1-plan=');
  });
});
