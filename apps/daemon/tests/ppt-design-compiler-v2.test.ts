import JSZip from 'jszip';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createExecutiveEditorialPlan, createExecutiveEditorialProofSpec, EXECUTIVE_EDITORIAL_TOKENS, EXECUTIVE_EDITORIAL_VISUAL_CONTENT, isExecutiveEditorial } from '../src/ai/ppt/design-compiler.js';
import { renderPptx } from '../src/ai/ppt/pptx-renderer.js';
import { renderPreview } from '../src/ai/ppt/preview.js';
import { executiveHeroVisualDataUri, executiveHeroVisualSvg, sanitizeExecutiveEditorialSvg } from '../src/ai/ppt/executive-editorial-visual.js';
import { EXECUTIVE_EDITORIAL_GEOMETRY, executiveEvidencePoints, executiveEvidenceStageLabelRect, executiveEvidenceValueLabelRect } from '../src/ai/ppt/executive-editorial-geometry.js';
import { createExecutiveEditorialV2BPlan, createExecutiveEditorialV2BSpec, EXECUTIVE_EDITORIAL_V2B_ROLES, EXECUTIVE_EDITORIAL_V2B_VISUAL_SIGNATURES, hasThreeConsecutiveMateriallySameV2BSignatures, isExecutiveEditorialV2B } from '../src/ai/ppt/executive-editorial-v2b.js';
import { createV2B2RenderPlan, EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY, hasSafeV2B2RenderPlan } from '../src/ai/ppt/executive-editorial-v2b2-render-plan.js';
import { createExecutiveEditorialV3Plan, createExecutiveEditorialV3Spec, EXECUTIVE_EDITORIAL_V3_PROOF_ROLES, isExecutiveEditorialV3 } from '../src/ai/ppt/executive-editorial-v3.js';
import { createV3RenderPlan } from '../src/ai/ppt/executive-editorial-v3-render-plan.js';
import { createExecutiveEditorialV4Plan, createExecutiveEditorialV4Spec, EXECUTIVE_EDITORIAL_V4_ROLES, isExecutiveEditorialV4 } from '../src/ai/ppt/executive-editorial-v4.js';
import { createV4RenderPlan } from '../src/ai/ppt/executive-editorial-v4-render-plan.js';
import { R10_BLUEPRINT_IDS, R10_TABLER_CHART_LINE_SVG, createCleanGeometricR10Spec, createR10Ledger, hasSafeR10Ledger, isSafeR10Svg } from '../src/ai/ppt/clean-geometric-r10.js';
import { R11_BLUEPRINT_IDS, createCleanGeometricR11Spec, createR11Ledger, hasSafeR11Ledger, isCleanGeometricR11 } from '../src/ai/ppt/clean-geometric-r11.js';
import { VISUAL_SYSTEM_REGISTRY, visualSystemDefinitionFor } from '../src/ai/ppt/visual-system.js';

