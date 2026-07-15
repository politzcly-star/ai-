/** Offline M6 production-path evidence. Refuses to overwrite prior evidence. */
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from '../../apps/daemon/node_modules/jszip/lib/index.js';
import { createPptAgentDelivery } from '../../apps/daemon/src/ppt-agent.js';
import { createProductionR11Ledger } from '../../apps/daemon/src/ai/ppt/production-visual-compiler.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, '.artifacts', 'm6-production-integration-r12');
const browser = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);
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

function plannedDeck(name: 'clean-geometric' | 'executive-editorial') {
  const clean = name === 'clean-geometric';
  const titles = clean
    ? ['年度经营复盘', '从三类信号收束增长判断', '聚焦高质量复购', '复购与交付效率同步改善', '复盘闭环进入标准流程', '一次性救火与可复用机制', '三阶段推进下一年度增长', '能力矩阵支撑复购增长', '把经营证据收束为行动', '从高频客户复购场景开始']
    : ['淘龙 AI 产品战略', '先对齐管理层的核心问题', '战略结论：聚焦可靠交付', '产品价值获得连续验证', '从需求到交付形成闭环', '一次性生成与交付系统', '三阶段建立产品壁垒', '能力组合决定交付质量', '把证据收束为产品行动', '从一个高频场景开始'];
  const subtitles = clean
    ? ['增长判断、经营证据与下一年度行动', '开场 / 输入、变化与复盘', '结论 / 先明确取舍再配置资源', '数据 / 观察趋势并核验来源', '流程 / 每一步留下检查点', '对比 / 看清短期与长期取舍', '路线图 / 验证、扩展、复盘', '能力矩阵 / 连接场景与结果', '综合页 / 从证据走向负责人', '结尾 / 明确下一步行动']
    : ['面向管理层的十页决策简报', '开场 / 机会、约束与选择', '结论 / 从生成能力走向交付系统', '数据 / 用连续信号验证方向', '流程 / 让质量进入每次交付', '对比 / 选择可复用的产品路径', '路线图 / 验证、复用、规模化', '能力矩阵 / 模型、工作流与质量', '综合页 / 连接场景、证据和行动', '结尾 / 选择试点并持续复盘'];
  const bullets = clean
    ? [
      ['年度结果', '关键变化', '问题复盘'], ['客户行为', '复购变化', '交付复盘'], ['高质量复购', '稳定交付', '持续复盘'], ['复购率改善', '交付周期缩短', '重点客户验证'],
      ['汇集经营信号', '形成增长判断', '明确负责人'], ['人工救火', '标准流程', '重复判断', '直接复用', '结果失散', '持续复盘'], ['验证复购路径', '扩展重点客户', '复盘投入产出'],
      ['经营洞察', '高频复购场景', '可复用流程'], ['重点客户复购', '经营证据链', '负责人和检查点'], ['选择高频客户', '跑通复购闭环', '月度复盘结果'],
    ]
    : [
      ['产品机会', '战略选择', '下一步行动'], ['客户需求', '交付约束', '管理层选择'], ['可靠交付', '可复用系统', '质量闭环'], ['使用增长', '交付成功率', '复用覆盖'],
      ['需求', '生成', '验收', '复盘'], ['一次性生成', '交付系统', '经验分散', '规则复用', '难以追溯', '持续校正'], ['验证高频场景', '复用产品能力', '规模化交付'],
      ['模型能力', '真实工作场景', '可审阅结果'], ['高频试点', '连续证据', '产品行动'], ['选择试点', '记录结果', '复盘产品路径'],
    ];
  return {
    title: titles[0], language: 'zh-CN', scenario: clean ? 'annual' : 'product',
    theme: { id: 'investor-dark', style: clean ? 'clean geometric' : 'executive editorial', primaryColor: clean ? '0B5FFF' : '102A28', accentColor: clean ? '38BDF8' : 'FF6B4A', backgroundColor: 'FFFFFF', textColor: '10213E', fontFamily: 'Microsoft YaHei' },
    slides: titles.map((title, index) => ({
      type: ['cover', 'agenda', 'content', 'chart', 'process', 'comparison', 'roadmap', 'matrix', 'case-study', 'closing'][index],
      title, subtitle: subtitles[index], bullets: bullets[index], speakerNotes: `第 ${index + 1} 页：${title}`,
      ...(!clean && index === 4 ? { contentStrategy: {
        role: 'process',
        decisionQuestion: '产品流程能否稳定形成可靠交付',
        message: '需求、生成、验收、复盘依次推进',
        evidence: '四个步骤分别留下可检查结果',
        takeaway: '质量进入每一次产品交付',
      } } : {}),
      ...(index === 3 ? { chart: { title: clean ? '季度经营信号' : '产品验证信号', labels: clean ? ['Q1', 'Q2', 'Q3', 'Q4'] : ['试点', '复用', '交付', '复盘'], values: clean ? [38, 52, 67, 74] : [24, 43, 61, 78] } } : {}),
    })),
  };
}

