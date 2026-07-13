import { templatePackFor } from './catalog.js';
import { EXECUTIVE_EDITORIAL_TOKENS } from './design-compiler.js';
import { hasSafeV2B2RenderPlan } from './executive-editorial-v2b2-render-plan.js';
import { createV3RenderPlan } from './executive-editorial-v3-render-plan.js';
import type { ArtDirection, DesignCompilerPlan, DesignPageRole, EvidenceUnit, PageDesignBrief, PageIntent, SlideSpec, V3Composition } from './types.js';

export const EXECUTIVE_EDITORIAL_V3_PROOF_ROLES = [
  'narrative-core-claim', 'comparison', 'process-architecture',
  'narrative-opening', 'data-evidence', 'visual-synthesis',
] as const satisfies readonly DesignPageRole[];

const ART: ArtDirection = {
  styleId: 'executive-editorial', styleVersion: 'v3', tokenSet: EXECUTIVE_EDITORIAL_TOKENS.id,
  motif: 'V2-B showcase language extended by content-driven text and text-display compositions',
  typeSystem: 'centralized local Chinese tokens; exact-node fit; never shrink text to fit',
};

type ProofDefinition = Readonly<{ role: DesignPageRole; proofRole: string; composition: V3Composition; track: 'text' | 'text-display'; title: string; subtitle: string; dark: boolean; units: readonly EvidenceUnit[]; brief: Omit<PageDesignBrief, 'centralClaim' | 'informationUnits'> }>;

