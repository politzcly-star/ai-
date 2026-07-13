import { templatePackFor } from './catalog.js';
import type { ArtDirection, DesignCompilerPlan, DesignPageRole, PageIntent, SlideSpec } from './types.js';

/** Local placeholder only. Font licensing is intentionally not asserted here. */
export const EXECUTIVE_EDITORIAL_TOKENS = {
  id: 'executive-editorial-v1',
  palette: { ink: '102A28', paper: 'F4F0E8', moss: '245A4C', lime: 'B7E35A', coral: 'EA6A47', mist: 'DDE7DD', line: '9DB7AA' },
  typography: { display: 'Microsoft YaHei', body: 'Microsoft YaHei', fallback: 'Arial' },
  geometry: { width: 13.333, height: 7.5, rail: 0.62 },
} as const;

/**
 * Fixed V2-A visual vocabulary shared by the HTML preview and native PPTX
 * renderers. This prevents either output from becoming a separate mockup.
 */
export const EXECUTIVE_EDITORIAL_VISUAL_CONTENT = {
  heroPhotoCredit: 'Photo: Sonny Sixteen / Pexels · local fixture',
  evidence: {
    kicker: '证据 / 示例基准',
    annotation: '当规则可复用，交付速度才会沉淀为组织能力。',
    stages: ['统一判断', '沉淀规范', '复用组件', '形成系统'],
  },
  matrix: {
    columns: ['品牌策略', '网格工程', '场景适配'],
    rows: ['洞察判断', '规范自动化', '效果归因'],
    cells: ['定义方向', '建立规则', '形成场景', '同步语言', '系统化交付', '快速适配', '验证认知', '度量效率', '沉淀资产'],
  },
} as const;

const ART: ArtDirection = {
  styleId: 'executive-editorial', styleVersion: 'v2-a', tokenSet: EXECUTIVE_EDITORIAL_TOKENS.id,
  motif: 'offset editorial blocks with a restrained lime signal', typeSystem: 'centralized local Chinese placeholder tokens',
};

function page(role: DesignPageRole, takeaway: string, visualStory: string, readingOrder: string[], focalPoint: string, density: 'airy' | 'balanced'): PageIntent {
  const isHero = role === 'hero-cover';
  const primaryAsset = isHero
    ? {
      kind: 'local-photo' as const, subject: 'licensed local architectural facade photo',
      provenance: 'local-licensed-photo' as const, externalFetch: false as const,
      assetRef: {
        manifestPath: 'evals/ppt-agent/fixtures/v2-a/assets/ASSET-MANIFEST.json',
        sha256: 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533',
        sourcePage: 'https://www.pexels.com/photo/architectural-building-facade-at-sunset-29248853/',
        license: 'https://www.pexels.com/license/',
      },
    }
    : { kind: 'native-shape-geometry' as const, subject: `${role} original native-shape geometry`, provenance: 'local-original' as const, externalFetch: false as const };
  const assetRequests = isHero
    ? [primaryAsset, { kind: 'local-svg' as const, subject: 'original editorial hero overlay SVG authored in this repository', provenance: 'local-original' as const, externalFetch: false as const }]
    : [primaryAsset];
  return {
    role, takeaway, visualStory, artDirection: ART,
    wireframe: {
      id: `executive-editorial/${role}/v1`, readingOrder, focalPoint, density,
      nativeZones: isHero ? ['type', 'labels'] : ['type', 'data', 'labels', 'original-shape-geometry'],
      svgZones: isHero ? ['original-editorial-hero-overlay'] : [],
    },
    assetRequest: primaryAsset,
    assetRequests,
  };
}

export function createExecutiveEditorialPlan(): DesignCompilerPlan {
  return {
    brief: { version: 'v2', audience: '商业决策者', scenario: 'strategy benchmark', language: 'zh-CN', visualGoal: '可直接展示的 Executive Editorial 三页证明', contentPolicy: 'illustrative-benchmark' },
    narrative: { premise: '把视觉基建从交付成本转化为增长与组织能力。', rhythm: [
      { role: 'hero-cover', tone: 'dark' }, { role: 'data-evidence', tone: 'light' }, { role: 'capability-matrix', tone: 'ink' }, { role: 'narrative-core-claim', tone: 'dark' },
    ] },
    pages: [
      page('hero-cover', '视觉基建决定品牌能否被快速理解与持续选择。', '一组克制的编辑式标题与原创抽象结构建立主张。', ['eyebrow', 'claim', 'proof', 'abstract visual'], 'two-line Chinese claim', 'airy'),
      page('data-evidence', '投资从一次性制作转向可复用的增长能力。', '大数字、清晰的四段因果链与解释性结论形成证据链，不把数据页做成仪表盘。', ['eyebrow', 'takeaway', 'metric', 'evidence chain', 'caption'], 'evidence chain', 'balanced'),
      page('capability-matrix', '三个横向能力与三个纵向系统共同形成护城河。', '真实三乘三能力矩阵取代重复卡片和项目符号。', ['eyebrow', 'takeaway', 'axes', 'matrix', 'legend'], '3 by 3 capability grid', 'balanced'),
      page('narrative-core-claim', '文本本身也可以是页面的主视觉：先让读者读懂，再让版式放大判断。', '用一条可编辑的核心判断、一个论据段落和三个支撑短句，展示提示词生成后的纯文字页面。', ['section label', 'core claim', 'supporting paragraph', 'three proof lines'], 'editable Chinese core claim', 'airy'),
    ],
  };
}

