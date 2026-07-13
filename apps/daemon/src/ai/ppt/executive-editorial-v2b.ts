import { templatePackFor } from './catalog.js';
import { EXECUTIVE_EDITORIAL_TOKENS } from './design-compiler.js';
import type { ArtDirection, DesignCompilerPlan, DesignPageRole, PageIntent, SlideSpec } from './types.js';

export const EXECUTIVE_EDITORIAL_V2B_ROLES: readonly DesignPageRole[] = [
  'hero-cover', 'narrative-opening', 'narrative-core-claim', 'data-evidence', 'comparison',
  'capability-matrix', 'process-architecture', 'roadmap', 'visual-synthesis', 'closing',
] as const;

const ART: ArtDirection = { styleId: 'executive-editorial', styleVersion: 'v2-b', tokenSet: EXECUTIVE_EDITORIAL_TOKENS.id, motif: 'editorial blocks, measured lines, and restrained lime signals', typeSystem: 'centralized local Chinese placeholder tokens' };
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
  return {
    role, takeaway, visualStory, artDirection: ART,
    wireframe: { id: `executive-editorial/${role}/v2-b`, readingOrder: ['section', 'title', 'evidence', 'signal'], focalPoint: role, density, nativeZones: photo ? ['type', 'labels'] : ['type', 'original-shape-geometry', 'labels'], svgZones: photo ? ['original-editorial-hero-overlay'] : [] },
    assetRequest: photo ? { kind: 'local-photo', subject: 'licensed local architectural facade photo', provenance: 'local-licensed-photo', externalFetch: false, assetRef: { manifestPath: 'evals/ppt-agent/fixtures/v2-a/assets/ASSET-MANIFEST.json', sha256: 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533', sourcePage: 'https://www.pexels.com/photo/architectural-building-facade-at-sunset-29248853/', license: 'https://www.pexels.com/license/' } } : { kind: 'native-shape-geometry', subject: `${role} original native-shape geometry`, provenance: 'local-original', externalFetch: false },
    assetRequests: photo ? [{ kind: 'local-photo', subject: 'licensed local architectural facade photo', provenance: 'local-licensed-photo', externalFetch: false, assetRef: { manifestPath: 'evals/ppt-agent/fixtures/v2-a/assets/ASSET-MANIFEST.json', sha256: 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533', sourcePage: 'https://www.pexels.com/photo/architectural-building-facade-at-sunset-29248853/', license: 'https://www.pexels.com/license/' } }, { kind: 'local-svg', subject: 'original editorial hero overlay SVG authored in this repository', provenance: 'local-original', externalFetch: false }] : [{ kind: 'native-shape-geometry', subject: `${role} original native-shape geometry`, provenance: 'local-original', externalFetch: false }],
  };
}

export function createExecutiveEditorialV2BPlan(): DesignCompilerPlan {
  return { brief: { version: 'v2', audience: '商业决策者', scenario: 'strategy benchmark', language: 'zh-CN', visualGoal: '十页 Executive Editorial 商业展示基准', contentPolicy: 'illustrative-benchmark' }, narrative: { premise: '把视觉基建从一次性交付转化为组织可复用的增长能力。', rhythm: EXECUTIVE_EDITORIAL_V2B_ROLES.map((role) => ({ role, tone: roleCopy[role][3] })) }, pages: EXECUTIVE_EDITORIAL_V2B_ROLES.map(intent) };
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

export function isExecutiveEditorialV2B(spec: SlideSpec): boolean {
  const pages = spec.designCompiler?.pages;
  if (!pages || pages.length !== 10 || spec.slides.length !== 10) return false;
  const text = spec.slides.map((slide) => `${slide.title}|${slide.subtitle ?? ''}`);
  const titles = spec.slides.map((slide) => slide.title.trim());
  return pages.every((page, index) => page.role === EXECUTIVE_EDITORIAL_V2B_ROLES[index] && page.artDirection.styleVersion === 'v2-b' && page.wireframe.id === `executive-editorial/${page.role}/v2-b` && page.assetRequest.externalFetch === false) && new Set(text).size === text.length && new Set(titles).size === titles.length && !text.some((value) => /debug|model|placeholder/i.test(value));
}
