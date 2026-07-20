import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { renderWordArtifacts } from '../../../src/modules/word/renderer.js';
import { validateWordArtifacts } from '../../../src/modules/word/validator.js';
import { createWordReportPlanComposer } from '../../../src/modules/word/report-plan.js';

const plan = { styleId: 'business-brief' as const, title: '\u6dd8\u9f99 Word MVP \u53d1\u5e03\u9a8c\u6536\u62a5\u544a', subtitle: '\u5185\u90e8\u7ed3\u6784\u5316\u7b80\u62a5', documentType: '\u9a8c\u6536\u62a5\u544a', audience: '\u5185\u90e8\u56e2\u961f', purpose: '\u660e\u786e\u9a8c\u6536\u8303\u56f4', metadata: { status: '\u5f85\u786e\u8ba4' }, executiveSummary: '\u672a\u63d0\u4f9b\u7684\u6570\u636e\u4fdd\u7559\u4e3a\u5f85\u8865\u5145\u3002', sections: [
  { heading: '\u9a8c\u6536\u8303\u56f4', blocks: [{ type: 'paragraph' as const, text: '\u8986\u76d6 HTML \u548c DOCX \u4ea4\u4ed8\u8def\u5f84\u3002' }] },
  { heading: '\u5173\u952e\u53d1\u73b0', blocks: [{ type: 'bullets' as const, items: ['\u7ed3\u6784\u6e05\u6670', '\u5931\u8d25\u660e\u786e'] }, { type: 'table' as const, table: { headers: ['\u7ef4\u5ea6', '\u7ed3\u8bba'], rows: [['\u5185\u5bb9', '\u5f85\u786e\u8ba4']] } }] },
  { heading: '\u98ce\u9669', blocks: [{ type: 'callout' as const, title: '\u63d0\u793a', text: '\u4e0d\u865a\u6784\u6570\u636e\u3002' }, { type: 'numberedSteps' as const, items: ['\u590d\u6838\u4ea4\u4ed8\u7269'] }] },
], conclusion: '\u6280\u672f\u8bc1\u636e\u5f85\u4eba\u5de5\u89c6\u89c9\u88c1\u5b9a\u3002', nextActions: ['\u590d\u6838\u6e32\u67d3\u9875'] };

describe('Word renderer', () => {
  it('emits a valid dual artifact with true numbering and table geometry', async () => {
    const artifacts = await renderWordArtifacts(plan);
    expect(await validateWordArtifacts(artifacts)).toEqual({ ok: true });
    const zip = await JSZip.loadAsync(artifacts.document.content as Buffer);
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('w:numId w:val="1"'); expect(xml).toContain('w:tblW w:w="9360"');
    expect(artifacts.preview.content).toContain('data-word-preview');
  });
  it('uses the injected provider/composer rather than a fixed content fallback', async () => {
    const composer = createWordReportPlanComposer({ generateText: async () => JSON.stringify(plan) });
    await expect(composer.compose({ projectId: 'x', projectName: 'x', requirement: '\u4e2d\u6587\u9700\u6c42' })).resolves.toMatchObject({ title: plan.title });
  });
  it('keeps the two template structures distinct while sharing ReportPlan blocks', async () => {
    const brief = await renderWordArtifacts(plan);
    const formal = await renderWordArtifacts({ ...plan, styleId: 'formal-report' });
    const formalZip = await JSZip.loadAsync(formal.document.content as Buffer);
    expect(await formalZip.file('word/document.xml')!.async('string')).toContain('w:br w:type="page"');
    expect(brief.preview.content).toContain('report brief');
    expect(formal.preview.content).toContain('report formal');
  });
  it('strips XML 1.0-invalid input before emitting OOXML', async () => {
    const artifacts = await renderWordArtifacts({ ...plan, title: 'safe\u0001\uD800title' });
    const zip = await JSZip.loadAsync(artifacts.document.content as Buffer);
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('safetitle');
    expect(xml).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF]/);
  });
});
