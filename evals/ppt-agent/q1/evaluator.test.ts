import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { BLIND_REVIEW_CONTRACT, OPENCLIP_V2_CONTRACT, PUBLIC_REFERENCES, validateFrozenContract } from './contract.js';
import { assessReproducibility, evaluateV2Availability, inspectV0, inspectV1, readFixtureSet, splitPreviewIntoPages, structuralHash, writeBlindReviewPack } from './evaluator.js';
import { adaptLegacySlideSpec } from './planning-contract.js';
import { probeQualitySvg, renderQualitySvg, sanitizeSvg } from './quality-render.js';
import { anonymousPairId, assertReviewerPackageIsAnonymous, firstOnLeft, readPngProof, writeAnonymousComparisonPack } from './visual-evidence.js';
import { Q1_CAPTURE_PROTOCOL } from '../capture-q1-visual-evidence.js';

const q1Root = path.resolve(import.meta.dirname);

describe('PPT Q1 quality evaluator contract', () => {
  it('freezes five metadata-only public references and five original ten-page fixtures', () => {
    expect(() => validateFrozenContract()).not.toThrow();
    expect(PUBLIC_REFERENCES).toHaveLength(5);
    expect(PUBLIC_REFERENCES.every((reference) => reference.normalization.fit === 'contain-letterbox' && reference.normalization.target.width === 1920)).toBe(true);
    const fixtures = readFixtureSet(q1Root);
    expect(fixtures.fixtures).toHaveLength(5);
    expect(fixtures.fixtures.map((fixture) => fixture.id)).toEqual(['F01', 'F02', 'F03', 'F04', 'F05']);
    expect(fixtures.fixtures.every((fixture) => fixture.parameters.slides === 10 && fixture.parameters.canvas === '1280x720')).toBe(true);
  });

  it('uses deterministic structural hashes and extracts exactly ten local page documents', () => {
    const html = '<!doctype html><head><style></style></head><body><main>' + Array.from({ length: 10 }, (_, index) => `<section class="slide content">${index}</section>`).join('') + '</main></body></html>';
    expect(splitPreviewIntoPages(html)).toHaveLength(10);
    expect(structuralHash({ spec: { title: 'stable' }, previewHtml: html })).toBe(structuralHash({ spec: { title: 'stable' }, previewHtml: html }));
  });

  it('keeps unsafe SVG out of V1 and reports the exact V2 model as missing without a local matching weight file', () => {
    expect(inspectV1('', [{ checks: { sanitizedSvg: false } }]).checks.sanitizedSvg).toBe(false);
    expect(evaluateV2Availability()).toMatchObject({ status: '缺模型', contract: OPENCLIP_V2_CONTRACT });
  });

  it('writes label-free blind-review inputs with the frozen 1-7 rubric', () => {
    const output = path.resolve(q1Root, '..', '.artifacts', 'q1-test', 'blind-review');
    const result = writeBlindReviewPack(output, [{ fixtureId: 'F01', page: 1, pageId: 'F01-01', file: 'pages/F01-01.html' }]);
    expect(result.manifestPath).toContain('blind-review-manifest.json');
    expect(BLIND_REVIEW_CONTRACT.scale).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(BLIND_REVIEW_CONTRACT.dimensions).toHaveLength(7);
    expect(BLIND_REVIEW_CONTRACT.passRules).toContain("candidate-over-baseline 'better' >=70%");
    expect(readFileSync(result.manifestPath, 'utf8')).not.toMatch(/candidate|baseline|reference|version|model|round|old|new/i);
    expect(readFileSync(result.manifestPath, 'utf8')).toContain('"slots"');
  });

  it('provides a deterministic legacy SlideSpec-compatible planning seam without importing runtime code', () => {
    const legacy = { title: 'Legacy deck', language: 'en-US' as const, slides: [{ type: 'cover', title: 'Open' }, { type: 'process', title: 'Deliver', bullets: ['Plan', 'Build', 'Review'] }, { type: 'closing', title: 'Commit' }] };
    const first = adaptLegacySlideSpec(legacy);
    expect(first).toEqual(adaptLegacySlideSpec(legacy));
    expect(first.map((plan) => plan.bentoCells.length)).toEqual([1, 5, 2]);
    expect(first.every((plan) => plan.layoutRecipe.minSafeMarginPx === 48 && plan.layoutRecipe.minCardGapPx === 20 && plan.artDirection.focalTreatment === 'one dominant message cell')).toBe(true);
  });

  it('fails V0 when required SVG and PNG pages are not actually emitted while binding a two-run raw replay', () => {
    const fixture = readFixtureSet(q1Root).fixtures[0]!;
    const delivery = { spec: { slides: Array.from({ length: 10 }, () => ({})) }, previewHtml: '<section class="slide"></section>'.repeat(10), pptxBuffer: Buffer.from('pptx') };
    const reproducibility = assessReproducibility(fixture, delivery, delivery);
    const v0 = inspectV0({ fixture, delivery, pageHtml: Array.from({ length: 10 }, (_, index) => `page-${index}`), assetManifest: JSON.parse(readFileSync(path.join(q1Root, 'fixtures', fixture.assetManifest), 'utf8')), reproducibility });
    expect(reproducibility.rawReplayBound).toBe(true);
    expect(reproducibility.runtimeConfigBinding.pass).toBe(false);
    expect(v0.pass).toBe(false);
    expect(v0.checks.normalizedSvgPages1280x720).toBe(false);
    expect(v0.checks.normalizedPngPages1920x1080).toBe(false);
  });

  it('rejects a two-run replay when full normalized preview content drifts despite identical specs and markers', () => {
    const fixture = readFixtureSet(q1Root).fixtures[0]!;
    const first = {
      spec: { slides: [{ type: 'cover', title: 'Stable spec' }] },
      previewHtml: '<!doctype html>\n<head><style>.slide{color:#111}</style></head><body><section class="slide" data-layout="hero">Stable body</section></body>',
    };
    const second = {
      spec: first.spec,
      previewHtml: '<!doctype html>\r\n<head><style>.slide{color:#f60}</style></head><body><section class="slide" data-layout="hero">Stable body</section></body>\r\n',
    };

    const reproducibility = assessReproducibility(fixture, first, second);

    expect(structuralHash(first)).toBe(structuralHash(second));
    expect(reproducibility.firstNormalizedHash).toBe(reproducibility.secondNormalizedHash);
    expect(reproducibility.firstPreviewHash).not.toBe(reproducibility.secondPreviewHash);
    expect(reproducibility.twoRunEqual).toBe(false);
    expect(reproducibility.rawReplayBound).toBe(false);
  });

  it('emits normalized safe SVG for every Q1 visual family without external content', () => {
    const kinds = ['content', 'comparison', 'process', 'matrix', 'chart'];
    const outputs = kinds.map((type) => renderQualitySvg({ type, title: `${type} title`, bullets: ['one', 'two', 'three'] }, 0));
    expect(outputs.every((output) => output.svg.includes('width="1280" height="720"') && Object.values(output.checks).every(Boolean))).toBe(true);
    expect(() => sanitizeSvg('<svg><script>alert(1)</script></svg>')).toThrow('unsafe SVG rejected');
    expect(() => sanitizeSvg('<svg><use href="https://example.com/x.svg"/></svg>')).toThrow('unsafe SVG rejected');
  });

  it('default-denies every URL-bearing SVG attribute and CSS URL bypass form', () => {
    const unsafe = [
      '<svg><use href="#local-fragment"/></svg>',
      '<svg><use xlink:href="//example.com/x"/></svg>',
      '<svg><image src="ftp://example.com/a.png"/></svg>',
      '<svg><rect style="fill:url(#gradient)"/></svg>',
      '<svg><rect style="fill:#fff"/></svg>',
      '<svg><style>@import "https://example.com/a.css";</style></svg>',
      '<svg><rect oNClick="alert(1)"/></svg>',
      '<svg><foreignObject><div/></foreignObject></svg>',
    ];
    for (const value of unsafe) expect(() => sanitizeSvg(value)).toThrow('unsafe SVG rejected');
  });

  it('derives probe facts from SVG bytes and rejects schema-trusting mutations', () => {
    const rendered = renderQualitySvg({ type: 'content', title: 'Probe source of truth', bullets: ['One', 'Two', 'Three'] }, 0);
    const mutations = [
      rendered.svg.replace('x="64" y="190"', 'x="-999" y="190"'),
      rendered.svg.replace('x="830" y="190"', 'x="64" y="190"'),
      rendered.svg.replace('</svg>', '<rect x="64" y="64" width="10" height="10" fill="#FFFFFF"/></svg>'),
      rendered.svg.replace('</svg>', '<text x="64" y="180" font-family="Arial" font-size="18" font-weight="400" fill="#172033">injected</text></svg>'),
      rendered.svg.replace('font-size="36"', 'font-size="12"'),
      rendered.svg.replace('fill="#172033"', 'fill="#FFFFFF"'),
      rendered.svg.replace('fill="#172033"', 'fill="url(#paint)"'),
    ];
    for (const svg of mutations) expect(Object.values(probeQualitySvg(svg, rendered.schema).checks).every(Boolean)).toBe(false);
    const offCanvas = probeQualitySvg(mutations[0]!, rendered.schema);
    expect(offCanvas.checks.safeMargin48px).toBe(false);
    const overlap = probeQualitySvg(mutations[1]!, rendered.schema);
    expect(overlap.checks.noOverlapOrClipping).toBe(false);
    expect(probeQualitySvg(mutations[2]!, rendered.schema).checks.sanitizedSvg).toBe(false);
    expect(probeQualitySvg(mutations[3]!, rendered.schema).checks.sanitizedSvg).toBe(false);
    expect(probeQualitySvg(mutations[4]!, rendered.schema).checks.hierarchy).toBe(false);
    expect(probeQualitySvg(mutations[5]!, rendered.schema).checks.contrastThreshold).toBe(false);
    expect(probeQualitySvg(mutations[6]!, rendered.schema).checks.sanitizedSvg).toBe(false);
    expect(probeQualitySvg(rendered.svg.replace('data-q1-role="layout"', 'data-q1-role="text"'), rendered.schema).checks.sanitizedSvg).toBe(false);
  });

  it('does not upgrade a partial page probe to a V1 pass', () => {
    const rendered = renderQualitySvg({ type: 'content', title: 'Safe layout', bullets: ['One', 'Two', 'Three'] }, 0);
    const failed = { checks: { ...rendered.checks, safeMargin48px: false } };
    expect(inspectV1('', [rendered, failed]).pass).toBe(false);
    expect(inspectV1('', [rendered, failed]).checks.safeMargin48px).toBe(false);
    expect(inspectV1('', undefined).checks.safeMargin48px).toBe('unverified');
  });

  it('builds deterministic anonymous left/right comparison packaging without leaking source labels', () => {
    const output = path.resolve(q1Root, '..', '.artifacts', 'q1-test', 'comparison');
    const png = path.resolve(q1Root, '..', '.artifacts', 'q1-test', 'fixture.png');
    const validPng = Buffer.alloc(1057);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(validPng, 0);
    validPng.writeUInt32BE(13, 8); validPng.write('IHDR', 12); validPng.writeUInt32BE(1920, 16); validPng.writeUInt32BE(1080, 20);
    // The helper validates a real header and dimensions; this fixture only needs
    // a local, non-empty test input because browser capture is integration-only.
    writeFileSync(png, validPng);
    expect(readPngProof(png)).toMatchObject({ width: 1920, height: 1080 });
    const inputs = Array.from({ length: 50 }, (_, index) => ({ pageId: `F${String(Math.floor(index / 10) + 1).padStart(2, '0')}-${String(index % 10 + 1).padStart(2, '0')}`, firstPath: png, secondPath: png }));
    const result = writeAnonymousComparisonPack(output, inputs);
    expect(anonymousPairId('F01-01')).toBe(anonymousPairId('F01-01'));
    expect(firstOnLeft('F01-01')).toBe(firstOnLeft('F01-01'));
    assertReviewerPackageIsAnonymous(output);
    expect(readFileSync(result.manifestPath, 'utf8')).not.toMatch(/candidate|baseline|reference|version|model|round|old|new/i);
  });

  it('freezes the loopback-only browser capture protocol and root-level proof reconciliation key', () => {
    expect(Q1_CAPTURE_PROTOCOL.viewport).toEqual({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    expect(Q1_CAPTURE_PROTOCOL.loopbackHost).toBe('127.0.0.1');
    expect(Q1_CAPTURE_PROTOCOL.browserArguments).toEqual(expect.arrayContaining([
      '--proxy-server=direct://',
      '--proxy-bypass-list=*',
      '--host-resolver-rules=MAP * 0.0.0.0, EXCLUDE 127.0.0.1',
      '--window-size=1920,1080',
    ]));
    const captureSource = readFileSync(path.resolve(q1Root, '..', 'capture-q1-visual-evidence.ts'), 'utf8');
    expect(captureSource).toContain('if (records.length !== 100)');
    expect(captureSource).toContain('reconciliationKey: path.relative(outputDir, blind.reconciliationKeyPath)');
    expect(captureSource).toContain('temporaryProfile: true');
  });
});
