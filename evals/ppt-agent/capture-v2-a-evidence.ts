/** Offline-only V2-A evidence capture. Run with a TS loader after daemon build. */
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createExecutiveEditorialProofSpec } from '../../apps/daemon/src/ai/ppt/design-compiler.js';
import { renderPreview } from '../../apps/daemon/src/ai/ppt/preview.js';
import { renderPptx } from '../../apps/daemon/src/ai/ppt/pptx-renderer.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, '.artifacts', 'v2-a');
const assetManifestFile = path.join(root, 'fixtures', 'v2-a', 'assets', 'ASSET-MANIFEST.json');
const browser = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find(existsSync);
const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');

async function run(browserPath: string, args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(browserPath, args, { windowsHide: true, stdio: 'pipe' }); let stderr = '';
    child.stderr.on('data', (data) => { stderr += String(data); }); child.once('error', reject);
    child.once('close', (code) => code === 0 ? resolve() : reject(new Error(`browser capture failed: ${stderr}`)));
  });
}

export async function captureV2AEvidence() {
  rmSync(output, { recursive: true, force: true }); mkdirSync(output, { recursive: true });
  const spec = createExecutiveEditorialProofSpec(); const html = renderPreview(spec); const pptx = await renderPptx(spec);
  const htmlFile = path.join(output, 'executive-editorial-proof.html'); const pptxFile = path.join(output, 'executive-editorial-proof.pptx');
  writeFileSync(htmlFile, html); writeFileSync(pptxFile, pptx);
  const profile = path.join(output, '.disposable-edge-profile');
  const pngs: string[] = [];
  try {
    if (browser) {
      for (let index = 0; index < 4; index += 1) {
        const page = html.replace('</style>', `section.slide{display:none!important}section.slide:nth-of-type(${index + 1}){display:block!important}</style>`);
        const pageFile = path.join(output, `review-${index + 1}.html`); const pngFile = path.join(output, `slide-${index + 1}.png`);
        writeFileSync(pageFile, page);
        await run(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--proxy-server=direct://', '--proxy-bypass-list=*', `--user-data-dir=${profile}`, '--window-size=1920,1080', `--screenshot=${pngFile}`, `file:///${pageFile.replace(/\\/g, '/')}`]);
        rmSync(pageFile, { force: true }); pngs.push(path.basename(pngFile));
      }
    }
  } finally { rmSync(profile, { recursive: true, force: true }); }
  const assetManifest = JSON.parse(readFileSync(assetManifestFile, 'utf8'));
  const roles = spec.designCompiler!.pages.map((page) => page.role);
  if (roles.join(',') !== 'hero-cover,data-evidence,capability-matrix,narrative-core-claim') throw new Error('V2-A role order is not the frozen four-page evidence contract.');
  if (pngs.length !== 4) throw new Error(`Expected four role-specific preview PNGs, got ${pngs.length}.`);
  const manifest = {
    style: 'executive-editorial', capturedAt: new Date().toISOString(), roles,
    renderer: { pptx: 'native-pptx-shapes-text-plus-disclosed-local-photo-plus-local-original-svg-overlay', preview: 'matching-role-specific-html-from-shared-role-geometry' },
    officeRenderer: { status: 'pending-local-powerpoint-export', claim: 'PPTX evidence awaits the controlled local PowerPoint COM export; it is not a visual-equivalence claim.' },
    assets: assetManifest.assets,
    renderedAssetRequests: spec.designCompiler!.pages.map((page) => ({ role: page.role, svgZones: page.wireframe.svgZones, assets: page.assetRequests.map((asset) => ({ kind: asset.kind, provenance: asset.provenance, subject: asset.subject, assetRef: asset.assetRef })) })),
    assetBoundary: 'One Pexels-licensed local JPEG fixture is declared by source, license, manifest path, and SHA-256. The hero also embeds one separately recorded local-original SVG overlay; remaining data/matrix geometry is native shapes. No external fetch occurs at capture time.',
    files: { html: { name: path.basename(htmlFile), sha256: hash(htmlFile) }, pptx: { name: path.basename(pptxFile), sha256: hash(pptxFile), bytes: statSync(pptxFile).size, expectedSlideCount: 4 }, previewPngs: pngs.map((name, index) => ({ slide: index + 1, role: roles[index], name })) }, temporaryProfileCleaned: !existsSync(profile),
  };
  writeFileSync(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) captureV2AEvidence().catch((error) => { console.error(error); process.exit(1); });
