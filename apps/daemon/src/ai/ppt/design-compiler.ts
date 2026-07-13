import { templatePackFor } from './catalog.js';
import type { ArtDirection, DesignCompilerPlan, DesignPageRole, PageIntent, SlideSpec } from './types.js';

/** Local placeholder only. Font licensing is intentionally not asserted here. */
export const EXECUTIVE_EDITORIAL_TOKENS = {
  id: 'executive-editorial-v1',
  palette: { ink: '102A28', paper: 'F4F0E8', moss: '245A4C', lime: 'B7E35A', coral: 'EA6A47', mist: 'DDE7DD', line: '9DB7AA' },
  typography: { display: 'Microsoft YaHei', body: 'Microsoft YaHei', fallback: 'Arial' },
  geometry: { width: 13.333, height: 7.5, rail: 0.62 },
} as const;

const ART: ArtDirection = {
  styleId: 'executive-editorial', styleVersion: 'v2-a', tokenSet: EXECUTIVE_EDITORIAL_TOKENS.id,
  motif: 'offset editorial blocks with a restrained lime signal', typeSystem: 'centralized local Chinese placeholder tokens',
};

function page(role: DesignPageRole, takeaway: string, visualStory: string, readingOrder: string[], focalPoint: string, density: 'airy' | 'balanced'): PageIntent {
  return {
    role, takeaway, visualStory, artDirection: ART,
    wireframe: { id: `executive-editorial/${role}/v1`, readingOrder, focalPoint, density, nativeZones: ['type', 'data', 'labels', 'original-shape-geometry'], svgZones: [] },
    assetRequest: { kind: 'native-shape-geometry', subject: `${role} original native-shape geometry`, provenance: 'local-original', externalFetch: false },
  };
}

export function createExecutiveEditorialPlan(): DesignCompilerPlan {
  return {
    brief: { version: 'v2', audience: '商业决策者', scenario: 'strategy benchmark', language: 'zh-CN', visualGoal: '可直接展示的 Executive Editorial 三页证明', contentPolicy: 'illustrative-benchmark' },
    narrative: { premise: '把视觉基建从交付成本转化为增长与组织能力。', rhythm: [
      { role: 'hero-cover', tone: 'dark' }, { role: 'data-evidence', tone: 'light' }, { role: 'capability-matrix', tone: 'ink' },
    ] },
    pages: [
      page('hero-cover', '视觉基建决定品牌能否被快速理解与持续选择。', '一组克制的编辑式标题与原创抽象结构建立主张。', ['eyebrow', 'claim', 'proof', 'abstract visual'], 'two-line Chinese claim', 'airy'),
      page('data-evidence', '投入从一次性制作转向可复用的增长能力。', '大数字、单一趋势图与解释性结论形成证据链。', ['eyebrow', 'takeaway', 'metric', 'chart', 'caption'], 'evidence chart', 'balanced'),
      page('capability-matrix', '三个横向能力与三个纵向系统共同形成护城河。', '真实三乘三能力矩阵取代重复卡片和项目符号。', ['eyebrow', 'takeaway', 'axes', 'matrix', 'legend'], '3 by 3 capability grid', 'balanced'),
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
    ],
  };
}

export function isExecutiveEditorial(spec: SlideSpec): boolean {
  const plan = spec.designCompiler;
  if (!plan || !Array.isArray(plan.pages) || plan.pages.length !== 3 || spec.slides.length !== 3) return false;
  const roles: DesignPageRole[] = ['hero-cover', 'data-evidence', 'capability-matrix'];
  const maxTitle = spec.language === 'zh-CN' ? 22 : 48;
  return plan.pages.every((entry, index) => {
    const slide = spec.slides[index];
    return entry?.role === roles[index]
      && entry.artDirection?.styleId === 'executive-editorial'
      && entry.wireframe?.id === `executive-editorial/${roles[index]}/v1`
      && Array.isArray(entry.wireframe.nativeZones)
      && Array.isArray(entry.wireframe.svgZones) && entry.wireframe.svgZones.length === 0
      && entry.assetRequest?.kind === 'native-shape-geometry'
      && entry.assetRequest?.provenance === 'local-original'
      && entry.assetRequest?.externalFetch === false
      && typeof slide?.title === 'string' && slide.title.trim().length > 0 && slide.title.trim().length <= maxTitle
      && (slide.subtitle == null || slide.subtitle.trim().length <= 42)
      && (slide.bullets?.length ?? 0) <= 1;
  });
}