const definitions: readonly ProofDefinition[] = [
  {
    role: 'narrative-core-claim', proofRole: 'decision-evidence', composition: 'decision-editorial-split', track: 'text', dark: true,
    title: '先统一判断，再扩大表达', subtitle: '把视觉从一次性制作变成可复用的决策基础',
    units: [
      { id: 'judgment', claim: '先写清取舍', evidence: '所有人先看到同一结论', action: '减少重复解释', visual: 'prose' },
      { id: 'proof', claim: '再补足证据', evidence: '数字、案例和限制各归其位', action: '让讨论回到证据', visual: 'prose' },
      { id: 'move', claim: '最后给出动作', evidence: '一页只服务一个决定', action: '明确下一步', visual: 'prose' },
    ],
    brief: { audienceDecision: '是否先冻结团队共同判断', relationship: 'cause', track: 'text', composition: 'decision-editorial-split', visualAnchor: '强调序号与阅读分栏', assetBrief: 'native editable rules and type only' },
  },
  {
    role: 'comparison', proofRole: 'comparison-evidence', composition: 'comparison-asymmetric-bento', track: 'text', dark: false,
    title: '重复制作的成本，藏在不可见的判断里', subtitle: '比较不是罗列差异，而是让取舍可被看见',
    units: [
      { id: 'before', claim: '一次性制作', evidence: '经验停留在个人，每次重新判断', action: '成本持续累积', visual: 'comparison' },
      { id: 'after', claim: '可复用系统', evidence: '规则进入团队，组件可以调用', action: '质量能够复盘', visual: 'comparison' },
      { id: 'decision', claim: '选择可复用路径', evidence: '把关键判断显性化', action: '形成公共资产', visual: 'comparison' },
    ],
    brief: { audienceDecision: '是否从单次产出改为可复用系统', relationship: 'comparison', track: 'text', composition: 'comparison-asymmetric-bento', visualAnchor: '不等宽的前后证据区', assetBrief: 'native editable comparison geometry only' },
  },
  {
    role: 'process-architecture', proofRole: 'process-evidence', composition: 'process-evidence-rail', track: 'text', dark: true,
    title: '从输入到交付，每一步都留下判断依据', subtitle: '流程不是装饰；它把问题、证据和交付连成一条可审阅的链',
    units: [
      { id: 'input', claim: '输入', evidence: '问题、材料和边界进入同一入口', action: '明确范围', visual: 'process' },
      { id: 'gate', claim: '判断门', evidence: '目标、证据和风险在此校验', action: '决定是否继续', visual: 'process' },
      { id: 'rule', claim: '规则组件', evidence: '把通过条件转为可调用资产', action: '按规则生成', visual: 'process' },
      { id: 'delivery', claim: '交付复盘', evidence: 'PPTX、预览和记录形成闭环', action: '交付并复用', visual: 'process' },
    ],
    brief: { audienceDecision: '是否采用可审阅的工作链', relationship: 'progression', track: 'text', composition: 'process-evidence-rail', visualAnchor: '四段方向性证据轨道', assetBrief: 'native editable chevrons and connectors' },
  },
  {
    role: 'narrative-opening', proofRole: 'photo-insight', composition: 'photo-insight-split', track: 'text-display', dark: false,
    title: '让每次交付，都从同一条判断线开始', subtitle: '照片不是背景，而是“从现场到系统”的语义锚点',
    units: [
      { id: 'scene', claim: '从现场问题出发', evidence: '先把真实场景与限制说清楚', action: '锁定判断边界', visual: 'prose' },
      { id: 'system', claim: '再转成共同语言', evidence: '规则让团队能接住同一件事', action: '形成可调用方法', visual: 'prose' },
    ],
    brief: { audienceDecision: '是否以真实场景统一团队判断', relationship: 'cause', track: 'text-display', composition: 'photo-insight-split', visualAnchor: '已记录本地建筑照片，表达从现场到系统', assetBrief: 'one existing Pexels local development fixture; documented and removable' },
  },
  {
    role: 'data-evidence', proofRole: 'data-narrative', composition: 'data-narrative', track: 'text-display', dark: false,
    title: '效率提升不是一条线，而是一组可验证的信号', subtitle: '示例数据仅用于信息叙事和版式测试，不构成业务事实',
    units: [
      { id: 'signal', claim: '3.2×', evidence: '统一规则后，返工环节减少', action: '先验证高频场景', visual: 'metric' },
      { id: 'evidence', claim: '四段证据链', evidence: '判断、规则、组件、交付共同作用', action: '按链路排查损耗', visual: 'metric' },
      { id: 'implication', claim: '先投资可复用项', evidence: '数据只有导向行动才有意义', action: '形成下一轮假设', visual: 'metric' },
    ],
    brief: { audienceDecision: '是否把投入优先放在可复用规则上', relationship: 'cause', track: 'text-display', composition: 'data-narrative', visualAnchor: '可编辑数据条与大数字读数', assetBrief: 'native editable bars, rules and type only' },
  },
  {
    role: 'visual-synthesis', proofRole: 'case-bento', composition: 'case-bento', track: 'text-display', dark: true,
    title: '一个可复用系统，如何变成组织结果', subtitle: '把定义、资产与度量放进同一张可行动的案例图',
    units: [
      { id: 'language', claim: '共同语言', evidence: '定义判断、层级和信号', action: '减少解释成本', visual: 'synthesis' },
      { id: 'asset', claim: '可复用资产', evidence: '规则、组件和示例可被调用', action: '缩短交付时间', visual: 'synthesis' },
      { id: 'outcome', claim: '组织结果', evidence: '质量、效率与复盘依据同步增长', action: '持续校正投入', visual: 'synthesis' },
    ],
    brief: { audienceDecision: '是否以系统方式建立可持续的交付能力', relationship: 'layer', track: 'text-display', composition: 'case-bento', visualAnchor: '不对称案例块与结果收束区', assetBrief: 'native editable bento geometry only' },
  },
];