describe('PPT Design Compiler V2-A Executive Editorial proof', () => {
  it('freezes a versioned offline four-page plan with a real role, wireframe, and asset boundary for every page', () => {
    const plan = createExecutiveEditorialPlan();
    expect(plan.brief.version).toBe('v2');
    expect(plan.brief.contentPolicy).toBe('illustrative-benchmark');
    expect(plan.pages.map((page) => page.role)).toEqual(['hero-cover', 'data-evidence', 'capability-matrix', 'narrative-core-claim']);
    expect(plan.pages.every((page) => page.assetRequest.externalFetch === false)).toBe(true);
    expect(plan.pages[0]!.assetRequest).toMatchObject({
      kind: 'local-photo', provenance: 'local-licensed-photo',
      assetRef: { manifestPath: 'evals/ppt-agent/fixtures/v2-a/assets/ASSET-MANIFEST.json', sha256: 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533' },
    });
    expect(plan.pages.slice(1).every((page) => page.assetRequest.provenance === 'local-original' && !page.assetRequest.assetRef)).toBe(true);
    expect(plan.pages[0]!.wireframe.svgZones).toEqual(['original-editorial-hero-overlay']);
    expect(plan.pages[0]!.wireframe.nativeZones).not.toContain('original-shape-geometry');
    expect(plan.pages[0]!.assetRequests).toMatchObject([
      { kind: 'local-photo', provenance: 'local-licensed-photo' },
      { kind: 'local-svg', provenance: 'local-original' },
    ]);
    expect(plan.pages.slice(1).every((page) => page.wireframe.svgZones.length === 0 && page.wireframe.nativeZones.includes('original-shape-geometry'))).toBe(true);
    expect(EXECUTIVE_EDITORIAL_TOKENS.typography.display).toBe('Microsoft YaHei');
  });

  it('renders exactly four ordered Executive Editorial preview sections and four PPTX slides', async () => {
    const spec = createExecutiveEditorialProofSpec();
    expect(isExecutiveEditorial(spec)).toBe(true);
    const preview = renderPreview(spec);
    expect(preview).toContain('data-style="executive-editorial"');
    expect(preview).toContain('data-role="hero-cover"');
    expect(preview).toContain('data-role="data-evidence"');
    expect(preview).toContain('data-role="capability-matrix"');
    expect(preview).toContain('data-role="narrative-core-claim"');
    expect([...preview.matchAll(/data-role="([^"]+)"/g)].map((match) => match[1])).toEqual([
      'hero-cover', 'data-evidence', 'capability-matrix', 'narrative-core-claim',
    ]);
    expect(preview).not.toContain('data-q1-family=');
    expect(preview).not.toContain('TAKEAWAY');
    const pptx = await renderPptx(spec);
    expect(pptx.length).toBeGreaterThan(12_000);
    const zip = await JSZip.loadAsync(pptx);
    expect(Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))).toHaveLength(4);
  });

  it('renders the supplementary narrative as editable text, not a bullet/card/chart template', async () => {
    const spec = createExecutiveEditorialProofSpec();
    const text = spec.slides[3]!.editorialText!;
    expect(spec.slides[3]!.bullets).toBeUndefined();
    const preview = renderPreview(spec);
    expect(preview).toContain(text.body);
    expect(preview).toContain(text.pullQuote);
    expect(preview).toContain(text.marginalia);
    expect(preview).not.toContain('class="proofs"');
    const pptx = await renderPptx(spec);
    const zip = await JSZip.loadAsync(pptx);
    const narrativeXml = await zip.file('ppt/slides/slide4.xml')!.async('string');
    expect(narrativeXml).toContain(text.body);
    expect(narrativeXml).toContain(text.pullQuote);
    expect(narrativeXml).toContain(text.marginalia);
    expect(narrativeXml).not.toContain('<a:buChar');
    expect(narrativeXml).not.toContain('<a:blip');
    expect(narrativeXml).not.toContain('<c:chart');
  });

  it('writes the local hero photo with a PowerPoint-safe source rectangle', async () => {
    const pptx = await renderPptx(createExecutiveEditorialProofSpec());
    const zip = await JSZip.loadAsync(pptx);
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    const sourceRects = [...slideXml.matchAll(/<a:srcRect\b([^>]*)\/>/g)].map((match) => match[1]!);

    expect(sourceRects).toContain(' l="0" r="0" t="0" b="0"');
    expect(sourceRects.every((attributes) => !/\b[lrbt]="-/.test(attributes))).toBe(true);
  });

  it('discloses the actual local photo fixture in both render targets without weakening the manifest boundary', async () => {
    const spec = createExecutiveEditorialProofSpec();
    const preview = renderPreview(spec);
    expect(preview).toContain(EXECUTIVE_EDITORIAL_VISUAL_CONTENT.heroPhotoCredit);
    expect(preview).not.toContain('不含外部图片');
    const pptx = await renderPptx(spec);
    const zip = await JSZip.loadAsync(pptx);
    const slideXml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(slideXml).toContain('Photo: Sonny Sixteen / Pexels');
  });

  it('shares the evidence markers and real 3×3 map vocabulary between preview and PPTX', async () => {
    const spec = createExecutiveEditorialProofSpec();
    const preview = renderPreview(spec);
    expect(preview).toContain(EXECUTIVE_EDITORIAL_VISUAL_CONTENT.evidence.kicker);
    expect(preview).toContain('03 × 03');
    const pptx = await renderPptx(spec);
    const zip = await JSZip.loadAsync(pptx);
    const evidenceXml = await zip.file('ppt/slides/slide2.xml')!.async('string');
    const matrixXml = await zip.file('ppt/slides/slide3.xml')!.async('string');
    expect(evidenceXml).toContain(EXECUTIVE_EDITORIAL_VISUAL_CONTENT.evidence.kicker);
    expect(evidenceXml).toContain('增长不是一张趋势图，而是一条被团队复用的工作链。');
    expect(matrixXml).toContain('03 × 03');
    expect(EXECUTIVE_EDITORIAL_VISUAL_CONTENT.matrix.cells).toHaveLength(9);
  });

  it('keeps Office-facing evidence geometry non-negative', async () => {
    const pptx = await renderPptx(createExecutiveEditorialProofSpec());
    const zip = await JSZip.loadAsync(pptx);
    const evidenceXml = await zip.file('ppt/slides/slide2.xml')!.async('string');
    expect(evidenceXml).not.toMatch(/<(?:a:off|a:ext)\b[^>]*\b(?:x|y|cx|cy)="-/);
  });

  it('keeps the legacy shared evidence geometry valid even though the close repair uses a native text chain', () => {
    const geometry = EXECUTIVE_EDITORIAL_GEOMETRY;
    const points = executiveEvidencePoints([32, 47, 68, 84]);
    expect(geometry.hero.photo.x).toBeCloseTo(8.86);
    expect(geometry.hero.overlay.x).toBeGreaterThan(geometry.hero.photo.x);
    expect(geometry.hero.overlay.x + geometry.hero.overlay.w).toBeLessThanOrEqual(geometry.hero.photo.x + geometry.hero.photo.w);
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index]!;
      const next = points[index + 1];
      const valueLabel = executiveEvidenceValueLabelRect(points, index);
      const stageLabel = executiveEvidenceStageLabelRect(points, index);
      expect(valueLabel.y + valueLabel.h).toBeLessThan(Math.min(point.y, next?.y ?? point.y));
      expect(stageLabel.y).toBeGreaterThan(geometry.evidence.plot.y);
      expect(valueLabel.x + valueLabel.w).toBeLessThan(stageLabel.x + stageLabel.w + 10); // labels have bounded positive widths
    }
  });

  it('does not declare the proof as a visual acceptance result', () => {
    const preview = renderPreview(createExecutiveEditorialProofSpec());
    // The preview now embeds a licensed local JPEG as base64, so arbitrary
    // byte substrings are not meaningful acceptance markers.
    expect(preview).toContain('V2-A review');
    expect(preview).toContain('示例数据');
    expect(preview).toContain('纯文字叙事样板');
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

  it('uses one strict local-only SVG definition for the native PPTX hero and the preview hero', () => {
    const svg = executiveHeroVisualSvg();
    expect(svg).toContain('viewBox="0 0 400 560"');
    expect(renderPreview(createExecutiveEditorialProofSpec())).toContain(svg);
    expect(executiveHeroVisualDataUri()).toContain('data:image/svg+xml;base64,');
    expect(() => sanitizeExecutiveEditorialSvg('<svg viewBox="0 0 400 560"><image src="https://x"/></svg>')).toThrow('unsafe executive editorial SVG rejected');
  });

  it('records the hero SVG as a real PPTX media asset rather than pretending it is native geometry', async () => {
    const pptx = await renderPptx(createExecutiveEditorialProofSpec());
    const zip = await JSZip.loadAsync(pptx);
    const svgMedia = Object.keys(zip.files).filter((name) => /^ppt\/media\/image-\d+-\d+\.svg$/i.test(name));
    expect(svgMedia).toHaveLength(1);
    expect(await zip.file(svgMedia[0]!)!.async('string')).toContain('viewBox="0 0 400 560"');
  });
});

describe('PPT Design Compiler V2-B Executive Editorial ten-page slice', () => {
  it('freezes the exact ordered role set and an offline deterministic variation set', () => {
    const plan = createExecutiveEditorialV2BPlan();
    const baseline = createExecutiveEditorialV2BSpec();
    const alternate = createExecutiveEditorialV2BSpec('alternate');
    expect(plan.pages.map((page) => page.role)).toEqual(EXECUTIVE_EDITORIAL_V2B_ROLES);
    expect(plan.narrative.rhythm.map((item) => item.role)).toEqual(EXECUTIVE_EDITORIAL_V2B_ROLES);
    expect(isExecutiveEditorialV2B(baseline)).toBe(true);
    expect(isExecutiveEditorialV2B(alternate)).toBe(true);
    expect(baseline.slides.map((slide) => slide.title)).not.toEqual(alternate.slides.map((slide) => slide.title));
    expect(plan.pages.every((page) => page.assetRequest.externalFetch === false)).toBe(true);
    expect(new Set(baseline.slides.map((slide) => `${slide.title}|${slide.subtitle ?? ''}`)).size).toBe(10);
    expect(plan.pages.map((page) => ({ role: page.role, visualFamily: page.wireframe.visualFamily, structureSignature: page.wireframe.structureSignature }))).toEqual(EXECUTIVE_EDITORIAL_V2B_ROLES.map((role) => ({ role, visualFamily: EXECUTIVE_EDITORIAL_V2B_VISUAL_SIGNATURES[role].visualFamily, structureSignature: `${EXECUTIVE_EDITORIAL_V2B_VISUAL_SIGNATURES[role].structureSignature}-dual-track` })));
    expect(hasThreeConsecutiveMateriallySameV2BSignatures(plan.pages)).toBe(false);
  });

  it('renders ten distinct shared-role preview pages and ten native PPTX slides', async () => {
    const spec = createExecutiveEditorialV2BSpec();
    const preview = renderPreview(spec);
    expect([...preview.matchAll(/<section[^>]+data-role="([^"]+)"/g)].map((match) => match[1])).toEqual(EXECUTIVE_EDITORIAL_V2B_ROLES);
    expect([...preview.matchAll(/data-track="([^"]+)"/g)].map((match) => match[1])).toEqual(['showcase', 'showcase', 'text', 'showcase', 'text', 'text', 'text', 'showcase', 'text', 'showcase']);
    expect(preview).toContain('data-node="split-1-claim"');
    expect(preview).toContain('data-node="chevron-1"');
    expect(preview).toContain('font-size:35pt');
    expect(preview).toContain('font-size:24pt');
    expect(preview).toContain('font-size:16pt');
    const pptx = await renderPptx(spec);
    const zip = await JSZip.loadAsync(pptx);
    expect(Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))).toHaveLength(10);
    const allXml = await Promise.all(Array.from({ length: 10 }, (_, i) => zip.file(`ppt/slides/slide${i + 1}.xml`)!.async('string')));
    spec.slides.forEach((slide, index) => expect(allXml[index]).toContain(slide.title));
    expect(allXml[0]).toContain('Photo: Sonny Sixteen / Pexels');
    expect(allXml[5]).toContain(spec.designCompiler!.pages[5]!.evidenceUnits![0]!.claim);
  });

  it('rejects debug or placeholder markers in every V2-B render-input boundary and falls back in both targets', async () => {
    const mutations: Array<(spec: ReturnType<typeof createExecutiveEditorialV2BSpec>) => void> = [
      (spec) => { spec.title = 'DEBUG deck'; },
      (spec) => { spec.theme.style = 'placeholder theme'; },
      (spec) => { spec.slides[0]!.title = 'TODO title'; },
      (spec) => { spec.slides[1]!.subtitle = 'to be filled'; },
      (spec) => { spec.slides[2]!.visualIntent = '待补充'; },
      (spec) => { spec.slides[4]!.bullets = ['placeholder']; },
      (spec) => { spec.slides[3]!.metrics![0]!.note = 'debug metric'; },
      (spec) => { spec.slides[2]!.editorialText = { body: 'placeholder body', pullQuote: 'quote', marginalia: 'note' }; },
      (spec) => { spec.designCompiler!.brief.visualGoal = 'DEBUG visual goal'; },
      (spec) => { spec.designCompiler!.narrative.premise = 'placeholder premise'; },
      (spec) => { spec.designCompiler!.pages[0]!.takeaway = 'TODO takeaway'; },
      (spec) => { spec.designCompiler!.pages[0]!.visualStory = 'placeholder story'; },
      (spec) => { spec.designCompiler!.pages[0]!.wireframe.visualFamily = 'debug family'; },
      (spec) => { spec.designCompiler!.pages[0]!.artDirection.motif = 'placeholder motif'; },
      (spec) => { spec.designCompiler!.pages[0]!.assetRequest.subject = 'TODO asset'; },
      (spec) => { spec.designCompiler!.pages[0]!.assetRequests[1]!.subject = 'debug overlay'; },
    ];
    for (const mutate of mutations) {
      const spec = createExecutiveEditorialV2BSpec();
      mutate(spec);
      expect(isExecutiveEditorialV2B(spec)).toBe(false);
    }

    const debugSpec = createExecutiveEditorialV2BSpec();
    debugSpec.designCompiler!.pages[0]!.assetRequest.subject = 'DEBUG local asset';
    const preview = renderPreview(debugSpec);
    expect(preview).toContain('data-q1-plan=');
    expect(preview).not.toContain('data-role="hero-cover"');
    const pptx = await renderPptx(debugSpec);
    const zip = await JSZip.loadAsync(pptx);
    const firstSlide = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(firstSlide).not.toContain('Photo: Sonny Sixteen / Pexels');
    expect(firstSlide).not.toContain('TL / EDITORIAL');
  });

  it('rejects three consecutive materially identical visual signatures before renderer selection', async () => {
    const spec = createExecutiveEditorialV2BSpec();
    const prose = EXECUTIVE_EDITORIAL_V2B_VISUAL_SIGNATURES['narrative-opening'];
    [1, 2, 3].forEach((index) => {
      spec.designCompiler!.pages[index]!.wireframe.visualFamily = prose.visualFamily;
      spec.designCompiler!.pages[index]!.wireframe.structureSignature = prose.structureSignature;
    });
    expect(hasThreeConsecutiveMateriallySameV2BSignatures(spec.designCompiler!.pages)).toBe(true);
    expect(isExecutiveEditorialV2B(spec)).toBe(false);
    expect(renderPreview(spec)).toContain('data-q1-plan=');
    const pptx = await renderPptx(spec);
    const zip = await JSZip.loadAsync(pptx);
    expect(await zip.file('ppt/slides/slide1.xml')!.async('string')).not.toContain('Photo: Sonny Sixteen / Pexels');
  });

  it('falls back to legacy for malformed, duplicate, or unsupported V2-B plans', () => {
    const malformed = createExecutiveEditorialV2BSpec();
    malformed.designCompiler!.pages[0]!.role = 'roadmap';
    expect(isExecutiveEditorialV2B(malformed)).toBe(false);
    const duplicate = createExecutiveEditorialV2BSpec();
    duplicate.slides[1]!.title = duplicate.slides[0]!.title;
    expect(isExecutiveEditorialV2B(duplicate)).toBe(false);
    const unsupported = createExecutiveEditorialV2BSpec();
    unsupported.designCompiler!.pages.pop();
    expect(isExecutiveEditorialV2B(unsupported)).toBe(false);
    expect(renderPreview(malformed)).toContain('data-q1-plan=');
    const structurallyMalformed = createExecutiveEditorialV2BSpec();
    (structurallyMalformed.designCompiler as any).brief = undefined;
    expect(() => isExecutiveEditorialV2B(structurallyMalformed)).not.toThrow();
    expect(isExecutiveEditorialV2B(structurallyMalformed)).toBe(false);
    const malformedPage = createExecutiveEditorialV2BSpec();
    (malformedPage.designCompiler!.pages as any)[4] = {};
    expect(() => isExecutiveEditorialV2B(malformedPage)).not.toThrow();
    expect(isExecutiveEditorialV2B(malformedPage)).toBe(false);
  });

  it('requires two or three evidence units for every non-minimal V2-B2 role and falls back before long text can overflow', () => {
    const spec = createExecutiveEditorialV2BSpec();
    expect(spec.designCompiler!.contentBrief?.source).toBe('deterministic-illustrative-fixture');
    expect(spec.designCompiler!.argumentMap?.evidence).toHaveLength(3);
    expect(spec.designCompiler!.pages.slice(1, 9).every((page) => page.role === 'process-architecture' ? (page.evidenceUnits?.length ?? 0) === 4 : (page.evidenceUnits?.length ?? 0) >= 2 && (page.evidenceUnits?.length ?? 0) <= 3)).toBe(true);
    const tooLongChinese = createExecutiveEditorialV2BSpec();
    tooLongChinese.slides[6]!.title = '这是一个故意非常非常长的中文流程标题，用于证明布局系统不会通过缩小字体或让文字覆盖流程节点与连接线来伪装成可用页面，而是必须在渲染前回退到旧版安全路径';
    expect(isExecutiveEditorialV2B(tooLongChinese)).toBe(false);
    expect(renderPreview(tooLongChinese)).toContain('data-q1-plan=');
    const tooLongEnglish = createExecutiveEditorialV2BSpec();
    tooLongEnglish.designCompiler!.pages[8]!.evidenceUnits![0]!.evidence = 'This deliberately overlong evidence sentence repeats enough words to exceed the recorded safe zone and prove the planner rejects it before a text box can collide with a diagram, connector, or page edge '.repeat(4);
    expect(isExecutiveEditorialV2B(tooLongEnglish)).toBe(false);
    const missingUnits = createExecutiveEditorialV2BSpec();
    missingUnits.designCompiler!.pages[6]!.evidenceUnits = [{ id: 'only', claim: 'x', evidence: 'y', action: 'z', visual: 'process' }];
    expect(isExecutiveEditorialV2B(missingUnits)).toBe(false);
  });

  it('uses the same typed units and minimum semantic typography in both actual render branches', async () => {
    const spec = createExecutiveEditorialV2BSpec();
    const page = spec.designCompiler!.pages[8]!;
    const original = page.evidenceUnits![1]!.evidence;
    page.evidenceUnits![1]!.evidence = 'proof-x';
    expect(isExecutiveEditorialV2B(spec)).toBe(true);
    const ledger = createV2B2RenderPlan(page, spec.slides[8]!);
    expect(hasSafeV2B2RenderPlan(ledger)).toBe(true);
    expect(ledger.nodes.filter((node) => node.semantic).every((node) => (node.fontPt ?? 0) >= EXECUTIVE_EDITORIAL_V2B2_TYPOGRAPHY.body)).toBe(true);
    const preview = renderPreview(spec);
    expect(preview).toContain(page.evidenceUnits![1]!.evidence);
    expect(preview).not.toContain(original);
    const zip = await JSZip.loadAsync(await renderPptx(spec));
    const slideXml = await zip.file('ppt/slides/slide9.xml')!.async('string');
    expect(slideXml).toContain(page.evidenceUnits![1]!.evidence);
    // PptxGenJS writes font points as hundredths in a:rPr sz attributes.
    expect(slideXml).toMatch(/<a:rPr[^>]*\bsz="3500"/);
    expect(slideXml).toMatch(/<a:rPr[^>]*\bsz="2400"/);
    expect(slideXml).toMatch(/<a:rPr[^>]*\bsz="1600"/);
  });

  it('renders the frozen V2-C business text masters from the shared ledger', async () => {
    const spec = createExecutiveEditorialV2BSpec();
    const executiveSplit = createV2B2RenderPlan(spec.designCompiler!.pages[2]!, spec.slides[2]!);
    const comparison = createV2B2RenderPlan(spec.designCompiler!.pages[4]!, spec.slides[4]!);
    const matrix = createV2B2RenderPlan(spec.designCompiler!.pages[5]!, spec.slides[5]!);
    const process = createV2B2RenderPlan(spec.designCompiler!.pages[6]!, spec.slides[6]!);
    const synthesis = createV2B2RenderPlan(spec.designCompiler!.pages[8]!, spec.slides[8]!);
    expect(executiveSplit.nodes.filter((node) => /^split-\d-ordinal$/.test(node.id))).toHaveLength(3);
    expect(executiveSplit.nodes.filter((node) => /^split-\d-claim$/.test(node.id))).toHaveLength(3);
    expect(comparison.nodes.filter((node) => /^comparison-lane-\d-criterion-\d$/.test(node.id))).toHaveLength(6);
    expect(comparison.nodes.find((node) => node.id === 'comparison-band-copy')?.text).toContain(spec.designCompiler!.pages[4]!.evidenceUnits![2]!.action);
    expect(matrix.nodes.filter((node) => /^matrix-cell-\d-\d$/.test(node.id))).toHaveLength(9);
    expect(matrix.nodes.filter((node) => /^matrix-row-\d$/.test(node.id))).toHaveLength(3);
    expect(matrix.nodes.filter((node) => /^matrix-column-\d$/.test(node.id))).toHaveLength(3);
    expect(matrix.nodes.find((node) => node.id === 'matrix-key')?.text).toContain('高亮交点');
    expect(process.nodes.filter((node) => /^chevron-\d-title$/.test(node.id))).toHaveLength(4);
    expect(process.nodes.filter((node) => node.id === 'chevron-1' && node.shape === 'chevron')).toHaveLength(1);
    expect(synthesis.nodes.filter((node) => /^pillar-\d-title$/.test(node.id))).toHaveLength(3);
    expect(synthesis.nodes.find((node) => node.id === 'pillar-outcome-copy')?.text).toContain(spec.designCompiler!.pages[8]!.evidenceUnits![1]!.action);
    const preview = renderPreview(spec);
    expect(preview).toContain('data-node="matrix-cell-3-3"');
    expect(preview).toContain('data-node="chevron-4-copy"');
    expect(preview).toContain('data-node="pillar-outcome-copy"');
    const zip = await JSZip.loadAsync(await renderPptx(spec));
    expect(await zip.file('ppt/slides/slide6.xml')!.async('string')).toContain(spec.designCompiler!.pages[5]!.evidenceUnits![2]!.action);
    expect(await zip.file('ppt/slides/slide7.xml')!.async('string')).toContain(spec.designCompiler!.pages[6]!.evidenceUnits![3]!.claim);
  });

  it('fails closed for exact unsafe ledger geometry and falls back in both renderers for unsafe evidence input', async () => {
    const spec = createExecutiveEditorialV2BSpec();
    const ledger = createV2B2RenderPlan(spec.designCompiler!.pages[6]!, spec.slides[6]!);
    const mutate = (id: string, rect: { x: number; y: number; w: number; h: number }) => ({ ...ledger, nodes: ledger.nodes.map((node) => node.id === id ? { ...node, rect } : node) });
    expect(hasSafeV2B2RenderPlan(mutate('chevron-1-title', { x: 12.9, y: 3, w: 1, h: .4 }))).toBe(false);
    expect(hasSafeV2B2RenderPlan(mutate('chevron-2-title', ledger.nodes.find((node) => node.id === 'chevron-1-title')!.rect))).toBe(false);
    expect(hasSafeV2B2RenderPlan(mutate('chevron-1-title', ledger.nodes.find((node) => node.id === 'chevron-2')!.rect))).toBe(false);
    expect(hasSafeV2B2RenderPlan(mutate('chevron-1', ledger.nodes.find((node) => node.id === 'chevron-2-title')!.rect))).toBe(false);
    // Own text-to-container containment is intentional and must remain valid.
    expect(hasSafeV2B2RenderPlan(ledger)).toBe(true);
    const unsafe = createExecutiveEditorialV2BSpec();
    unsafe.designCompiler!.pages[6]!.evidenceUnits![1]!.evidence = 'unsafe evidence '.repeat(80);
    expect(isExecutiveEditorialV2B(unsafe)).toBe(false);
    expect(renderPreview(unsafe)).toContain('data-q1-plan=');
    const zip = await JSZip.loadAsync(await renderPptx(unsafe));
    expect(await zip.file('ppt/slides/slide1.xml')!.async('string')).not.toContain('TL / EDITORIAL');
  });

  it('fails closed when a comparison action cannot fit its grid-owned decision line in either renderer', async () => {
    const unsafeActions = [
      '这是一个非常非常非常非常非常非常非常非常非常非常非常非常非常非常非常非常非常非常非常长的中文决策动作',
      'Establish a reusable cross-functional operating model with explicit ownership, controls, and a measurable handoff for every delivery decision',
    ];
    for (const action of unsafeActions) {
      const spec = createExecutiveEditorialV2BSpec();
      // The first comparison unit owns a deliberately narrow action node. The
      // broad role zone is insufficient evidence: admission must inspect the
      // exact shared-ledger rectangle used by HTML and PPTX.
      spec.designCompiler!.pages[4]!.evidenceUnits![0]!.action = action;
      const plan = createV2B2RenderPlan(spec.designCompiler!.pages[4]!, spec.slides[4]!);
      expect(hasSafeV2B2RenderPlan(plan)).toBe(false);
      expect(isExecutiveEditorialV2B(spec)).toBe(false);
      expect(renderPreview(spec)).toContain('data-q1-plan=');
      const zip = await JSZip.loadAsync(await renderPptx(spec));
      expect(await zip.file('ppt/slides/slide1.xml')!.async('string')).not.toContain('TL / EDITORIAL');
    }
  });
});

describe('PPT Design Compiler V3 visual proof pack', () => {
  it('plans six content-driven proof pages independently of a fixed ten-page index', async () => {
    const plan = createExecutiveEditorialV3Plan();
    const spec = createExecutiveEditorialV3Spec();
    expect(plan.pages.map((page) => page.role)).toEqual(EXECUTIVE_EDITORIAL_V3_PROOF_ROLES);
    expect(plan.pages.map((page) => page.pageDesignBrief!.composition)).toEqual([
      'decision-editorial-split', 'comparison-asymmetric-bento', 'process-evidence-rail', 'photo-insight-split', 'data-narrative', 'case-bento',
    ]);
    expect(new Set(plan.pages.map((page) => page.pageDesignBrief!.composition)).size).toBeGreaterThanOrEqual(4);
    expect(plan.pages.every((page) => page.pageDesignBrief!.informationUnits.length >= 2)).toBe(true);
    expect(isExecutiveEditorialV3(spec)).toBe(true);
    const preview = renderPreview(spec);
    expect([...preview.matchAll(/<section[^>]+data-composition="([^"]+)"/g)].map((match) => match[1])).toEqual(plan.pages.map((page) => page.pageDesignBrief!.composition));
    expect(preview).toContain('data-track="text-display"');
    const zip = await JSZip.loadAsync(await renderPptx(spec));
    expect(Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))).toHaveLength(6);
    const photoSlide = await zip.file('ppt/slides/slide4.xml')!.async('string');
    expect(photoSlide).toContain(spec.slides[3]!.title);
    expect(photoSlide).toContain('现场');
  });

  it('uses exact V3 ledger geometry and fails closed for unsafe Chinese or English text', async () => {
    const spec = createExecutiveEditorialV3Spec();
    for (let index = 0; index < 6; index += 1) expect(hasSafeV2B2RenderPlan(createV3RenderPlan(spec.designCompiler!.pages[index]!, spec.slides[index]!))).toBe(true);
    const visible = createExecutiveEditorialV3Spec();
    visible.designCompiler!.pages[4]!.evidenceUnits![0]!.claim = '4.0×';
    expect(isExecutiveEditorialV3(visible)).toBe(true);
    expect(renderPreview(visible)).toContain('4.0×');
    const zip = await JSZip.loadAsync(await renderPptx(visible));
    expect(await zip.file('ppt/slides/slide5.xml')!.async('string')).toContain('4.0×');
    // These narrow Chinese rails are explicitly regression-tested because
    // local Office wraps CJK labels more conservatively than a browser.
    const unsafePhotoLabel = createExecutiveEditorialV3Spec();
    unsafePhotoLabel.designCompiler!.pages[3]!.evidenceUnits![1]!.claim = '\u8fd9\u662f\u4e00\u4e2a\u5fc5\u987b\u5728\u7167\u7247\u6d1e\u5bdf\u6807\u7b7e\u4e2d\u88ab\u62d2\u7edd\u7684\u8d85\u957f\u4e2d\u6587\u6807\u9898';
    expect(isExecutiveEditorialV3(unsafePhotoLabel)).toBe(false);
    const unsafeDataEvidence = createExecutiveEditorialV3Spec();
    unsafeDataEvidence.designCompiler!.pages[4]!.evidenceUnits![1]!.evidence = '\u8fd9\u662f\u4e00\u4e2a\u5fc5\u987b\u5728\u6570\u636e\u53d9\u4e8b\u8bf4\u660e\u680f\u4e2d\u88ab\u62d2\u7edd\u7684\u8d85\u957f\u4e2d\u6587\u8bc1\u636e\u6587\u672c\uff0c\u4e0d\u80fd\u4f9d\u8d56\u7f29\u5c0f\u5b57\u4f53\u6216\u88c1\u5207\u6765\u4f2a\u88c5\u53ef\u7528';
    expect(isExecutiveEditorialV3(unsafeDataEvidence)).toBe(false);
    for (const unsafe of ['这是一个故意非常非常非常长的中文论证文本，用于确认页面不会通过缩小字体或裁切文字伪装成可用页面。'.repeat(8), 'This deliberately overlong English proof sentence repeats enough words to overflow an exact node rectangle and must select the legacy renderer before it can collide with a visual anchor '.repeat(8)]) {
      const rejected = createExecutiveEditorialV3Spec();
      rejected.designCompiler!.pages[1]!.evidenceUnits![1]!.evidence = unsafe;
      expect(isExecutiveEditorialV3(rejected)).toBe(false);
      expect(renderPreview(rejected)).toContain('data-q1-plan=');
      const zip = await JSZip.loadAsync(await renderPptx(rejected));
      expect(await zip.file('ppt/slides/slide1.xml')!.async('string')).not.toContain('TL / EDITORIAL');
    }
  });
});

