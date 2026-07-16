/** Offline M7 production-content evidence. Refuses to overwrite prior evidence. */
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from '../../apps/daemon/node_modules/jszip/lib/index.js';
import { createPptAgentDelivery } from '../../apps/daemon/src/ppt-agent.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, '.artifacts', 'm7-content-planner-r10');
const browser = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);
const forbidden = /方案一|方案二|维度一|维度二|维度三|连续证据|明确行动|(?:^|[>\s])取舍(?:[<\s]|$)|Option A|Option B|Dimension [123]|Trade-off/i;
const staleVisualResidue = /本页结构计数|内容条目|指标条目|论证条目|先讲结论，?再讲证据/;
const staleSourceResidue = /大标题、品牌色|用户输入一句需求|当前做法：依赖人工经验|把信息组织成听众|用趋势图表达|用对比帮助听众|用一个场景证明方案可落地/;
const sha256 = (value: Buffer | string) => createHash('sha256').update(value).digest('hex');
const fileHash = (file: string) => sha256(readFileSync(file));

async function screenshot(exe: string, args: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(exe, args, { windowsHide: true, stdio: 'pipe' });
    let stderr = '';
    child.stderr.on('data', value => { stderr += String(value); });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(new Error(`browser capture failed: ${stderr}`)));
  });
}

async function captureDeck(name: 'clean-geometric' | 'executive-editorial', prompt: string, requiredTerms: RegExp[]) {
  const out = path.join(output, name);
  mkdirSync(out, { recursive: true });
  const delivery = await createPptAgentDelivery({ prompt, projectName: '淘龙 AI', visualSystemId: name });
  if (delivery.spec.slides.length !== 10 || delivery.spec.visualSystemId !== name) throw new Error(`${name} did not compile to the requested ten-page system`);
  const audienceText = JSON.stringify(delivery.spec);
  if (forbidden.test(audienceText) || staleSourceResidue.test(audienceText) || forbidden.test(delivery.previewHtml) || staleVisualResidue.test(delivery.previewHtml)) throw new Error(`${name} contains forbidden or stale audience residue`);
  for (const term of requiredTerms) if (!term.test(audienceText)) throw new Error(`${name} is missing topic-specific term ${term}`);

  const htmlFile = path.join(out, `${name}.html`);
  const pptxFile = path.join(out, `${name}.pptx`);
  const specFile = path.join(out, `${name}.spec.json`);
  writeFileSync(htmlFile, delivery.previewHtml);
  writeFileSync(pptxFile, delivery.pptxBuffer);
  writeFileSync(specFile, JSON.stringify(delivery.spec, null, 2));
  const zip = await JSZip.loadAsync(delivery.pptxBuffer);
  const slideFiles = Object.keys(zip.files).filter(file => /^ppt\/slides\/slide\d+\.xml$/i.test(file));
  if (slideFiles.length !== 10) throw new Error(`${name} package has ${slideFiles.length} slides`);
  const xml = (await Promise.all(slideFiles.map(file => zip.file(file)!.async('string')))).join('\n');
  if (forbidden.test(xml) || staleVisualResidue.test(xml)) throw new Error(`${name} PPTX contains forbidden or stale audience residue`);
  for (const term of requiredTerms) if (!term.test(delivery.previewHtml) || !term.test(xml)) throw new Error(`${name} did not preserve ${term} in preview and PPTX`);

  const profile = path.join(out, '.disposable-edge-profile');
  const previews: Array<{ slide: number; name: string; sha256: string }> = [];
  try {
    for (let index = 0; index < 10; index += 1) {
      const review = path.join(out, `review-${index + 1}.html`);
      const png = path.join(out, `browser-slide-${index + 1}.png`);
      writeFileSync(review, delivery.previewHtml.replace('</style>', `main>section{display:none!important}main>section:nth-of-type(${index + 1}){display:block!important}</style>`));
      await screenshot(browser!, ['--headless=new', '--disable-gpu', '--disable-background-networking', '--proxy-server=direct://', '--proxy-bypass-list=*', `--user-data-dir=${profile}`, '--window-size=1920,1080', `--screenshot=${png}`, `file:///${review.replace(/\\/g, '/')}`]);
      previews.push({ slide: index + 1, name: path.basename(png), sha256: fileHash(png) });
      rmSync(review, { force: true });
    }
  } finally {
    rmSync(profile, { recursive: true, force: true });
    for (let index = 0; index < 10; index += 1) rmSync(path.join(out, `review-${index + 1}.html`), { force: true });
  }

  return {
    style: name, prompt, scenario: delivery.spec.scenario, templatePack: delivery.spec.templatePack.id,
    roles: ['cover', 'opener', 'conclusion', 'data', 'process', 'comparison', 'roadmap', 'capability-matrix', 'synthesis', 'closing'],
    contentRubric: { forbiddenResidue: 'pass', topicTerms: requiredTerms.map(value => String(value)), sharedPreviewPptx: 'pass' },
    checks: delivery.checks,
    files: {
      html: { name: path.basename(htmlFile), bytes: statSync(htmlFile).size, sha256: fileHash(htmlFile) },
      pptx: { name: path.basename(pptxFile), bytes: statSync(pptxFile).size, sha256: fileHash(pptxFile), expectedSlideCount: 10 },
      spec: { name: path.basename(specFile), bytes: statSync(specFile).size, sha256: fileHash(specFile) },
      browserPngs: previews,
    },
    officeRenderer: { status: 'pending-local-powerpoint-export' },
  };
}

async function main() {
  if (existsSync(output)) throw new Error('M7 evidence directory already exists; refusing overwrite.');
  if (!browser) throw new Error('Local Edge executable unavailable.');
  mkdirSync(output, { recursive: true });
  const clean = await captureDeck('clean-geometric', '请生成十页中文年度经营复盘 PPT，面向管理层梳理周报信号、月报归因、预算纠偏、责任人和下一年度行动；缺失经营事实必须标注需用户提供。', [/周报信号/, /月报归因/, /预算动作/, /责任复盘/, /先核验增量来源/]);
  const editorial = await captureDeck('executive-editorial', '请生成十页中文 AI 产品战略汇报 PPT，面向管理层说明内容规划、两套视觉系统、可编辑 PPTX、质量评测与用户交付闭环。', [/内容规划/, /可编辑\s*PPTX/, /内容质量门/, /质量评测/, /交付验收/]);
  writeFileSync(path.join(output, 'manifest.json'), JSON.stringify({
    milestone: 'm7-content-planner-r10', capturedAt: new Date().toISOString(), providerCalls: 0,
    plannerMode: 'production-no-provider-fallback',
    proofScope: 'M7 topic-specific fallback, content gate, production compiler, preview and PPTX binding for both approved visual systems.',
    limitation: 'No paid/online provider was called; prompt-contract effectiveness against a live provider remains unproven.',
    decks: [clean, editorial],
  }, null, 2));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