async function captureDeck(name: 'clean-geometric' | 'executive-editorial', prompt: string) {
  const out = path.join(output, name);
  mkdirSync(out, { recursive: true });
  const delivery = await createPptAgentDelivery({ prompt, projectName: '淘龙 AI', visualSystemId: name, planner: async () => JSON.stringify(plannedDeck(name)) });
  if (delivery.spec.slides.length !== 10 || delivery.spec.visualSystemId !== name) throw new Error(`${name} did not compile to the requested ten-page system`);
  if (name === 'clean-geometric') {
    const sourceFacts = delivery.spec.slides[5]!.bullets ?? [];
    const rowFacts = createProductionR11Ledger('comparison', delivery.spec.slides[5]!).items
      .filter(item => /option-[ab]-row/.test(item.slot))
      .map(item => item.text);
    if (sourceFacts.length !== 6 || rowFacts.length !== 6 || new Set(rowFacts).size !== 6) {
      throw new Error(`Clean comparison lost its six independent facts: ${JSON.stringify({ sourceFacts, rowFacts })}`);
    }
  }
  const htmlFile = path.join(out, `${name}.html`);
  const pptxFile = path.join(out, `${name}.pptx`);
  writeFileSync(htmlFile, delivery.previewHtml);
  writeFileSync(pptxFile, delivery.pptxBuffer);
  const zip = await JSZip.loadAsync(delivery.pptxBuffer);
  const slideFiles = Object.keys(zip.files).filter(file => /^ppt\/slides\/slide\d+\.xml$/i.test(file));
  if (slideFiles.length !== 10) throw new Error(`${name} package has ${slideFiles.length} slides`);
  const xml = (await Promise.all(slideFiles.map(file => zip.file(file)!.async('string')))).join('\n');
  const firstTitle = delivery.spec.slides[0]!.title;
  if (!delivery.previewHtml.includes(firstTitle) || !xml.includes(firstTitle)) throw new Error(`${name} audience title is not shared by preview and PPTX`);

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
    style: name,
    prompt,
    scenario: delivery.spec.scenario,
    templatePack: delivery.spec.templatePack.id,
    roles: ['cover', 'opener', 'conclusion', 'data', 'process', 'comparison', 'roadmap', 'capability-matrix', 'synthesis', 'closing'],
    checks: delivery.checks,
    files: {
      html: { name: path.basename(htmlFile), bytes: statSync(htmlFile).size, sha256: fileHash(htmlFile) },
      pptx: { name: path.basename(pptxFile), bytes: statSync(pptxFile).size, sha256: fileHash(pptxFile), expectedSlideCount: 10 },
      browserPngs: previews,
    },
    sharedAudienceTitle: firstTitle,
    officeRenderer: { status: 'pending-local-powerpoint-export' },
  };
}

async function main() {
  if (existsSync(output)) throw new Error('M6 evidence directory already exists; refusing overwrite.');
  if (!browser) throw new Error('Local Edge executable unavailable.');
  mkdirSync(output, { recursive: true });
  const clean = await captureDeck('clean-geometric', '请生成一份 10 页中文年度经营复盘 PPT，围绕增长判断、关键数据、执行流程、能力矩阵和下一年度路线图。');
  const editorial = await captureDeck('executive-editorial', '请生成一份 10 页中文 AI 产品战略汇报 PPT，面向管理层说明机会、选择、证据、能力建设和下一步行动。');
  writeFileSync(path.join(output, 'manifest.json'), JSON.stringify({
    milestone: 'm6-production-integration-r12',
    capturedAt: new Date().toISOString(),
    providerCalls: 0,
    plannerMode: 'local-deterministic-seam-simulation',
    proofScope: 'Production planner-to-compiler-to-preview/PPTX binding for two specific non-fixture prompts and all ten approved roles.',
    limitation: 'This evidence does not represent online provider quality and does not approve default no-model fallback content quality.',
    decks: [clean, editorial],
  }, null, 2));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
