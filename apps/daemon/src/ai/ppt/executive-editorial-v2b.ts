import { templatePackFor } from './catalog.js';
import { EXECUTIVE_EDITORIAL_TOKENS } from './design-compiler.js';
import { hasSafeV2B2Layout } from './executive-editorial-v2b2-layout.js';
import type { ArtDirection, DesignCompilerPlan, DesignPageRole, EvidenceUnit, PageIntent, SlideSpec } from './types.js';

export const EXECUTIVE_EDITORIAL_V2B_ROLES: readonly DesignPageRole[] = [
  'hero-cover', 'narrative-opening', 'narrative-core-claim', 'data-evidence', 'comparison',
  'capability-matrix', 'process-architecture', 'roadmap', 'visual-synthesis', 'closing',
] as const;

/**
 * The renderer's fixed roles are not merely labels: each one declares the
 * visual family and structural grammar it will use in both HTML and PPTX.
 * This is deliberately data rather than a screenshot-only claim, so an
 * accidental sequence of three identical prose/card structures is rejected
 * before either renderer selects the V2-B path.
 */
export const EXECUTIVE_EDITORIAL_V2B_VISUAL_SIGNATURES: Readonly<Record<DesignPageRole, Readonly<{ visualFamily: string; structureSignature: string }>>> = {
  'hero-cover': { visualFamily: 'photo-editorial', structureSignature: 'photo-overlay-title' },
  'narrative-opening': { visualFamily: 'editorial-prose', structureSignature: 'opening-argument-columns' },
  'narrative-core-claim': { visualFamily: 'editorial-prose', structureSignature: 'claim-prose-evidence-margin' },
  'data-evidence': { visualFamily: 'evidence-chain', structureSignature: 'metric-three-evidence-chain' },
  'comparison': { visualFamily: 'contrast', structureSignature: 'two-column-divider' },
  'capability-matrix': { visualFamily: 'matrix', structureSignature: 'three-by-three-map' },
  'process-architecture': { visualFamily: 'process', structureSignature: 'auditable-input-gate-rule-output' },
  'roadmap': { visualFamily: 'roadmap', structureSignature: 'three-stage-axis' },
  'visual-synthesis': { visualFamily: 'synthesis', structureSignature: 'three-layer-definition-assets-results' },
  'closing': { visualFamily: 'closing', structureSignature: 'next-move-block' },
};

const ART: ArtDirection = { styleId: 'executive-editorial', styleVersion: 'v2-c', tokenSet: EXECUTIVE_EDITORIAL_TOKENS.id, motif: 'dual-track executive editorial: restrained showcase anchors and grid-aligned explanatory text', typeSystem: 'centralized local Chinese type tokens; never shrink text to fit' };