describe('PPT Design Compiler V4 ten-page Executive Editorial demo', () => {
  it('keeps the frozen ten-page role/track map and uses a shared V4 ledger', async () => {
    const plan = createExecutiveEditorialV4Plan(); const spec = createExecutiveEditorialV4Spec();
    expect(plan.pages.map((page) => page.role)).toEqual(EXECUTIVE_EDITORIAL_V4_ROLES);
    expect(plan.pages.map((page) => page.pageDesignBrief!.track)).toEqual(['showcase', 'showcase', 'text', 'text-display', 'text', 'text-display', 'text', 'showcase', 'text-display', 'showcase']);
    expect(plan.pages.every((page) => page.pageDesignBrief!.informationUnits.length >= 1 && page.pageDesignBrief!.informationUnits.length <= 4)).toBe(true);
    expect(new Set(plan.pages.map((page) => page.pageDesignBrief!.composition)).size).toBeGreaterThanOrEqual(6);
    expect(isExecutiveEditorialV4(spec)).toBe(true);
    plan.pages.forEach((page, index) => expect(hasSafeV2B2RenderPlan(createV4RenderPlan(page, spec.slides[index]!))).toBe(true));
    const preview = renderPreview(spec);
    expect([...preview.matchAll(/<section[^>]+data-role="([^"]+)"/g)].map((m) => m[1])).toEqual(EXECUTIVE_EDITORIAL_V4_ROLES);
    expect(preview).toContain(' / 10');
    const zip = await JSZip.loadAsync(await renderPptx(spec));
    expect(Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))).toHaveLength(10);
    expect(await zip.file('ppt/slides/slide1.xml')!.async('string')).toContain(spec.slides[0]!.title);
  });
  it('fails closed to legacy for malformed or unsafe V4 plans before either renderer emits the route', async () => {
    const malformed = createExecutiveEditorialV4Spec(); malformed.designCompiler!.pages[4]!.role = 'roadmap';
    expect(isExecutiveEditorialV4(malformed)).toBe(false); expect(renderPreview(malformed)).toContain('data-q1-plan=');
    const tooLong = createExecutiveEditorialV4Spec(); tooLong.designCompiler!.pages[8]!.evidenceUnits![1]!.claim = '这是一个必须被拒绝的超长中文洞察标题，用于证明十页路线不会依赖缩小字体、裁剪文字或覆盖照片来伪装为可用页面'.repeat(3);
    expect(isExecutiveEditorialV4(tooLong)).toBe(false);
    const zip = await JSZip.loadAsync(await renderPptx(tooLong));
    expect(await zip.file('ppt/slides/slide1.xml')!.async('string')).not.toContain('TL / EDITORIAL');
  });
});