/** A deterministic, offline proof fixture; it is not attached to public API selection yet. */
export function createExecutiveEditorialProofSpec(): SlideSpec {
  const plan = createExecutiveEditorialPlan();
  return {
    title: '淘龙设计工作室｜视觉基建', language: 'zh-CN', scenario: 'pitch', templatePack: templatePackFor('pitch', 'zh-CN'),
    theme: { id: 'investor-dark', style: 'executive editorial', primaryColor: EXECUTIVE_EDITORIAL_TOKENS.palette.lime, accentColor: EXECUTIVE_EDITORIAL_TOKENS.palette.coral, backgroundColor: EXECUTIVE_EDITORIAL_TOKENS.palette.paper, textColor: EXECUTIVE_EDITORIAL_TOKENS.palette.ink, fontFamily: EXECUTIVE_EDITORIAL_TOKENS.typography.display },
    designCompiler: plan,
    slides: [
      { type: 'cover', title: '视觉基建，让品牌被快速理解', subtitle: '淘龙设计工作室｜策略与表达的统一系统', bullets: ['为增长团队建立可复用的视觉表达能力'], visualIntent: plan.pages[0]!.takeaway },
      { type: 'chart', title: '视觉投入正从成本项转向增长杠杆', subtitle: '示例数据：用于验证信息表达，不构成事实主张', metrics: [{ value: '3.2×', label: '可复用资产的交付效率', note: 'illustrative benchmark' }], chart: { title: '团队采用统一系统后的交付效率', labels: ['起点', '规范', '组件', '系统'], values: [32, 47, 68, 84] }, bullets: ['统一规则减少重复沟通，使设计产出成为可持续资产'], visualIntent: plan.pages[1]!.takeaway },
      { type: 'matrix', title: '能力矩阵：三横三纵构筑视觉护城河', subtitle: '横向能力 × 纵向系统', visualIntent: plan.pages[2]!.takeaway },
      { type: 'content', title: '先把判断说清楚，再让视觉放大它', subtitle: '纯文字叙事样板：所有内容均为原生可编辑文本', visualIntent: plan.pages[3]!.takeaway, editorialText: { body: '当内容先把立场、证据与取舍说清楚，版式就不必用图标或卡片替代思考。它只需要组织阅读的节奏，让关键信息在合适的位置被看见。', pullQuote: '“不是把文字塞进模板，而是让文字决定版式的重心。”', marginalia: '注：适用于观点、策略、复盘、倡议与结论页；正文可由后续提示词分析结果直接填充。' } },
    ],
  };
}

export function isExecutiveEditorial(spec: SlideSpec): boolean {
  const plan = spec.designCompiler;
  if (!plan || !Array.isArray(plan.pages) || plan.pages.length !== 4 || spec.slides.length !== 4) return false;
  const roles: DesignPageRole[] = ['hero-cover', 'data-evidence', 'capability-matrix', 'narrative-core-claim'];
  const maxTitle = spec.language === 'zh-CN' ? 22 : 48;
  return plan.pages.every((entry, index) => {
    const slide = spec.slides[index];
    return entry?.role === roles[index]
      && entry.artDirection?.styleId === 'executive-editorial'
      && entry.wireframe?.id === `executive-editorial/${roles[index]}/v1`
      && Array.isArray(entry.wireframe.nativeZones)
      && Array.isArray(entry.wireframe.svgZones)
      && (roles[index] === 'hero-cover'
        ? entry.wireframe.svgZones.length === 1 && entry.wireframe.svgZones[0] === 'original-editorial-hero-overlay'
        : entry.wireframe.svgZones.length === 0)
      && entry.assetRequest?.kind === (roles[index] === 'hero-cover' ? 'local-photo' : 'native-shape-geometry')
      && entry.assetRequest?.provenance === (roles[index] === 'hero-cover' ? 'local-licensed-photo' : 'local-original')
      && entry.assetRequest?.externalFetch === false
      && Array.isArray(entry.assetRequests)
      && (roles[index] === 'hero-cover'
        ? entry.assetRequests.length === 2
          && entry.assetRequests[0]?.kind === 'local-photo'
          && entry.assetRequests[0]?.provenance === 'local-licensed-photo'
          && entry.assetRequests[1]?.kind === 'local-svg'
          && entry.assetRequests[1]?.provenance === 'local-original'
        : entry.assetRequests.length === 1
          && entry.assetRequests[0]?.kind === 'native-shape-geometry'
          && entry.assetRequests[0]?.provenance === 'local-original')
      && (roles[index] !== 'hero-cover' || (
        entry.assetRequest.assetRef?.manifestPath === 'evals/ppt-agent/fixtures/v2-a/assets/ASSET-MANIFEST.json'
        && entry.assetRequest.assetRef.sha256 === 'c28625a7183724ed5320ab03d2cca7b6b6b72ce9cbb217fdf5963cddd5e83533'
        && entry.assetRequest.assetRef.sourcePage.startsWith('https://www.pexels.com/')
        && entry.assetRequest.assetRef.license === 'https://www.pexels.com/license/'
      ))
      && typeof slide?.title === 'string' && slide.title.trim().length > 0 && slide.title.trim().length <= maxTitle
      && (slide.subtitle == null || slide.subtitle.trim().length <= 42)
      && (roles[index] === 'narrative-core-claim'
        ? !slide.bullets?.length && Boolean(slide.editorialText?.body?.trim()) && Boolean(slide.editorialText?.pullQuote?.trim()) && Boolean(slide.editorialText?.marginalia?.trim())
        : (slide.bullets?.length ?? 0) <= 1);
  });
}
