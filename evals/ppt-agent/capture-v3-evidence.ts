/** Offline V3 six-page proof capture. It never overwrites an earlier pack. */
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createExecutiveEditorialV3Spec } from '../../apps/daemon/src/ai/ppt/executive-editorial-v3.js';
import { renderPreview } from '../../apps/daemon/src/ai/ppt/preview.js';
import { renderPptx } from '../../apps/daemon/src/ai/ppt/pptx-renderer.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, '.artifacts', 'v3-visual-proof-pack-r3');
const browser = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find(existsSync);
const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
async function screenshot(browserPath: string, args: string[]) { await new Promise<void>((resolve, reject) => { const child = spawn(browserPath, args, { windowsHide: true, stdio: 'pipe' }); let stderr = ''; child.stderr.on('data', (data) => { stderr += String(data); }); child.once('error', reject); child.once('close', (code) => code === 0 ? resolve() : reject(new Error(`browser capture failed: ${stderr}`))); }); }

export async function captureV3Evidence() {
  if (existsSync(output)) throw new Error('V3 evidence directory already exists; refusing to overwrite prior evidence.');
  if (!browser) throw new Error('Local Edge executable is unavailable for browser evidence.');
  mkdirSync(output, { recursive: true });
  const spec = createExecutiveEditorialV3Spec(); const html = renderPreview(spec); const pptx = await renderPptx(spec);
  const htmlFile = path.join(output, 'executive-editorial-v3-proof.html'); const pptxFile = path.join(output, 'executive-editorial-v3-proof.pptx'); writeFileSync(htmlFile, html); writeFileSync(pptxFile, pptx);
  const profile = path.join(output, '.disposable-edge-profile'); const pngs: string[] = [];
  try { for (let index = 0; index < 6; index += 1) { const page = html.replace('</style>', `section.slide{display:none!important}section.slide:nth-of-type(${index + 1}){display:block!important}</style>`); const review = path.join(output, `review-${index + 1}.html`); const png = path.join(output, `slide-${index + 1}.png`); writeFileSync(review, page); await screenshot(browser, ['--headless=new', '--disable-gpu', '--disable-background-networking', '--proxy-server=direct://', '--proxy-bypass-list=*', `--user-data-dir=${profile}`, '--window-size=1920,1080', `--screenshot=${png}`, `file:///${review.replace(/\\/g, '/')}`]); pngs.push(path.basename(png)); } } finally { rmSync(profile, { recursive: true, force: true }); for (let index = 0; index < 6; index += 1) rmSync(path.join(output, `review-${index + 1}.html`), { force: true }); }
  if (pngs.length !== 6) throw new Error(`Expected six preview PNGs, got ${pngs.length}.`);
  const pages = spec.designCompiler!.pages;
  writeFileSync(path.join(output, 'manifest.json'), JSON.stringify({ style: 'executive-editorial', milestone: 'v3-visual-proof-pack', content: 'deterministic-illustrative-fixture', capturedAt: new Date().toISOString(), proofPages: pages.map((page, index) => ({ slide: index + 1, proofRole: page.wireframe.id.split('/')[1], track: page.pageDesignBrief!.track, composition: page.pageDesignBrief!.composition, visualAnchor: page.pageDesignBrief!.visualAnchor })), renderer: { pptx: 'native-pptx-shapes-and-editable-text-plus-disclosed-local-photo', preview: 'shared-v3-geometry-ledger' }, officeRenderer: { status: 'pending-local-powerpoint-export' }, assetBoundary: 'One pre-existing local Pexels photo fixture and one recorded Material Symbols development fixture; no runtime external fetch. See fixture-local manifest.', files: { html: { name: path.basename(htmlFile), sha256: hash(htmlFile) }, pptx: { name: path.basename(pptxFile), sha256: hash(pptxFile), bytes: statSync(pptxFile).size, expectedSlideCount: 6 }, previewPngs: pngs.map((name, index) => ({ slide: index + 1, role: pages[index]!.wireframe.id.split('/')[1], name })) }, temporaryProfileCleaned: !existsSync(profile) }, null, 2));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) captureV3Evidence().catch((error) => { console.error(error); process.exit(1); });