describe('PPT Design Compiler M5 visual-system registry', () => {
  it('registers stable visual systems while leaving the unavailable future style fail-closed', () => {
    expect(Object.keys(VISUAL_SYSTEM_REGISTRY)).toEqual(['executive-editorial', 'clean-geometric', 'playful-consumer']);
    expect(VISUAL_SYSTEM_REGISTRY['clean-geometric'].status).toBe('renderable');
    expect(VISUAL_SYSTEM_REGISTRY['playful-consumer'].status).toBe('unavailable');
    expect(visualSystemDefinitionFor('playful-consumer').id).toBe('clean-geometric');
  });
});

describe('PPT Design Compiler M5 Clean Geometric R10 visual kernel', () => {
  it('resolves three typed blueprints through one slot-owned geometry ledger', () => {
    expect(R10_BLUEPRINT_IDS).toEqual(['opener', 'comparison', 'capability-matrix']);
    const ledgers = R10_BLUEPRINT_IDS.map(createR10Ledger);
    expect(ledgers.every(hasSafeR10Ledger)).toBe(true);
    const opener = ledgers[0]!;
    expect(opener.items.some(item => ['signal-field', 'signal-field-inner', 'signal-value', 'signal-scale'].includes(item.slot))).toBe(false);
    expect(opener.items.some(item => item.text?.includes('72%') || item.text?.includes('72/100'))).toBe(false);
    const signalTracks = opener.items.filter(item => item.peerGroup === 'opener-signal-tracks');
    expect(signalTracks).toHaveLength(3);
    expect(new Set(signalTracks.map(item => `${item.primitive}/${item.strokePt}/${item.strokeColor}`))).toEqual(new Set(['connector/1.6/38BDF8']));
    expect(signalTracks.map(item => item.lineDirection)).toEqual(['down', 'horizontal', 'up']);
    expect(opener.readingPath).toEqual(['signal-label-behavior', 'signal-track-behavior', 'signal-label-transaction', 'signal-track-transaction', 'signal-label-review', 'signal-track-review', 'decision-plane', 'decision-count', 'decision-claim', 'decision-action']);
    expect(opener.allowedIntersections).toContainEqual(['signal-track-behavior', 'decision-plane']);
    expect(opener.items.find(item => item.slot === 'decision-count')?.text).toBe('03 → 01');
    expect(opener.items.find(item => item.slot === 'decision-claim')?.text).toBe('一个判断，驱动增长');
    expect(new Set(['decision-count', 'decision-claim', 'decision-copy', 'decision-action'].map(slot => opener.items.find(item => item.slot === slot)!.rect.x))).toEqual(new Set([8.92]));
    expect(createHash('sha256').update(JSON.stringify(ledgers[1])).digest('hex')).toBe('9e057b8fc1978f72c26a8c815045c0c53607ea93ebcc8fa8f6411aba02efc825');
    expect(createHash('sha256').update(JSON.stringify(ledgers[2])).digest('hex')).toBe('8fb397873ec56b6cb1a950573fc319b9a2a7d3144987ea87bb3f785237095502');
    const comparison = ledgers[1]!;
    for (const peerGroup of ['comparison-row-labels', 'comparison-a-values', 'comparison-b-values']) {
      const peers = comparison.items.filter(item => item.peerGroup === peerGroup);
      expect(peers).toHaveLength(3);
      expect(new Set(peers.map(item => `${item.rect.w}/${item.rect.h}`)).size).toBe(1);
    }
    expect(comparison.items.every(item => item.slot.length > 0 && item.accessibleName.length > 0)).toBe(true);
    expect(comparison.items.find(item => item.slot === 'comparison-disclaimer')?.text).toBe('示意对比：用于说明取舍逻辑，不代表真实业务事实。');
    const missingRequired = { ...comparison, items: comparison.items.filter(item => item.slot !== 'row-two') };
    expect(hasSafeR10Ledger(missingRequired)).toBe(false);
    const missingDisclaimer = { ...comparison, items: comparison.items.filter(item => item.slot !== 'comparison-disclaimer') };
    expect(hasSafeR10Ledger(missingDisclaimer)).toBe(false);
    const tooLong = { ...comparison, items: comparison.items.map(item => item.id === 'a1' ? { ...item, text: '这是一个超过比较行最大字符长度并且必须在布局解析阶段被拒绝的文本内容' } : item) };
    expect(hasSafeR10Ledger(tooLong)).toBe(false);
    const tooLongDisclaimer = { ...comparison, items: comparison.items.map(item => item.slot === 'comparison-disclaimer' ? { ...item, text: '示意对比'.repeat(20) } : item) };
    expect(hasSafeR10Ledger(tooLongDisclaimer)).toBe(false);
    const illegalPrimitive = { ...comparison, items: comparison.items.map(item => item.id === 'a1' ? { ...item, primitive: 'table' as const } : item) };
    expect(hasSafeR10Ledger(illegalPrimitive)).toBe(false);
    expect(isSafeR10Svg(R10_TABLER_CHART_LINE_SVG)).toBe(true);
    expect(isSafeR10Svg('<svg><script>alert(1)</script></svg>')).toBe(false);
    expect(isSafeR10Svg('<svg><image href="https://example.test/a.png"/></svg>')).toBe(false);
  });

  it('shares the capability-matrix semantic data with browser table and native PPTX table', async () => {
    const spec = createCleanGeometricR10Spec();
    const matrix = createR10Ledger('capability-matrix').matrix!;
    const preview = renderPreview(spec);
    expect(preview).toContain('data-blueprint="capability-matrix"');
    expect(preview).toContain('<table class="r10-table"');
    expect(preview).toContain(matrix.headers[1]!);
    expect(preview).toContain(matrix.rows[1]![1]!);
    expect(preview).toContain(matrix.disclaimer);
    const zip = await JSZip.loadAsync(await renderPptx(spec));
    const xml = await zip.file('ppt/slides/slide3.xml')!.async('string');
    expect(xml).toContain(matrix.headers[1]!);
    expect(xml).toContain(matrix.rows[1]![1]!);
    expect(xml).toContain(matrix.disclaimer);
  });

  it('renders the comparison illustrative boundary from the same required ledger slot in preview and PPTX', async () => {
    const disclaimer = createR10Ledger('comparison').items.find(item => item.slot === 'comparison-disclaimer')!.text!;
    const spec = createCleanGeometricR10Spec();
    expect(renderPreview(spec)).toContain(disclaimer);
    const zip = await JSZip.loadAsync(await renderPptx(spec));
    expect(await zip.file('ppt/slides/slide2.xml')!.async('string')).toContain(disclaimer);
  });

  it('keeps the audited local Tabler bytes, exported payload, provenance, notice, and packaged media in one chain', async () => {
    const svgFile = new URL('../src/ai/ppt/assets/tabler/chart-line.svg', import.meta.url);
    const provenanceFile = new URL('../src/ai/ppt/assets/tabler/provenance.json', import.meta.url);
    const noticeFile = new URL('../src/ai/ppt/assets/tabler/NOTICE.md', import.meta.url);
    const localSvg = readFileSync(svgFile, 'utf8');
    const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
    const provenance = JSON.parse(readFileSync(provenanceFile, 'utf8')) as { files: Array<{ path: string; sha256: string }> };
    const expectedHash = sha256(localSvg);
    expect(localSvg).toBe(R10_TABLER_CHART_LINE_SVG);
    expect(expectedHash).toBe('430b9bf7ffa1c149a306a72f735b6d55926c5cdec53942a087f8233adb7da3a7');
    expect(provenance.files).toContainEqual({ path: 'chart-line.svg', sha256: expectedHash, role: 'signal-direction; fixed local blue stroke for Office SVG compatibility' });
    expect(readFileSync(noticeFile, 'utf8')).toContain(expectedHash);
    const zip = await JSZip.loadAsync(await renderPptx(createCleanGeometricR10Spec()));
    const media = Object.keys(zip.files).filter(name => /^ppt\/media\/.*\.svg$/i.test(name));
    expect(media).toHaveLength(1);
    const packagedSvg = await zip.file(media[0]!)!.async('string');
    const normalize = (svg: string) => svg.replace(/\s+/g, ' ').trim();
    expect(normalize(packagedSvg)).toBe(normalize(R10_TABLER_CHART_LINE_SVG));
    expect(sha256(packagedSvg)).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe('PPT Design Compiler M5 Clean Geometric R11 ten-page expansion', () => {
  it('resolves the frozen ten-page taxonomy with seven new typed silhouettes and three byte-stable R10 ledgers', () => {
    expect(R11_BLUEPRINT_IDS).toEqual(['cover', 'opener', 'conclusion', 'data', 'process', 'comparison', 'roadmap', 'capability-matrix', 'synthesis', 'closing']);
    const ledgers = R11_BLUEPRINT_IDS.map(createR11Ledger);
    expect(ledgers.every(hasSafeR11Ledger)).toBe(true);
    expect(new Set(ledgers.map(ledger => ledger.tracks.join('|'))).size).toBeGreaterThanOrEqual(7);
    const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
    expect(hash(ledgers[1])).toBe('1701ee9827b956b3af1812f25338d9b516ecc06f26c9f6e17c77ea40501c8e53');
    expect(hash(ledgers[5])).toBe('9e057b8fc1978f72c26a8c815045c0c53607ea93ebcc8fa8f6411aba02efc825');
    expect(hash(ledgers[7])).toBe('8fb397873ec56b6cb1a950573fc319b9a2a7d3144987ea87bb3f785237095502');
    expect(ledgers[1]).toEqual(createR10Ledger('opener'));
    expect(ledgers[5]).toEqual(createR10Ledger('comparison'));
    expect(ledgers[7]).toEqual(createR10Ledger('capability-matrix'));
    const visible = JSON.stringify(ledgers);
    expect(visible).not.toMatch(/COMMAND|COVER|TL \/|Human 视觉 Gate|进入 Gate/);
    expect(visible).not.toContain('72/100');
  });

  it('fails closed for unsafe R11 geometry and copy while preserving title, section, and body floors', () => {
    const conclusion = createR11Ledger('conclusion');
    expect(conclusion.items.filter(item => 'textRole' in item && item.textRole === 'title').every(item => (item.fontPt ?? 0) >= 35)).toBe(true);
    expect(conclusion.items.filter(item => 'textRole' in item && item.textRole === 'section').every(item => (item.fontPt ?? 0) >= 24)).toBe(true);
    expect(conclusion.items.filter(item => item.primitive === 'text' || item.primitive === 'annotation').every(item => (item.fontPt ?? 0) >= 16)).toBe(true);
    const offCanvas = { ...conclusion, items: conclusion.items.map(item => item.id === 'conclusion-claim' ? { ...item, rect: { ...item.rect, x: 13 } } : item) };
    expect(hasSafeR11Ledger(offCanvas as any)).toBe(false);
    const overlong = { ...conclusion, items: conclusion.items.map(item => item.id === 'reason-one-copy' ? { ...item, text: '这段文本故意超过冻结蓝图允许的容量并且不得通过缩小字体或裁切来伪装安全'.repeat(3) } : item) };
    expect(hasSafeR11Ledger(overlong as any)).toBe(false);
  });

  it('renders two native editable chart objects and the exact shared chart data in preview and PPTX', async () => {
    const spec = createCleanGeometricR11Spec();
    expect(isCleanGeometricR11(spec)).toBe(true);
    for (const blueprint of ['data', 'synthesis'] as const) {
      const ledger = createR11Ledger(blueprint);
      expect('charts' in ledger && ledger.charts).toBeTruthy();
      for (const chart of Object.values(ledger.charts ?? {})) {
        expect(chart.axisLabelFontPt).toBeGreaterThanOrEqual(16);
        expect(chart.dataLabelFontPt).toBeGreaterThanOrEqual(16);
      }
    }
    const preview = renderPreview(spec);
    expect(preview).toContain('data-blueprint="data"');
    expect(preview).toContain('data-slot="trend-chart"');
    expect(preview).toContain('<b style="font-size:16pt">观察</b>');
    expect(preview).toContain('<strong style="font-size:16pt">42</strong>');
    expect(preview).toContain('<small style="font-size:16pt">相对信号指数</small>');
    expect(preview).not.toContain('.r11-chart small{font-size:12pt}');
    expect(preview).toContain('观察');
    expect(preview).toContain('42');
    expect(preview).toContain('示意数据：仅用于说明趋势方向与优先级关系');
    const zip = await JSZip.loadAsync(await renderPptx(spec));
    expect(Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name))).toHaveLength(10);
    const charts = Object.keys(zip.files).filter(name => /^ppt\/charts\/chart\d+\.xml$/.test(name));
    expect(charts).toHaveLength(2);
    const chartXml = await Promise.all(charts.map(name => zip.file(name)!.async('string')));
    expect(chartXml.join('')).toContain('观察');
    expect(chartXml.join('')).toContain('42');
    expect(chartXml.join('')).toContain('输入信号');
  });
});
