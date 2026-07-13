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
      for (let index = 0; index < 3; index += 1) {
        const page = html.replace('</style>', `section.slide{display:none!important}section.slide:nth-of-type(${index + 1}){display:block!important}</style>`);
        const pageFile = path.join(output, `review-${index + 1}.html`); const pngFile = path.join(output, `slide-${index + 1}.png`);
        writeFileSync(pageFile, page);
        await run(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--proxy-server=direct://', '--proxy-bypass-list=*', `--user-data-dir=${profile}`, '--window-size=1920,1080', `--screenshot=${pngFile}`, `file:///${pageFile.replace(/\\/g, '/')}`]);
        rmSync(pageFile, { force: true }); pngs.push(path.basename(pngFile));
      }
    }
  } finally { rmSync(profile, { recursive: true, force: true }); }
  const manifest = { style: 'executive-editorial', roles: spec.designCompiler!.pages.map((page) => page.role), renderer: { pptx: 'native-pptx-shapes-and-text', preview: 'matching-role-specific-html' }, officeRenderer: 'not available or invoked by this offline capture; PPTX evidence is structural, not a visual-equivalence claim', files: { html: { name: path.basename(htmlFile), sha256: hash(htmlFile) }, pptx: { name: path.basename(pptxFile), sha256: hash(pptxFile), bytes: statSync(pptxFile).size, expectedSlideCount: 3 }, pngs }, temporaryProfileCleaned: !existsSync(profile) };
  writeFileSync(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) captureV2AEvidence().catch((error) => { console.error(error); process.exit(1); });