function page(definition: ProofDefinition): PageIntent {
  const photo = definition.composition === 'photo-insight-split';
  const asset = photo
    ? { kind: 'local-photo' as const, subject: 'existing local architectural facade development fixture', provenance: 'local-licensed-photo' as const, externalFetch: false as const, assetRef: { manifestPath: 'evals/ppt-agent/fixtures/v3/assets/ASSET-MANIFEST.json', sha256: 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533', sourcePage: 'https://www.pexels.com/photo/architectural-building-facade-at-sunset-29248853/', license: 'https://www.pexels.com/license/' } }
    : { kind: 'native-shape-geometry' as const, subject: `${definition.composition} original native geometry`, provenance: 'local-original' as const, externalFetch: false as const };
  const units = definition.units.map((unit) => ({ ...unit }));
  return {
    role: definition.role, takeaway: definition.title, visualStory: definition.brief.visualAnchor,
    artDirection: { ...ART }, wireframe: { id: `executive-editorial/${definition.proofRole}/v3`, readingOrder: ['decision', 'claim', 'evidence', 'implication'], focalPoint: definition.brief.visualAnchor, density: 'balanced', nativeZones: ['type', 'native-shape-geometry', 'labels'], svgZones: [], visualFamily: definition.track, structureSignature: definition.composition },
    assetRequest: asset, assetRequests: [asset], evidenceUnits: units,
    pageDesignBrief: { ...definition.brief, centralClaim: definition.title, informationUnits: units.map((unit) => unit.claim) },
  };
}

export function createExecutiveEditorialV3Plan(): DesignCompilerPlan {
  const pages = definitions.map(page);
  return {
    brief: { version: 'v3', audience: 'business decision makers', scenario: 'visual proof pack', language: 'zh-CN', visualGoal: 'content pages with V2-B showcase credibility', contentPolicy: 'illustrative-benchmark' },
    contentBrief: { source: 'deterministic-illustrative-fixture', topic: 'visual systems as reusable decision infrastructure', audience: 'business decision makers', decision: 'whether to invest in reusable rules and components' },
    argumentMap: { claim: 'A visual system makes decisions reusable, not merely pages prettier.', evidence: ['shared language reduces re-explanation', 'rules make delivery repeatable', 'review creates evidence for improvement'], action: 'start with one auditable workflow' },
    narrative: { premise: 'A six-page proof pack that turns one operating decision into claim, evidence and implication.', rhythm: definitions.map((definition) => ({ role: definition.role, tone: definition.dark ? 'dark' : 'light' })) }, pages,
  };
}

export function createExecutiveEditorialV3Spec(): SlideSpec {
  const plan = createExecutiveEditorialV3Plan();
  return {
    title: '淘龙设计工作室 / V3 视觉证明包', language: 'zh-CN', scenario: 'pitch', templatePack: templatePackFor('pitch', 'zh-CN'),
    theme: { id: 'investor-dark', style: 'executive editorial', primaryColor: EXECUTIVE_EDITORIAL_TOKENS.palette.lime, accentColor: EXECUTIVE_EDITORIAL_TOKENS.palette.coral, backgroundColor: EXECUTIVE_EDITORIAL_TOKENS.palette.paper, textColor: EXECUTIVE_EDITORIAL_TOKENS.palette.ink, fontFamily: EXECUTIVE_EDITORIAL_TOKENS.typography.display },
    designCompiler: plan,
    slides: definitions.map((definition) => ({ type: definition.role === 'comparison' ? 'comparison' : definition.role === 'process-architecture' ? 'process' : definition.role === 'data-evidence' ? 'chart' : definition.role === 'visual-synthesis' ? 'case-study' : 'content', title: definition.title, subtitle: definition.subtitle, visualIntent: definition.title })),
  };
}

const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const unsafe = /\b(?:debug|placeholder|todo|tbd|dummy|lorem\s+ipsum|to\s+be\s+filled)\b|待补充|待填充/i;

/** V3 is opt-in and fail-closed; rejected fixture input stays on legacy renderers. */
export function isExecutiveEditorialV3(spec: SlideSpec): boolean {
  const plan = spec?.designCompiler; const pages = plan?.pages;
  if (!plan || !pages || pages.length !== 6 || spec.slides.length !== 6 || plan.brief.version !== 'v3' || plan.brief.contentPolicy !== 'illustrative-benchmark' || plan.contentBrief?.source !== 'deterministic-illustrative-fixture') return false;
  if (plan.narrative.rhythm.length !== 6 || !plan.argumentMap || !nonEmpty(plan.argumentMap.claim)) return false;
  const signatures = pages.map((entry) => entry.wireframe?.structureSignature);
  if (signatures.some((signature) => !nonEmpty(signature)) || signatures.some((signature, index) => index >= 2 && signature === signatures[index - 1] && signature === signatures[index - 2])) return false;
  for (let index = 0; index < pages.length; index += 1) {
    const current = pages[index]!; const definition = definitions[index]!; const slide = spec.slides[index]!; const brief = current.pageDesignBrief;
    if (current.role !== definition.role || current.wireframe?.id !== `executive-editorial/${definition.proofRole}/v3` || current.wireframe.structureSignature !== definition.composition || current.artDirection?.styleVersion !== 'v3' || !brief || brief.track !== definition.track || brief.composition !== definition.composition || brief.informationUnits.length < 2 || brief.informationUnits.length > 4) return false;
    if (!current.evidenceUnits || current.evidenceUnits.length !== definition.units.length || !nonEmpty(slide.title) || !nonEmpty(slide.visualIntent) || !hasSafeV2B2RenderPlan(createV3RenderPlan(current, slide))) return false;
    if (!current.assetRequests.every((request) => request.externalFetch === false) || current.assetRequest.externalFetch !== false) return false;
  }
  const rendered = JSON.stringify({ title: spec.title, slides: spec.slides, plan });
  return !unsafe.test(rendered);
}