const units: Record<Exclude<DesignPageRole, 'hero-cover' | 'closing'>, readonly EvidenceUnit[]> = {
  'narrative-opening': [
    { id: 'friction', claim: '问题不在页面数量', evidence: '判断停留在个人经验里', action: '先统一决策语言', visual: 'prose' },
    { id: 'cost', claim: '重复沟通正在消耗团队', evidence: '每次都重新解释取舍', action: '把共识写成规则', visual: 'prose' },
    { id: 'result', claim: '可复用比更快更重要', evidence: '下一次能直接调用', action: '沉淀为资产', visual: 'prose' },
  ],
  'narrative-core-claim': [
    { id: 'position', claim: '先说清判断', evidence: '读者先理解立场与取舍', action: '再安排视觉重心', visual: 'prose' },
    { id: 'proof', claim: '文字承担论证', evidence: '引语与边注补足语境', action: '图形只解释关系', visual: 'prose' },
    { id: 'use', claim: '一页服务一个决定', evidence: '避免标题、图标与正文重复', action: '留下下一步', visual: 'prose' },
  ],
  'data-evidence': [
    { id: 'metric', claim: '3.2×是示例效率信号', evidence: '统一规则降低返工', action: '先验证可复用率', visual: 'metric' },
    { id: 'mechanism', claim: '效率来自四段工作链', evidence: '判断、规则、组件、交付彼此衔接', action: '按链路排查损耗', visual: 'metric' },
    { id: 'decision', claim: '数据必须导向动作', evidence: '不是展示一条漂亮趋势线', action: '优先投入规则与组件', visual: 'metric' },
  ],
  'comparison': [
    { id: 'before', claim: '一次性制作', evidence: '经验留在个人，每次重新判断', action: '识别重复成本', visual: 'comparison' },
    { id: 'after', claim: '可复用系统', evidence: '规则进入团队，组件可被调用', action: '建立公共资产', visual: 'comparison' },
    { id: 'choice', claim: '取舍必须显性', evidence: '质量才能被审阅和复盘', action: '选择可复用路径', visual: 'comparison' },
  ],
  'capability-matrix': [
    { id: 'axis', claim: '横向能力定义覆盖面', evidence: '策略、网格、场景共同约束', action: '看清能力缺口', visual: 'matrix' },
    { id: 'cells', claim: '纵向系统决定深度', evidence: '洞察、规范、归因在矩阵中相交', action: '标注关键投资点', visual: 'matrix' },
    { id: 'result', claim: '九个交点形成护城河', evidence: '不是九张互不相关的卡片', action: '按组合建设', visual: 'matrix' },
  ],
  'process-architecture': [
    { id: 'input', claim: '输入先被结构化', evidence: '问题、材料与限制进入同一入口', action: '明确问题边界', visual: 'process' },
    { id: 'gate', claim: '判断门决定是否继续', evidence: '目标、证据与风险在此校验', action: '通过后才调用规则', visual: 'process' },
    { id: 'rule', claim: '规则与组件接住判断', evidence: '把通过条件转成可调用的版式、组件与资产', action: '按规则生成并校验', visual: 'process' },
    { id: 'delivery', claim: '输出形成可审阅交付', evidence: 'PPTX、预览与审阅记录留下追溯关系', action: '交付、复用并复盘', visual: 'process' },
  ],
  'roadmap': [
    { id: 'define', claim: '阶段一：定义', evidence: '统一语言、范围与度量口径', action: '冻结最小规则集', visual: 'roadmap' },
    { id: 'pilot', claim: '阶段二：试点', evidence: '在真实任务中验证模板和协作', action: '记录失败模式', visual: 'roadmap' },
    { id: 'scale', claim: '阶段三：规模化', evidence: '高频资产进入组织复用', action: '按指标迭代', visual: 'roadmap' },
  ],
  'visual-synthesis': [
    { id: 'definition', claim: '共同语言', evidence: '把判断、层级和信号说成同一种语言', action: '减少解释成本', visual: 'synthesis' },
    { id: 'assets', claim: '可复用资产', evidence: '规则、组件、示例和版式能够被调用', action: '缩短下一次交付', visual: 'synthesis' },
    { id: 'measure', claim: '组织结果', evidence: '更稳定的质量、效率与复盘依据', action: '用指标持续校正', visual: 'synthesis' },
  ],
};
const roleCopy: Record<DesignPageRole, [string, string, 'airy' | 'balanced', 'dark' | 'light' | 'ink']> = {
  'hero-cover': ['视觉基建，让品牌被快速理解', '摄影、原生覆盖图与克制的大标题建立第一印象。', 'airy', 'dark'],
  'narrative-opening': ['真正的问题不是做不出页面，而是判断无法被复用。', '用一段打开叙事，先说明为何现在需要改变。', 'airy', 'light'],
  'narrative-core-claim': ['先把判断说清楚，再让视觉放大它。', '文本是页面主视觉，论证而非装饰。', 'airy', 'ink'],
  'data-evidence': ['可复用的规则，把交付效率转化为组织能力。', '大数字与四段证据链替代仪表盘式图表。', 'balanced', 'light'],
  'comparison': ['从一次性制作，切换到可复用的系统。', '对照而非卡片，明确呈现取舍。', 'balanced', 'dark'],
  'capability-matrix': ['能力矩阵让三横三纵形成真实护城河。', '真实矩阵呈现能力覆盖，而非九张卡片。', 'balanced', 'ink'],
  'process-architecture': ['工作流先统一判断，再沉淀资产。', '分层流程图展示输入、规则、输出的关系。', 'balanced', 'light'],
  'roadmap': ['用三个阶段把系统从试点推向规模化。', '时间轴展示节奏和每阶段的唯一产出。', 'balanced', 'dark'],
  'visual-synthesis': ['视觉系统最终要成为可调用的共同语言。', '抽象合成图把结构、节奏与信号收束为一张图。', 'airy', 'light'],
  'closing': ['让下一次交付，从一套更好的规则开始。', '闭页回收行动与主张，不重复封面。', 'airy', 'ink'],
};

