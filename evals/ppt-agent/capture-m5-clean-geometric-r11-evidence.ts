import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import JSZip from '../../apps/daemon/node_modules/jszip/lib/index.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { R10_TABLER_CHART_LINE_SVG } from '../../apps/daemon/src/ai/ppt/clean-geometric-r10.js';
import { R11_BLUEPRINT_IDS, createCleanGeometricR11Spec, createR11Ledger } from '../../apps/daemon/src/ai/ppt/clean-geometric-r11.js';
import { renderPreview } from '../../apps/daemon/src/ai/ppt/preview.js';
import { renderPptx } from '../../apps/daemon/src/ai/ppt/pptx-renderer.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, '.artifacts', 'm5-clean-geometric-r11-r5');
const bytesHash = (value: Buffer | string) => createHash('sha256').update(value).digest('hex');
const fileHash = (file: string) => bytesHash(readFileSync(file));

async function main() {
  if (existsSync(out)) throw new Error('R11 evidence exists; refusing overwrite');
  mkdirSync(out, { recursive: true });
  const spec = createCleanGeometricR11Spec();
  const htmlFile = path.join(out, 'clean-geometric-r11.html');
  const pptxFile = path.join(out, 'clean-geometric-r11.pptx');
  writeFileSync(htmlFile, renderPreview(spec));
  const pptx = await renderPptx(spec);
  writeFileSync(pptxFile, pptx);
  const zip = await JSZip.loadAsync(pptx);
  const slides = Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name));
  const charts = Object.keys(zip.files).filter(name => /^ppt\/charts\/chart\d+\.xml$/.test(name));
  const media = Object.keys(zip.files).filter(name => /^ppt\/media\/.*\.svg$/i.test(name));
  if (slides.length !== 10 || charts.length !== 2 || media.length !== 1) throw new Error(`unexpected R11 package: slides=${slides.length}, charts=${charts.length}, svg=${media.length}`);
  const packagedSvg = await zip.file(media[0]!)!.async('string');
  const localSvg = readFileSync(path.join(root, '../../apps/daemon/src/ai/ppt/assets/tabler/chart-line.svg'), 'utf8');
  const normalize = (svg: string) => svg.replace(/\s+/g, ' ').trim();
  if (localSvg !== R10_TABLER_CHART_LINE_SVG || normalize(packagedSvg) !== normalize(localSvg)) throw new Error('R11 SVG provenance chain diverged');
  const ledgers = Object.fromEntries(R11_BLUEPRINT_IDS.map(id => [id, bytesHash(JSON.stringify(createR11Ledger(id)))]));
  writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({
    style: 'clean-geometric', milestone: 'm5-clean-geometric-r11-r5',
    renderer: { preview: 'shared-r11-final-ledger', pptx: 'native editable PptxGenJS shapes, connectors, charts, table, and SVG' },
    blueprintOrder: R11_BLUEPRINT_IDS, ledgers,
    frozenAccepted: {
      opener: { slide: 2, ledger: '1701ee9827b956b3af1812f25338d9b516ecc06f26c9f6e17c77ea40501c8e53', officePng: '82b7f674fba6481c72bd8fafe32c0b7d6957a33131ac2ed13938b0dcb56425e8' },
      comparison: { slide: 6, ledger: '9e057b8fc1978f72c26a8c815045c0c53607ea93ebcc8fa8f6411aba02efc825', officePng: '1a17f14a88fb1c57f789c6ec6a4a82f956840ff3080fdcb1253f1fb8a774451f' },
      capabilityMatrix: { slide: 8, ledger: '8fb397873ec56b6cb1a950573fc319b9a2a7d3144987ea87bb3f785237095502', officePng: 'ea99718ecfb4d627f906ec97e0914f53be3ca00d87c8265dc4072985ffa4b22c' },
    },
    package: { slideCount: slides.length, nativeChartCount: charts.length, svgMediaCount: media.length },
    files: { html: { name: path.basename(htmlFile), sha256: fileHash(htmlFile) }, pptx: { name: path.basename(pptxFile), sha256: fileHash(pptxFile), bytes: statSync(pptxFile).size, expectedSlideCount: 10 } },
    provenance: { localIcon: { path: 'apps/daemon/src/ai/ppt/assets/tabler/chart-line.svg', sha256: bytesHash(localSvg) }, exportedPayload: { sha256: bytesHash(R10_TABLER_CHART_LINE_SVG), byteExact: true }, pptxMedia: { path: media[0], sha256: bytesHash(packagedSvg), semanticEquivalent: true } },
    officeRenderer: { status: 'pending-local-powerpoint-export' },
  }, null, 2));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
