/** Offline-only V2-C business-text-master evidence capture. It never overwrites prior packs. */
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createExecutiveEditorialV2BSpec } from '../../apps/daemon/src/ai/ppt/executive-editorial-v2b.js';
import { renderPreview } from '../../apps/daemon/src/ai/ppt/preview.js';
import { renderPptx } from '../../apps/daemon/src/ai/ppt/pptx-renderer.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, '.artifacts', 'v2-c-business-masters-r1');
const browser = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find(existsSync);
const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
async function screenshot(browserPath: string, args: string[]) { await new Promise<void>((resolve, reject) => { const child = spawn(browserPath, args, { windowsHide: true, stdio: 'pipe' }); let stderr = ''; child.stderr.on('data', (data) => { stderr += String(data); }); child.once('error', reject); child.once('close', (code) => code === 0 ? resolve() : reject(new Error(`browser capture failed: ${stderr}`))); }); }

export async function captureV2CEvidence() {
  if (existsSync(output)) throw new Error('V2-C evidence directory already exists; refusing to overwrite prior evidence.');
  mkdirSync(output, { recursive: true });
  const spec = createExecutiveEditorialV2BSpec(); const html = renderPreview(spec); const pptx = await renderPptx(spec);
  const htmlFile = path.join(output, 'executive-editorial-business-masters-ten-page.html'); const pptxFile = path.join(output, 'executive-editorial-business-masters-ten-page.pptx'); writeFileSync(htmlFile, html); writeFileSync(pptxFile, pptx);
  const profile = path.join(output, '.disposable-edge-profile'); const pngs: string[] = [];
  try { if (browser) for (let i = 0; i < 10; i += 1) { const page = html.replace('</style>', `section.slide{display:none!important}section.slide:nth-of-type(${i + 1}){display:block!important}</style>`); const review = path.join(output, `review-${i + 1}.html`); const png = path.join(output, `slide-${i + 1}.png`); writeFileSync(review, page); await screenshot(browser, ['--headless=new', '--disable-gpu', '--disable-background-networking', '--proxy-server=direct://', '--proxy-bypass-list=*', `--user-data-dir=${profile}`, '--window-size=1920,1080', `--screenshot=${png}`, `file:///${review.replace(/\\/g, '/')}`]); pngs.push(path.basename(png)); } } finally { rmSync(profile, { recursive: true, force: true }); for (let i = 0; i < 10; i += 1) rmSync(path.join(output, `review-${i + 1}.html`), { force: true }); }
  if (pngs.length !== 10) throw new Error(`Expected ten preview PNGs, got ${pngs.length}.`);
  writeFileSync(path.join(output, 'manifest.json'), JSON.stringify({ style: 'executive-editorial', milestone: 'v2-c-business-text-masters', content: 'deterministic-illustrative-fixture', tracks: { showcase: [1, 2, 4, 8, 10], text: [3, 5, 6, 7, 9] }, textMasters: { 3: 'executive-split', 5: 'before-after-comparison', 6: 'capability-heatmap', 7: 'four-step-chevron-process', 9: 'three-pillar-executive-summary' }, renderer: { pptx: 'native-pptx-shapes-and-editable-text', preview: 'shared-business-master-ledger' }, officeRenderer: { status: 'pending-local-powerpoint-export' }, assetBoundary: 'Only the existing V2-A Pexels fixture is used for cover; all other visuals are original native shapes. Capture does not fetch external resources.', files: { html: { name: path.basename(htmlFile), sha256: hash(htmlFile) }, pptx: { name: path.basename(pptxFile), sha256: hash(pptxFile), bytes: statSync(pptxFile).size, expectedSlideCount: 10 }, previewPngs: pngs.map((name, index) => ({ slide: index + 1, role: spec.designCompiler!.pages[index]!.role, name })) }, temporaryProfileCleaned: !existsSync(profile) }, null, 2));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) captureV2CEvidence().catch((error) => { console.error(error); process.exit(1); });