function intent(role: DesignPageRole): PageIntent {
  const [takeaway, visualStory, density] = roleCopy[role];
  const photo = role === 'hero-cover';
  const signature = EXECUTIVE_EDITORIAL_V2B_VISUAL_SIGNATURES[role];
  return {
    role, takeaway, visualStory, artDirection: { ...ART },
    wireframe: { id: `executive-editorial/${role}/v2-c`, readingOrder: ['section', 'title', 'evidence', 'signal'], focalPoint: role, density, nativeZones: photo ? ['type', 'labels'] : ['type', 'original-shape-geometry', 'labels'], svgZones: photo ? ['original-editorial-hero-overlay'] : [], visualFamily: signature.visualFamily, structureSignature: `${signature.structureSignature}-dual-track` },
    assetRequest: photo ? { kind: 'local-photo', subject: 'licensed local architectural facade photo', provenance: 'local-licensed-photo', externalFetch: false, assetRef: { manifestPath: 'evals/ppt-agent/fixtures/v2-a/assets/ASSET-MANIFEST.json', sha256: 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533', sourcePage: 'https://www.pexels.com/photo/architectural-building-facade-at-sunset-29248853/', license: 'https://www.pexels.com/license/' } } : { kind: 'native-shape-geometry', subject: `${role} original native-shape geometry`, provenance: 'local-original', externalFetch: false },
    assetRequests: photo ? [{ kind: 'local-photo', subject: 'licensed local architectural facade photo', provenance: 'local-licensed-photo', externalFetch: false, assetRef: { manifestPath: 'evals/ppt-agent/fixtures/v2-a/assets/ASSET-MANIFEST.json', sha256: 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533', sourcePage: 'https://www.pexels.com/photo/architectural-building-facade-at-sunset-29248853/', license: 'https://www.pexels.com/license/' } }, { kind: 'local-svg', subject: 'original editorial hero overlay SVG authored in this repository', provenance: 'local-original', externalFetch: false }] : [{ kind: 'native-shape-geometry', subject: `${role} original native-shape geometry`, provenance: 'local-original', externalFetch: false }],
    // The fixture is deterministic but every plan owns its unit objects. A
    // caller's validation mutation must not poison later plans/tests.
    evidenceUnits: role === 'hero-cover' || role === 'closing' ? undefined : units[role].map((unit) => ({ ...unit })),
  };
}

export function createExecutiveEditorialV2BPlan(): DesignCompilerPlan {
  return { brief: { version: 'v2', audience: '商业决策者', scenario: 'strategy benchmark', language: 'zh-CN', visualGoal: '十页 Executive Editorial 信息密度商业展示基准', contentPolicy: 'illustrative-benchmark' }, contentBrief: { source: 'deterministic-illustrative-fixture', topic: '视觉系统如何成为组织资产', audience: '商业决策者', decision: '是否先投资规则、组件与审阅链路' }, argumentMap: { claim: '视觉系统不是装饰，而是可复用的决策基础设施', evidence: ['统一语言减少重复解释', '规则与组件缩短交付', '审阅与度量让质量可持续'], action: '从一个可审阅的工作链开始试点' }, narrative: { premise: '把视觉基建从一次性交付转化为组织可复用的增长能力。', rhythm: EXECUTIVE_EDITORIAL_V2B_ROLES.map((role) => ({ role, tone: roleCopy[role][3] })) }, pages: EXECUTIVE_EDITORIAL_V2B_ROLES.map(intent) };
}

const slides = [
  ['cover', '视觉基建，让品牌被快速理解', '淘龙设计工作室 / 商业展示基准'],
  ['content', '问题从来不是页面不够多', '真正稀缺的是可以被团队重复使用的判断。'],
  ['content', '先把判断说清楚，再让视觉放大它', '一页只服务于一个可被记住的决定。'],
  ['chart', '可复用规则，让交付效率转化为组织能力', '示例数据仅用于版式与叙事测试'],
  ['comparison', '从一次性制作，切换到可复用的系统', '对比让取舍一眼可见'],
  ['matrix', '能力矩阵：三横三纵构筑视觉护城河', '横向能力 × 纵向系统'],
  ['process', '从输入到资产：一条可审阅的工作链', '问题、规则、组件、交付'],
  ['roadmap', '三个阶段，把试点推向规模化', '从定义到复用，再到组织化'],
  ['quote', '视觉系统，是团队共同调用的语言', '不是多做装饰，而是减少无效决策。'],
  ['closing', '让下一次交付，从更好的规则开始', '把第一步变成一个可执行的选择。'],
] as const;

export function createExecutiveEditorialV2BSpec(variation = 'baseline'): SlideSpec {
  const plan = createExecutiveEditorialV2BPlan();
  const suffix = variation === 'baseline' ? '' : variation === 'alternate' ? ' / 变化样本' : ' / 紧凑样本';
  return { title: `淘龙设计工作室${suffix}`, language: 'zh-CN', scenario: 'pitch', templatePack: templatePackFor('pitch', 'zh-CN'), theme: { id: 'investor-dark', style: 'executive editorial', primaryColor: EXECUTIVE_EDITORIAL_TOKENS.palette.lime, accentColor: EXECUTIVE_EDITORIAL_TOKENS.palette.coral, backgroundColor: EXECUTIVE_EDITORIAL_TOKENS.palette.paper, textColor: EXECUTIVE_EDITORIAL_TOKENS.palette.ink, fontFamily: EXECUTIVE_EDITORIAL_TOKENS.typography.display }, designCompiler: plan, slides: slides.map(([type, title, subtitle], index) => ({ type: type as SlideSpec['slides'][number]['type'], title: variation === 'alternate' && index === 1 ? '没有共同语言，经验就无法成为资产' : title, subtitle, visualIntent: plan.pages[index]!.takeaway, metrics: index === 3 ? [{ value: '3.2×', label: '可复用资产的交付效率', note: 'illustrative benchmark' }] : undefined, editorialText: index === 2 ? { body: '当内容先把立场、证据与取舍说清楚，版式就不需要用图标或卡片替代思考。它只需要组织阅读节奏，让关键判断在合适的位置被看见。', pullQuote: '“让文字决定版式的重心。”', marginalia: '适用于观点、策略、复盘与结论页面。' } : undefined, bullets: index === 4 ? ['一次性制作：经验停留在个人', '可复用系统：规则进入团队'] : index === 6 ? ['输入 / 明确问题', '规则 / 统一判断', '资产 / 组件复用', '交付 / 可被审阅'] : index === 7 ? ['01 定义', '02 试点', '03 规模化'] : undefined })) };
}

const DEBUG_OR_PLACEHOLDER_MARKER = /\b(?:debug|placeholder|todo|tbd|dummy|lorem\s+ipsum|to\s+be\s+filled)\b|待补充|待填写/i;
const REQUIRED_READING_ORDER = ['section', 'title', 'evidence', 'signal'];
const V2B_SLIDE_TYPES = ['cover', 'content', 'content', 'chart', 'comparison', 'matrix', 'process', 'roadmap', 'quote', 'closing'] as const;

function arraysEqual(left: readonly string[], right: readonly string[]): boolean {
  return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => value === right[index]);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Collect every user/plan string consumed by either V2-B renderer. */
function renderedStrings(value: unknown, seen = new Set<unknown>()): string[] {
  if (typeof value === 'string') return [value];
  if (!value || typeof value !== 'object' || seen.has(value)) return [];
  seen.add(value);
  if (Array.isArray(value)) return value.flatMap((item) => renderedStrings(item, seen));
  return Object.values(value as Record<string, unknown>).flatMap((item) => renderedStrings(item, seen));
}

export function hasThreeConsecutiveMateriallySameV2BSignatures(pages: readonly PageIntent[]): boolean {
  let previous = '';
  let run = 0;
  for (const page of pages) {
    if (!page || typeof page !== 'object' || !page.wireframe || typeof page.wireframe !== 'object') return true;
    const signature = `${page.wireframe.visualFamily ?? ''}:${page.wireframe.structureSignature ?? ''}`;
    if (!signature || signature === ':') return true;
    run = signature === previous ? run + 1 : 1;
    if (run >= 3) return true;
    previous = signature;
  }
  return false;
}

function isLocalAssetRequest(request: PageIntent['assetRequest'], photo: boolean): boolean {
  if (!request || typeof request !== 'object') return false;
  if (request.externalFetch !== false || !isNonEmptyString(request.subject)) return false;
  if (photo) {
    return request.kind === 'local-photo' && request.provenance === 'local-licensed-photo'
      && !!request.assetRef && typeof request.assetRef === 'object' && Object.values(request.assetRef).every(isNonEmptyString);
  }
  return request.kind === 'native-shape-geometry' && request.provenance === 'local-original' && !request.assetRef;
}

function isExpectedV2BPage(page: PageIntent, index: number): boolean {
  if (!page || typeof page !== 'object') return false;
  const role = EXECUTIVE_EDITORIAL_V2B_ROLES[index];
  if (!role || page.role !== role) return false;
  const photo = role === 'hero-cover';
  const signature = EXECUTIVE_EDITORIAL_V2B_VISUAL_SIGNATURES[role];
  const wireframe = page.wireframe;
  const art = page.artDirection;
  if (!wireframe || typeof wireframe !== 'object' || !art || typeof art !== 'object' || !isNonEmptyString(page.takeaway) || !isNonEmptyString(page.visualStory)) return false;
  if (art.styleId !== 'executive-editorial' || art.styleVersion !== 'v2-c' || art.tokenSet !== EXECUTIVE_EDITORIAL_TOKENS.id || !isNonEmptyString(art.motif) || !isNonEmptyString(art.typeSystem)) return false;
  if (wireframe.id !== `executive-editorial/${role}/v2-c` || wireframe.focalPoint !== role || !arraysEqual(wireframe.readingOrder, REQUIRED_READING_ORDER) || wireframe.visualFamily !== signature.visualFamily || wireframe.structureSignature !== `${signature.structureSignature}-dual-track`) return false;
  if (wireframe.density !== roleCopy[role][2] || !arraysEqual(wireframe.nativeZones, photo ? ['type', 'labels'] : ['type', 'original-shape-geometry', 'labels']) || !arraysEqual(wireframe.svgZones, photo ? ['original-editorial-hero-overlay'] : [])) return false;
  if (!isLocalAssetRequest(page.assetRequest, photo) || !Array.isArray(page.assetRequests) || page.assetRequests.length !== (photo ? 2 : 1) || !page.assetRequests.every((request) => !!request && typeof request === 'object' && request.externalFetch === false)) return false;
  if (!photo) return page.assetRequests[0]!.kind === 'native-shape-geometry' && page.assetRequests[0]!.provenance === 'local-original' && !page.assetRequests[0]!.assetRef;
  return page.assetRequests[0]!.kind === 'local-photo' && page.assetRequests[0]!.provenance === 'local-licensed-photo' && !!page.assetRequests[0]!.assetRef
    && page.assetRequests[1]!.kind === 'local-svg' && page.assetRequests[1]!.provenance === 'local-original' && !page.assetRequests[1]!.assetRef;
}

/**
 * Strict V2-B admission gate. A false result deliberately selects the legacy
 * renderer in both preview.ts and pptx-renderer.ts.
 */
export function isExecutiveEditorialV2B(spec: SlideSpec): boolean {
  if (!spec || typeof spec !== 'object' || !Array.isArray(spec.slides)) return false;
  const plan = spec.designCompiler;
  const pages = plan?.pages;
  if (!plan || typeof plan !== 'object' || !Array.isArray(pages) || pages.length !== 10 || spec.slides.length !== 10 || spec.language !== 'zh-CN' || !plan.brief || typeof plan.brief !== 'object' || !plan.narrative || typeof plan.narrative !== 'object') return false;
  if (plan.brief.version !== 'v2' || plan.brief.language !== spec.language || plan.brief.contentPolicy !== 'illustrative-benchmark' || !isNonEmptyString(plan.brief.audience) || !isNonEmptyString(plan.brief.scenario) || !isNonEmptyString(plan.brief.visualGoal) || !isNonEmptyString(plan.narrative.premise)) return false;
  if (plan.contentBrief?.source !== 'deterministic-illustrative-fixture' || !isNonEmptyString(plan.contentBrief.topic) || !isNonEmptyString(plan.contentBrief.decision) || !plan.argumentMap || !isNonEmptyString(plan.argumentMap.claim) || !Array.isArray(plan.argumentMap.evidence) || plan.argumentMap.evidence.length !== 3 || !isNonEmptyString(plan.argumentMap.action)) return false;
  if (!Array.isArray(plan.narrative.rhythm) || plan.narrative.rhythm.length !== 10 || !plan.narrative.rhythm.every((item, index) => !!item && typeof item === 'object' && item.role === EXECUTIVE_EDITORIAL_V2B_ROLES[index] && ['dark', 'light', 'ink'].includes(item.tone))) return false;
  if (hasThreeConsecutiveMateriallySameV2BSignatures(pages) || !pages.every(isExpectedV2BPage)) return false;
  if (!spec.slides.every((slide, index) => !!slide && typeof slide === 'object' && slide.type === V2B_SLIDE_TYPES[index] && isNonEmptyString(slide.title) && isNonEmptyString(slide.visualIntent) && hasSafeV2B2Layout(pages[index]!.role, slide, pages[index]!.evidenceUnits, pages[index]!))) return false;
  const text = spec.slides.map((slide) => `${slide.title}|${slide.subtitle ?? ''}`);
  const titles = spec.slides.map((slide) => slide.title.trim());
  if (new Set(text).size !== text.length || new Set(titles).size !== titles.length) return false;
  return !renderedStrings({ spec: { title: spec.title, theme: spec.theme, slides: spec.slides }, plan }).some((value) => DEBUG_OR_PLACEHOLDER_MARKER.test(value));
}
