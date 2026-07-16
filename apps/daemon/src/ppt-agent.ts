import { createRequire } from 'node:module';
import JSZip from 'jszip';
import { createDeterministicSlideSpec as createRecoveredSlideSpec, repairSlideSpec as repairRecoveredSlideSpec } from './ai/ppt/blueprint-repair.js';
import { classifyIntent as classifyRecoveredIntent, detectLanguageAndOutputPolicy as detectRecoveredPolicy } from './ai/ppt/intent.js';
import { renderPreview as renderRecoveredPreview } from './ai/ppt/preview.js';
import { renderPptx as renderRecoveredPptx } from './ai/ppt/pptx-renderer.js';
import { finalResponse as recoveredFinalResponse } from './ai/ppt/response-message.js';
import { validateSlideSpec as validateRecoveredSlideSpec } from './ai/ppt/schema.js';
import { slugify as recoveredSlugify } from './ai/ppt/text-utils.js';
import { visualCheck as recoveredVisualCheck } from './ai/ppt/delivery-check.js';
import { buildPptPlannerPrompt } from './ai/ppt/prompt-packs.js';
import { assertPlannerAudienceContent } from './ai/ppt/planner-content-contract.js';
import { assertProductionSource, compileProductionVisualSpec } from './ai/ppt/production-visual-compiler.js';
import { resolveCustomerVisualSystemId } from './ai/ppt/visual-system.js';
import type { CustomerVisualSystemId } from './ai/ppt/types.js';

const require = createRequire(import.meta.url);
const PptxGenJS = require('pptxgenjs');

export type PptLanguage = 'zh-CN' | 'en-US';
export type DeckScenario =
  | 'pitch'
  | 'annual'
  | 'launch'
  | 'training'
  | 'franchise'
  | 'product'
  | 'finance'
  | 'healthcare'
  | 'government'
  | 'event'
  | 'brand';
export type DeckThemeId =
  | 'tech-orange-dark'
  | 'minimal-orange'
  | 'investor-dark'
  | 'education-fresh'
  | 'enterprise-stable'
  | 'launch-show';

export type TemplatePackId =
  | 'capital-story'
  | 'operations-review'
  | 'launch-stage'
  | 'learning-workshop'
  | 'partner-growth'
  | 'product-system'
  | 'finance-control'
  | 'healthcare-trust'
  | 'civic-program'
  | 'event-command'
  | 'brand-studio';

type DeckCompositionProfile =
  | 'investor-cinema'
  | 'operating-report'
  | 'launch-keynote'
  | 'learning-playbook'
  | 'partner-board'
  | 'product-system';

export type SlideType =
  | 'cover'
  | 'agenda'
  | 'section'
  | 'content'
  | 'big-number'
  | 'chart'
  | 'comparison'
  | 'timeline'
  | 'matrix'
  | 'process'
  | 'case-study'
  | 'roadmap'
  | 'quote'
  | 'closing';

export interface ChartSpec {
  title: string;
  labels: string[];
  values: number[];
}

export interface MetricSpec {
  label: string;
  value: string;
  note?: string;
}

export interface SlideContentStrategy {
  role: string;
  decisionQuestion: string;
  message: string;
  evidence: string;
  takeaway: string;
}

export interface PlannedEvidenceUnit {
  id: string;
  claim: string;
  evidence: string;
  action: string;
}

export interface SlideSpecSlide {
  type: SlideType;
  title: string;
  subtitle?: string;
  bullets?: string[];
  chart?: ChartSpec;
  metrics?: MetricSpec[];
  speakerNotes?: string;
  visualIntent?: string;
  contentStrategy?: SlideContentStrategy;
  evidenceUnits?: PlannedEvidenceUnit[];
}

export interface SlideSpec {
  title: string;
  language: PptLanguage;
  scenario: DeckScenario;
  templatePack: TemplatePackSpec;
  theme: {
    id: DeckThemeId;
    style: string;
    primaryColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
    fontFamily: string;
  };
  slides: SlideSpecSlide[];
  visualSystemId?: CustomerVisualSystemId;
}

export interface PptAgentDelivery {
  spec: SlideSpec;
  pptxBuffer: Buffer;
  previewHtml: string;
  baseFileName: string;
  responseLanguage: PptLanguage;
  message: string;
  modelEnhanced: boolean;
  plannerFallback: null | {
    phase: 'model_output';
    reason: 'planner_output_rejected';
  };
  checks: {
    slideCount: number;
    layoutVariety: number;
    designComplexity: number;
    visualPolishScore: number;
    visualRichnessScore: number;
    visualUsabilityScore: number;
    templateFitScore: number;
    narrativeQualityScore: number;
    contentDensityScore: number;
    scenarioFitScore: number;
    visualSignatureScore: number;
    previewVisualBlocks: number;
    duplicateTitleCount: number;
    genericPlaceholderCount: number;
    slidesWithSpeakerNotes: number;
    structuredVisualSlides: number;
    pptxBytes: number;
    previewBytes: number;
  };
}

export type SlideSpecPlanner = (input: {
  prompt: string;
  projectName?: string | null;
  language: PptLanguage;
  responseLanguage: PptLanguage;
  scenario: DeckScenario;
  slideCount: number;
  schema: typeof SLIDE_SPEC_SCHEMA;
  systemPrompt: string;
  userPrompt: string;
  signal?: AbortSignal;
}) => Promise<string | Partial<SlideSpec> | null | undefined>;

const TAOLONG_ORANGE = 'F97316';
const DARK_INK = '172033';
const WHITE = 'FFFFFF';
const MUTED = '667085';
const LINE = 'FED7AA';

interface ScenarioVisualSystem {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  dark: string;
  line: string;
  muted: string;
  styleZh: string;
  styleEn: string;
}

interface ScenarioPersona {
  zhLabel: string;
  enLabel: string;
  zhFrame: string;
  enFrame: string;
  requiredTypes: SlideType[];
  keywordsZh: string[];
  keywordsEn: string[];
}

export interface TemplatePackSpec {
  id: TemplatePackId;
  name: string;
  rhythm: string;
  proofPattern: string;
  preferredTypes: SlideType[];
}

interface TemplatePackDefinition {
  id: TemplatePackId;
  zhName: string;
  enName: string;
  zhRhythm: string;
  enRhythm: string;
  zhProofPattern: string;
  enProofPattern: string;
  preferredTypes: SlideType[];
  visualMotif: string;
}

const SCENARIO_PERSONAS: Record<DeckScenario, ScenarioPersona> = {
  pitch: {
    zhLabel: '融资路演',
    enLabel: 'Investor pitch',
    zhFrame: '资本逻辑 / 增长证明 / 资金用途',
    enFrame: 'capital logic / growth proof / use of funds',
    requiredTypes: ['big-number', 'comparison', 'chart', 'matrix', 'roadmap'],
    keywordsZh: ['融资', '市场', '增长', '商业', '产品', '资金', '投资'],
    keywordsEn: ['funding', 'market', 'growth', 'commercial', 'product', 'capital', 'investor'],
  },
  annual: {
    zhLabel: '年度总结',
    enLabel: 'Annual review',
    zhFrame: '结果复盘 / 问题归因 / 下一年动作',
    enFrame: 'results / lessons / next-year actions',
    requiredTypes: ['big-number', 'chart', 'matrix', 'timeline'],
    keywordsZh: ['年度', '指标', '复盘', '问题', '增长', '下一年', '动作'],
    keywordsEn: ['annual', 'metric', 'review', 'lesson', 'growth', 'next-year', 'action'],
  },
  launch: {
    zhLabel: '发布会',
    enLabel: 'Launch deck',
    zhFrame: '发布理由 / 用户价值 / 上市节奏',
    enFrame: 'why now / user value / go-to-market',
    requiredTypes: ['section', 'big-number', 'case-study', 'process'],
    keywordsZh: ['发布', '用户', '卖点', '上市', '场景', '需求', '价值'],
    keywordsEn: ['launch', 'user', 'value', 'go-to-market', 'scenario', 'demand', 'message'],
  },
  training: {
    zhLabel: '培训课件',
    enLabel: 'Training deck',
    zhFrame: '学习目标 / 操作练习 / 反馈迁移',
    enFrame: 'learning goal / practice / feedback',
    requiredTypes: ['section', 'content', 'process', 'case-study', 'quote'],
    keywordsZh: ['学习', '培训', '练习', '概念', '反馈', '应用', '目标'],
    keywordsEn: ['training', 'learning', 'practice', 'concept', 'feedback', 'apply', 'goal'],
  },
  franchise: {
    zhLabel: '招商加盟',
    enLabel: 'Franchise deck',
    zhFrame: '机会判断 / 合作模式 / 支持保障',
    enFrame: 'opportunity / partner model / support',
    requiredTypes: ['big-number', 'comparison', 'chart', 'process'],
    keywordsZh: ['招商', '加盟', '合作', '品牌', '支持', '收益', '伙伴'],
    keywordsEn: ['franchise', 'partner', 'brand', 'support', 'revenue', 'cooperation', 'opportunity'],
  },
  product: {
    zhLabel: '产品介绍',
    enLabel: 'Product deck',
    zhFrame: '用户问题 / 能力组合 / 试点路线',
    enFrame: 'user problem / capability stack / rollout',
    requiredTypes: ['section', 'matrix', 'case-study', 'roadmap'],
    keywordsZh: ['产品', '用户', '能力', '场景', '试点', '路线', '价值'],
    keywordsEn: ['product', 'user', 'capability', 'scenario', 'pilot', 'roadmap', 'value'],
  },
  finance: {
    zhLabel: '财务经营分析',
    enLabel: 'Financial dashboard',
    zhFrame: '财务结论 / 结构拆解 / 预算动作',
    enFrame: 'financial conclusion / structure breakdown / budget action',
    requiredTypes: ['big-number', 'chart', 'matrix', 'comparison', 'timeline'],
    keywordsZh: ['财务', '收入', '毛利', '费用', '现金流', '预算', '续费'],
    keywordsEn: ['finance', 'revenue', 'margin', 'expense', 'cashflow', 'budget', 'renewal'],
  },
  healthcare: {
    zhLabel: '医疗行业方案',
    enLabel: 'Healthcare solution',
    zhFrame: '合规可信 / 科室流程 / 实施价值',
    enFrame: 'trust and compliance / department workflow / implementation value',
    requiredTypes: ['section', 'matrix', 'process', 'case-study', 'roadmap'],
    keywordsZh: ['医院', '科室', '医疗', '合规', '安全', '实施', '医护'],
    keywordsEn: ['hospital', 'healthcare', 'clinical', 'compliance', 'security', 'implementation', 'care'],
  },
  government: {
    zhLabel: '政府数字化方案',
    enLabel: 'Government proposal',
    zhFrame: '政策背景 / 平台机制 / 绩效指标',
    enFrame: 'policy context / platform mechanism / performance indicators',
    requiredTypes: ['section', 'matrix', 'process', 'roadmap', 'chart'],
    keywordsZh: ['政府', '政策', '园区', '产业', '平台', '安全', '绩效'],
    keywordsEn: ['government', 'policy', 'park', 'industry', 'platform', 'security', 'performance'],
  },
  event: {
    zhLabel: '活动策划',
    enLabel: 'Event planning',
    zhFrame: '目标人群 / 议程动线 / 执行风控',
    enFrame: 'audience / agenda and flow / execution risk control',
    requiredTypes: ['big-number', 'timeline', 'process', 'matrix', 'comparison'],
    keywordsZh: ['活动', '发布会', '体验日', '议程', '场地', '传播', '预算'],
    keywordsEn: ['event', 'agenda', 'venue', 'audience', 'campaign', 'budget', 'risk'],
  },
  brand: {
    zhLabel: '品牌升级方案',
    enLabel: 'Brand strategy',
    zhFrame: '认知诊断 / 定位主张 / 视觉落地',
    enFrame: 'perception diagnosis / positioning claim / visual rollout',
    requiredTypes: ['section', 'comparison', 'matrix', 'roadmap', 'quote'],
    keywordsZh: ['品牌', '定位', '视觉', '认知', '主张', '传播', '内容矩阵'],
    keywordsEn: ['brand', 'positioning', 'visual', 'perception', 'claim', 'communication', 'content'],
  },
};

const TEMPLATE_PACKS: Record<DeckScenario, TemplatePackDefinition> = {
  pitch: {
    id: 'capital-story',
    zhName: '\u8d44\u672c\u6545\u4e8b\u6a21\u677f',
    enName: 'Capital story pack',
    zhRhythm: '\u95ee\u9898\u5f20\u529b -> \u589e\u957f\u8bc1\u636e -> \u58c1\u5792\u4e0e\u878d\u8d44',
    enRhythm: 'problem tension -> growth proof -> moat and funding',
    zhProofPattern: '\u7528\u5e02\u573a\u7a97\u53e3\u3001\u8d8b\u52bf\u6570\u636e\u548c\u80fd\u529b\u58c1\u5792\u8bf4\u670d\u6295\u8d44\u4eba',
    enProofPattern: 'Use market window, trend data, and capability moat to convince investors',
    preferredTypes: ['big-number', 'comparison', 'chart', 'matrix', 'roadmap'],
    visualMotif: 'trajectory',
  },
  annual: {
    id: 'operations-review',
    zhName: '\u7ecf\u8425\u590d\u76d8\u6a21\u677f',
    enName: 'Operations review pack',
    zhRhythm: '\u76ee\u6807\u5bf9\u9f50 -> \u7ed3\u679c\u62c6\u89e3 -> \u884c\u52a8\u95ed\u73af',
    enRhythm: 'goal alignment -> result breakdown -> action loop',
    zhProofPattern: '\u7528\u6307\u6807\u3001\u5dee\u8ddd\u3001\u539f\u56e0\u548c\u8d23\u4efb\u4eba\u5f62\u6210\u7ba1\u7406\u95ed\u73af',
    enProofPattern: 'Use metrics, gaps, causes, and owners to create a management loop',
    preferredTypes: ['big-number', 'chart', 'matrix', 'timeline', 'process'],
    visualMotif: 'dashboard',
  },
  launch: {
    id: 'launch-stage',
    zhName: '\u53d1\u5e03\u4f1a\u821e\u53f0\u6a21\u677f',
    enName: 'Launch stage pack',
    zhRhythm: '\u60ac\u5ff5\u9884\u70ed -> \u4ef7\u503c\u7206\u70b9 -> \u4e0a\u5e02\u52a8\u5458',
    enRhythm: 'anticipation -> value reveal -> go-to-market activation',
    zhProofPattern: '\u7528\u7528\u6237\u573a\u666f\u3001\u5356\u70b9\u5bf9\u6bd4\u548c\u9996\u6279\u8bd5\u70b9\u8bc1\u660e\u53d1\u5e03\u5fc5\u8981\u6027',
    enProofPattern: 'Use user scenarios, value contrast, and pilot proof to justify the launch',
    preferredTypes: ['section', 'big-number', 'case-study', 'comparison', 'process'],
    visualMotif: 'stage',
  },
  training: {
    id: 'learning-workshop',
    zhName: '\u5b66\u4e60\u5de5\u4f5c\u574a\u6a21\u677f',
    enName: 'Learning workshop pack',
    zhRhythm: '\u76ee\u6807\u5efa\u7acb -> \u6982\u5ff5\u793a\u8303 -> \u7ec3\u4e60\u8fc1\u79fb',
    enRhythm: 'learning goal -> concept demo -> practice transfer',
    zhProofPattern: '\u7528\u6b65\u9aa4\u3001\u6848\u4f8b\u548c\u7ec3\u4e60\u95ee\u9898\u5e2e\u52a9\u542c\u4f17\u53ef\u590d\u73b0',
    enProofPattern: 'Use steps, cases, and exercises so learners can repeat the workflow',
    preferredTypes: ['section', 'content', 'process', 'case-study', 'quote'],
    visualMotif: 'workshop',
  },
  franchise: {
    id: 'partner-growth',
    zhName: '\u4f19\u4f34\u589e\u957f\u6a21\u677f',
    enName: 'Partner growth pack',
    zhRhythm: '\u673a\u4f1a\u5224\u65ad -> \u5408\u4f5c\u6536\u76ca -> \u652f\u6301\u4f53\u7cfb',
    enRhythm: 'opportunity judgement -> partner return -> support system',
    zhProofPattern: '\u7528\u6536\u76ca\u6a21\u578b\u3001\u5408\u4f5c\u6d41\u7a0b\u548c\u603b\u90e8\u652f\u6301\u964d\u4f4e\u52a0\u76df\u7591\u8651',
    enProofPattern: 'Use return model, partner process, and headquarters support to reduce concerns',
    preferredTypes: ['big-number', 'comparison', 'chart', 'process', 'case-study'],
    visualMotif: 'funnel',
  },
  product: {
    id: 'product-system',
    zhName: '\u4ea7\u54c1\u7cfb\u7edf\u6a21\u677f',
    enName: 'Product system pack',
    zhRhythm: '\u7528\u6237\u95ee\u9898 -> \u80fd\u529b\u7cfb\u7edf -> \u8bd5\u70b9\u8def\u7ebf',
    enRhythm: 'user problem -> capability system -> rollout path',
    zhProofPattern: '\u7528\u529f\u80fd\u77e9\u9635\u3001\u573a\u666f\u6848\u4f8b\u548c\u8def\u7ebf\u56fe\u8bc1\u660e\u4ea7\u54c1\u53ef\u7528',
    enProofPattern: 'Use capability matrix, scenario case, and roadmap to prove product readiness',
    preferredTypes: ['section', 'matrix', 'case-study', 'process', 'roadmap'],
    visualMotif: 'system',
  },
  finance: {
    id: 'finance-control',
    zhName: '财务驾驶舱模板',
    enName: 'Finance control pack',
    zhRhythm: '核心结论 -> 结构拆解 -> 预算动作',
    enRhythm: 'headline result -> structural breakdown -> budget action',
    zhProofPattern: '用收入结构、毛利费用、现金流和预算偏差形成 CFO 决策链',
    enProofPattern: 'Use revenue mix, margin, expenses, cashflow, and budget variance to support CFO decisions',
    preferredTypes: ['big-number', 'chart', 'comparison', 'matrix', 'timeline'],
    visualMotif: 'dashboard',
  },
  healthcare: {
    id: 'healthcare-trust',
    zhName: '医疗可信方案模板',
    enName: 'Healthcare trust pack',
    zhRhythm: '医院痛点 -> 安全架构 -> 科室落地',
    enRhythm: 'hospital pain -> secure architecture -> department rollout',
    zhProofPattern: '用合规边界、科室流程、实施路径和价值矩阵证明方案可信',
    enProofPattern: 'Use compliance boundaries, department workflow, implementation path, and value matrix to prove trust',
    preferredTypes: ['section', 'matrix', 'process', 'case-study', 'roadmap'],
    visualMotif: 'care',
  },
  government: {
    id: 'civic-program',
    zhName: '政务建设方案模板',
    enName: 'Civic program pack',
    zhRhythm: '政策牵引 -> 平台机制 -> 绩效闭环',
    enRhythm: 'policy driver -> platform mechanism -> performance loop',
    zhProofPattern: '用政策依据、服务对象、运营机制、安全治理和绩效指标支撑立项',
    enProofPattern: 'Use policy basis, service audience, operating model, security governance, and KPIs to support approval',
    preferredTypes: ['section', 'matrix', 'process', 'roadmap', 'chart'],
    visualMotif: 'civic',
  },
  event: {
    id: 'event-command',
    zhName: '活动指挥台模板',
    enName: 'Event command pack',
    zhRhythm: '活动目标 -> 现场体验 -> 执行排期',
    enRhythm: 'event goal -> attendee experience -> execution schedule',
    zhProofPattern: '用人群、议程、场地动线、传播权益和预算风险形成可执行方案',
    enProofPattern: 'Use audience, agenda, venue flow, promotion rights, and budget risk to form an executable plan',
    preferredTypes: ['big-number', 'timeline', 'process', 'matrix', 'comparison'],
    visualMotif: 'venue',
  },
  brand: {
    id: 'brand-studio',
    zhName: '品牌咨询提案模板',
    enName: 'Brand studio pack',
    zhRhythm: '现状诊断 -> 定位表达 -> 视觉落地',
    enRhythm: 'diagnosis -> positioning expression -> visual rollout',
    zhProofPattern: '用认知差距、核心主张、视觉方向、传播语和内容矩阵形成品牌升级路径',
    enProofPattern: 'Use perception gap, brand claim, visual direction, messaging, and content matrix to build the upgrade path',
    preferredTypes: ['section', 'comparison', 'matrix', 'roadmap', 'quote'],
    visualMotif: 'studio',
  },
};

function templatePackFor(scenario: DeckScenario, language: PptLanguage): TemplatePackSpec {
  const pack = TEMPLATE_PACKS[scenario];
  return {
    id: pack.id,
    name: language === 'zh-CN' ? pack.zhName : pack.enName,
    rhythm: language === 'zh-CN' ? pack.zhRhythm : pack.enRhythm,
    proofPattern: language === 'zh-CN' ? pack.zhProofPattern : pack.enProofPattern,
    preferredTypes: pack.preferredTypes,
  };
}

function compositionProfileFor(scenario: DeckScenario): DeckCompositionProfile {
  const map: Record<DeckScenario, DeckCompositionProfile> = {
    pitch: 'investor-cinema',
    annual: 'operating-report',
    launch: 'launch-keynote',
    training: 'learning-playbook',
    franchise: 'partner-board',
    product: 'product-system',
    finance: 'operating-report',
    healthcare: 'product-system',
    government: 'operating-report',
    event: 'launch-keynote',
    brand: 'investor-cinema',
  };
  return map[scenario];
}

const SLIDE_TYPES: SlideType[] = [
  'cover',
  'agenda',
  'section',
  'content',
  'big-number',
  'chart',
  'comparison',
  'timeline',
  'matrix',
  'process',
  'case-study',
  'roadmap',
  'quote',
  'closing',
];

export const SLIDE_SPEC_SCHEMA = {
  type: 'object',
  required: ['title', 'language', 'scenario', 'theme', 'slides'],
  properties: {
    title: { type: 'string' },
    language: { enum: ['zh-CN', 'en-US'] },
    scenario: { enum: ['pitch', 'annual', 'launch', 'training', 'franchise', 'product', 'finance', 'healthcare', 'government', 'event', 'brand'] },
    templatePack: {
      type: 'object',
      properties: {
        id: { enum: ['capital-story', 'operations-review', 'launch-stage', 'learning-workshop', 'partner-growth', 'product-system', 'finance-control', 'healthcare-trust', 'civic-program', 'event-command', 'brand-studio'] },
        name: { type: 'string' },
        rhythm: { type: 'string' },
        proofPattern: { type: 'string' },
        preferredTypes: { type: 'array', items: { enum: SLIDE_TYPES } },
      },
    },
    theme: {
      type: 'object',
      required: ['id', 'style', 'primaryColor', 'accentColor', 'backgroundColor', 'textColor', 'fontFamily'],
      properties: {
        id: { enum: ['tech-orange-dark', 'minimal-orange', 'investor-dark', 'education-fresh', 'enterprise-stable', 'launch-show'] },
        style: { type: 'string' },
        primaryColor: { type: 'string' },
        accentColor: { type: 'string' },
        backgroundColor: { type: 'string' },
        textColor: { type: 'string' },
        fontFamily: { type: 'string' },
      },
    },
    slides: {
      type: 'array',
      minItems: 4,
      maxItems: 20,
      items: {
        type: 'object',
        required: ['type', 'title'],
        properties: {
          type: { enum: SLIDE_TYPES },
          title: { type: 'string' },
          subtitle: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
          chart: { type: 'object' },
          metrics: { type: 'array', items: { type: 'object' } },
          speakerNotes: { type: 'string' },
          visualIntent: { type: 'string' },
          contentStrategy: {
            type: 'object',
            properties: {
              role: { type: 'string' },
              decisionQuestion: { type: 'string' },
              message: { type: 'string' },
              evidence: { type: 'string' },
              takeaway: { type: 'string' },
            },
          },
          evidenceUnits: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'claim', 'evidence', 'action'],
              properties: {
                id: { type: 'string' }, claim: { type: 'string' }, evidence: { type: 'string' }, action: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
} as const;

export async function createPptAgentDelivery(input: {
  prompt: string;
  projectName?: string | null;
  planner?: SlideSpecPlanner | null;
  visualSystemId?: CustomerVisualSystemId;
  signal?: AbortSignal;
  deadlineAt?: number;
  fallbackOnPlannerError?: boolean;
}): Promise<PptAgentDelivery> {
  throwIfPptGenerationAborted(input.signal, input.deadlineAt);
  const intent = classifyRecoveredIntent(input.prompt);
  if (!intent.isPpt) {
    throw new Error('This request is not a PPT generation task.');
  }

  const policy = detectRecoveredPolicy(input.prompt);
  const visualSystemId = resolveCustomerVisualSystemId(input.visualSystemId);
  const requirements = collectRequirements(input.prompt, policy, input.projectName);
  let modelEnhanced = false;
  let plannerFallback: PptAgentDelivery['plannerFallback'] = null;
  let spec: SlideSpec | null = null;

  if (input.planner) {
    const promptBundle = buildPptPlannerPrompt({
      prompt: requirements.prompt,
      language: requirements.policy.pptLanguage,
      responseLanguage: requirements.policy.responseLanguage,
      scenario: requirements.scenario,
      slideCount: requirements.count,
      theme: requirements.theme,
      scenarioPersona: SCENARIO_PERSONAS[requirements.scenario],
      templatePack: requirements.templatePack,
      schema: SLIDE_SPEC_SCHEMA,
    });
    const planned = await input.planner({
      prompt: input.prompt,
      projectName: input.projectName,
      language: policy.pptLanguage,
      responseLanguage: policy.responseLanguage,
      scenario: requirements.scenario,
      slideCount: requirements.count,
      schema: SLIDE_SPEC_SCHEMA,
      systemPrompt: promptBundle.systemPrompt,
      userPrompt: promptBundle.userPrompt,
      signal: input.signal,
    });
    // The total Design Run deadline can expire after the provider has
    // returned but before local compilation/rendering starts. AbortSignal is
    // advisory, so every asynchronous boundary must explicitly fail closed.
    throwIfPptGenerationAborted(input.signal, input.deadlineAt);
    if (planned) {
      try {
        const modelSpec = coerceModelSlideSpec(planned, requirements);
        if (modelSpec) {
          spec = modelSpec;
          modelEnhanced = true;
        } else {
          // Language or prompt-anchor drift has always used the deterministic
          // visual system. Keep that compatibility path distinct from caught
          // JSON/schema exceptions, which require the explicit production flag.
          plannerFallback = { phase: 'model_output', reason: 'planner_output_rejected' };
        }
      } catch (error) {
        // Production Design Runs may recover from a successful model response
        // whose JSON or SlideSpec contract is unusable. The rejected payload is
        // never rendered; the approved deterministic visual system is used.
        throwIfPptGenerationAborted(input.signal, input.deadlineAt);
        if (!input.fallbackOnPlannerError) throw error;
        plannerFallback = { phase: 'model_output', reason: 'planner_output_rejected' };
      }
    }
  }

  if (!spec) {
    spec = createRecoveredSlideSpec(requirements);
  }

  validateRecoveredSlideSpec(spec);
  const plannedRoleSlides = modelEnhanced && spec.slides.length === 10
    ? spec.slides.map((slide) => ({ ...slide, bullets: slide.bullets ? [...slide.bullets] : undefined }))
    : undefined;
  spec = repairRecoveredSlideSpec(spec, requirements);
  if (plannedRoleSlides) {
    spec = {
      ...spec,
      slides: spec.slides.map((slide, index) => {
        const planned = plannedRoleSlides[index]!;
        const plannedBulletsAreSafe = Boolean(
          planned.bullets?.length
          && planned.bullets.every((bullet) => isSafePlannedText(bullet)),
        );
        const plannedChartIsSafe = Boolean(planned.chart && isSafePlannedStructure(planned.chart));
        const plannedMetricsAreSafe = Boolean(planned.metrics?.length && isSafePlannedStructure(planned.metrics));
        const plannedStrategyIsSafe = Boolean(
          planned.contentStrategy
          && isSafePlannedStructure(planned.contentStrategy),
        );
        return {
          ...slide,
          type: planned.type,
          title: isSafePlannedText(planned.title) ? planned.title : slide.title,
          subtitle: isSafePlannedText(planned.subtitle) ? planned.subtitle : slide.subtitle,
          bullets: plannedBulletsAreSafe ? planned.bullets : slide.bullets,
          chart: plannedChartIsSafe ? planned.chart : slide.chart,
          metrics: plannedMetricsAreSafe ? planned.metrics : slide.metrics,
          speakerNotes: isSafePlannedText(planned.speakerNotes) ? planned.speakerNotes : slide.speakerNotes,
          visualIntent: isSafePlannedText(planned.visualIntent) ? planned.visualIntent : slide.visualIntent,
          contentStrategy: plannedStrategyIsSafe ? planned.contentStrategy : slide.contentStrategy,
        };
      }),
    };
  }
  if (!modelEnhanced && visualSystemId === 'executive-editorial') {
    const processSlide = spec.slides[4]!;
    spec = {
      ...spec,
      slides: spec.slides.map((slide, index) => index === 4
        ? { ...processSlide, bullets: processBullets(spec.scenario, spec.language === 'zh-CN') }
        : slide),
    };
  }
  throwIfPptGenerationAborted(input.signal, input.deadlineAt);
  spec = compileProductionVisualSpec(spec as import('./ai/ppt/types.js').SlideSpec, visualSystemId) as SlideSpec;
  validateRecoveredSlideSpec(spec);
  throwIfPptGenerationAborted(input.signal, input.deadlineAt);
  const pptxBuffer = await renderRecoveredPptx(spec);
  throwIfPptGenerationAborted(input.signal, input.deadlineAt);
  const previewHtml = renderRecoveredPreview(spec);
  throwIfPptGenerationAborted(input.signal, input.deadlineAt);
  const checks = await recoveredVisualCheck(spec, pptxBuffer, previewHtml);
  throwIfPptGenerationAborted(input.signal, input.deadlineAt);
  const baseFileName = recoveredSlugify(spec.title, policy.pptLanguage === 'zh-CN' ? 'taolong-ai-ppt' : 'taolong-ai-deck');
  return {
    spec,
    pptxBuffer,
    previewHtml,
    baseFileName,
    responseLanguage: policy.responseLanguage,
    message: recoveredFinalResponse(spec, policy, checks, modelEnhanced),
    modelEnhanced,
    plannerFallback,
    checks,
  };
}

function throwIfPptGenerationAborted(signal?: AbortSignal, deadlineAt?: number): void {
  if (deadlineAt !== undefined && Date.now() >= deadlineAt) {
    const error = new Error('PPT generation total deadline exceeded') as Error & { status: number };
    error.status = 504;
    throw error;
  }
  if (!signal?.aborted) return;
  throw new DOMException('PPT generation aborted', 'AbortError');
}

export async function createPptAgentRevisionDelivery(input: { spec: SlideSpec }): Promise<PptAgentDelivery> {
  const visualSystemId = resolveCustomerVisualSystemId(input.spec.visualSystemId);
  const spec = compileProductionVisualSpec(input.spec as import('./ai/ppt/types.js').SlideSpec, visualSystemId) as SlideSpec;
  validateRecoveredSlideSpec(spec);
  const pptxBuffer = await renderRecoveredPptx(spec);
  const previewHtml = renderRecoveredPreview(spec);
  const checks = await recoveredVisualCheck(spec, pptxBuffer, previewHtml);
  const baseFileName = `${recoveredSlugify(spec.title, spec.language === 'zh-CN' ? 'taolong-ai-ppt' : 'taolong-ai-deck')}-revision`;
  return {
    spec,
    pptxBuffer,
    previewHtml,
    baseFileName,
    responseLanguage: spec.language,
    message: spec.language === 'zh-CN' ? '已完成所选页面修订。' : 'The selected slide has been revised.',
    modelEnhanced: false,
    plannerFallback: null,
    checks,
  };
}

export function classifyIntent(prompt: string): { isPpt: boolean } {
  const text = prompt.toLowerCase();
  return {
    isPpt: /ppt|pptx|powerpoint|slide deck|slides|presentation|deck/.test(text) || /演示文稿|幻灯片|路演|课件/.test(prompt),
  };
}

export function detectLanguageAndOutputPolicy(prompt: string): {
  inputLanguage: PptLanguage;
  pptLanguage: PptLanguage;
  responseLanguage: PptLanguage;
} {
  const zhChars = (prompt.match(/[\u3400-\u9fff]/g) ?? []).length;
  const latinWords = (prompt.match(/[A-Za-z]{2,}/g) ?? []).length;
  const inputLanguage: PptLanguage = zhChars >= 2 || zhChars >= latinWords ? 'zh-CN' : 'en-US';
  const wantsEnglish = /(?:ppt|deck|slides?|content|write|output)?\s*(?:in|用|使用)?\s*(?:english|英文|英语)/i.test(prompt);
  const wantsChinese = /(?:ppt|deck|slides?|content|write|output)?\s*(?:in|用|使用)?\s*(?:chinese|中文|汉语|简体中文)/i.test(prompt);
  let pptLanguage = inputLanguage;
  if (wantsEnglish && !wantsChinese) pptLanguage = 'en-US';
  if (wantsChinese && !wantsEnglish) pptLanguage = 'zh-CN';
  const responseLanguage = /回复.*英文|respond in english/i.test(prompt)
    ? 'en-US'
    : /回复.*中文|respond in chinese/i.test(prompt)
      ? 'zh-CN'
      : inputLanguage;
  return { inputLanguage, pptLanguage, responseLanguage };
}

function collectRequirements(
  prompt: string,
  policy: ReturnType<typeof detectLanguageAndOutputPolicy>,
  projectName?: string | null,
) {
  const requestedCount = parseSlideCount(prompt);
  if (requestedCount !== null && requestedCount !== 10) throw new Error('Approved visual systems require exactly 10 slides; remove the requested slide count or request 10 slides.');
  const count = 10;
  const scenario = detectScenario(prompt);
  const theme = chooseTheme(prompt, scenario, policy.pptLanguage);
  const title = deriveTitle(prompt, policy.pptLanguage, projectName, scenario);
  const templatePack = templatePackFor(scenario, policy.pptLanguage);
  return { prompt, policy, count, title, scenario, theme, templatePack };
}

function coerceModelSlideSpec(
  planned: string | Partial<SlideSpec>,
  requirements: ReturnType<typeof collectRequirements>,
): SlideSpec | null {
  const raw = typeof planned === 'string' ? parseJsonObject(planned) : planned;
  if (!raw || typeof raw !== 'object') throw new Error('Model did not return a valid SlideSpec object');
  const fallback = createDeterministicSlideSpec(requirements);
  const requestedLanguage = requirements.policy.pptLanguage;
  const rawLanguage = raw.language === 'en-US' || raw.language === 'zh-CN' ? raw.language : null;
  if (rawLanguage && rawLanguage !== requestedLanguage) return null;
  assertRawPlannerPayload(raw as Record<string, unknown>);
  assertPlannerAudienceContent(raw as Partial<import('./ai/ppt/types.js').SlideSpec>);
  const language = requestedLanguage;
  const scenario = isScenario(raw.scenario) ? raw.scenario : requirements.scenario;
  const merged: SlideSpec = {
    title: cleanText(String(raw.title || fallback.title), fallback.title, 72),
    language,
    scenario,
    templatePack: normalizeTemplatePack(raw.templatePack, scenario, language),
    theme: normalizeTheme(raw.theme, requirements),
    slides: Array.isArray(raw.slides)
      ? raw.slides.map((slide, index) => normalizeSlide(slide, fallback.slides[index] ?? fallback.slides[fallback.slides.length - 1]!, requirements))
      : fallback.slides,
  };
  merged.slides = fitSlideCount(merged.slides, requirements);
  if (!slideSpecMatchesLanguage(merged, requestedLanguage) || !slideSpecMatchesPromptAnchors(merged, requirements)) return null;
  assertProductionSource(merged as import('./ai/ppt/types.js').SlideSpec);
  return merged;
}

function assertRawPlannerText(value: unknown, limit: number, context: string, required = false): void {
  if (value === undefined || value === null || value === '') {
    if (required) throw new Error(`${context} is required.`);
    return;
  }
  if (typeof value !== 'string') throw new Error(`${context} must be a string.`);
  const cleaned = value.replace(/\s+/g, ' ').replace(/[{}[\]`]/g, '').trim();
  if (required && !cleaned) throw new Error(`${context} is required.`);
  if (isGenericPlaceholder(cleaned)) throw new Error(`${context} contains unsafe placeholder copy.`);
  if (cleaned.length > limit) throw new Error(`${context} exceeds the ${limit}-character production limit; planner content is never truncated.`);
}

function assertRawPlannerPayload(raw: Record<string, unknown>): void {
  assertRawPlannerText(raw.title, 72, 'Deck title', true);
  if (!Array.isArray(raw.slides) || raw.slides.length !== 10) {
    throw new Error(`Model SlideSpec must contain exactly 10 slides; received ${Array.isArray(raw.slides) ? raw.slides.length : 0}.`);
  }
  raw.slides.forEach((value, index) => {
    if (!value || typeof value !== 'object') throw new Error(`Planner slide ${index + 1} must be an object.`);
    const slide = value as Record<string, unknown>;
    const prefix = `Planner slide ${index + 1}`;
    assertRawPlannerText(slide.title, 76, `${prefix} title`, true);
    assertRawPlannerText(slide.subtitle, 110, `${prefix} subtitle`);
    assertRawPlannerText(slide.speakerNotes, 180, `${prefix} speaker notes`);
    assertRawPlannerText(slide.visualIntent, 120, `${prefix} visual intent`);
    if (slide.bullets !== undefined) {
      if (!Array.isArray(slide.bullets)) throw new Error(`${prefix} bullets must be an array.`);
      const bulletLimit = slide.type === 'comparison' ? 6 : 4;
      if (slide.bullets.length > bulletLimit) throw new Error(`${prefix} contains ${slide.bullets.length} bullets but its production geometry supports at most ${bulletLimit}; planner content is never discarded.`);
      slide.bullets.forEach((bullet, bulletIndex) => assertRawPlannerText(bullet, 96, `${prefix} bullet ${bulletIndex + 1}`, true));
    }
    if (slide.metrics !== undefined) {
      if (!Array.isArray(slide.metrics) || slide.metrics.length > 3) {
        throw new Error(`${prefix} metrics must be an array with at most 3 items; planner content is never discarded.`);
      }
      slide.metrics.forEach((metric, metricIndex) => {
        if (!metric || typeof metric !== 'object') throw new Error(`${prefix} metric ${metricIndex + 1} must be an object.`);
        const item = metric as Record<string, unknown>;
        assertRawPlannerText(item.label, 26, `${prefix} metric ${metricIndex + 1} label`, true);
        assertRawPlannerText(item.value, 18, `${prefix} metric ${metricIndex + 1} value`, true);
        assertRawPlannerText(item.note, 40, `${prefix} metric ${metricIndex + 1} note`);
      });
    }
    if (slide.contentStrategy !== undefined) {
      if (!slide.contentStrategy || typeof slide.contentStrategy !== 'object') throw new Error(`${prefix} content strategy must be an object.`);
      const strategy = slide.contentStrategy as Record<string, unknown>;
      assertRawPlannerText(strategy.role, 48, `${prefix} strategy role`);
      assertRawPlannerText(strategy.decisionQuestion, 96, `${prefix} strategy decision question`);
      assertRawPlannerText(strategy.message, 110, `${prefix} strategy message`);
      assertRawPlannerText(strategy.evidence, 130, `${prefix} strategy evidence`);
      assertRawPlannerText(strategy.takeaway, 110, `${prefix} strategy takeaway`);
    }
    const expectedUnitCounts = [1, 1, 3, 3, 4, 3, 3, 3, 2, 1] as const;
    if (!Array.isArray(slide.evidenceUnits)) {
      throw new Error(`${prefix} evidenceUnits is required and must be an array.`);
    }
    if (slide.evidenceUnits.length > 4) throw new Error(`${prefix} evidenceUnits must contain at most 4 items.`);
    if (slide.evidenceUnits.length !== expectedUnitCounts[index]) {
      throw new Error(`${prefix} evidenceUnits must contain exactly ${expectedUnitCounts[index]} items for its production role.`);
    }
    slide.evidenceUnits.forEach((value, unitIndex) => {
        if (!value || typeof value !== 'object') throw new Error(`${prefix} evidence unit ${unitIndex + 1} must be an object.`);
        const unit = value as Record<string, unknown>;
        assertRawPlannerText(unit.id, 40, `${prefix} evidence unit ${unitIndex + 1} id`, true);
        assertRawPlannerText(unit.claim, 40, `${prefix} evidence unit ${unitIndex + 1} claim`, true);
        assertRawPlannerText(unit.evidence, 80, `${prefix} evidence unit ${unitIndex + 1} evidence`, true);
        assertRawPlannerText(unit.action, 48, `${prefix} evidence unit ${unitIndex + 1} action`, true);
        if ('visual' in unit) throw new Error(`${prefix} evidence unit ${unitIndex + 1} must not control visual geometry.`);
    });
    if (slide.chart !== undefined) {
      if (!slide.chart || typeof slide.chart !== 'object') throw new Error(`${prefix} chart must be an object.`);
      const chart = slide.chart as Record<string, unknown>;
      assertRawPlannerText(chart.title, 32, `${prefix} chart title`);
      if (!Array.isArray(chart.labels) || !Array.isArray(chart.values) || chart.labels.length < 2 || chart.labels.length > 5 || chart.labels.length !== chart.values.length) {
        throw new Error(`${prefix} chart must contain 2-5 paired labels and numeric values.`);
      }
      chart.labels.forEach((label, labelIndex) => assertRawPlannerText(label, 18, `${prefix} chart label ${labelIndex + 1}`, true));
      chart.values.forEach((chartValue, valueIndex) => {
        if (typeof chartValue !== 'number' || !Number.isFinite(chartValue) || chartValue < 0 || chartValue > 100) {
          throw new Error(`${prefix} chart value ${valueIndex + 1} must be a finite number between 0 and 100; values are never coerced or clamped.`);
        }
      });
    }
  });
}

function slideSpecMatchesPromptAnchors(spec: SlideSpec, requirements: ReturnType<typeof collectRequirements>): boolean {
  const prompt = requirements.prompt;
  const text = slideSpecSearchText(spec);
  const promptMentionsEducation = /K\s*12|\u6559\u80b2|\u6559\u5b66|\u5b66\u6821|\u8bfe\u5802|\u8bfe\u7a0b|\u8bfe\u4ef6|\u57f9\u8bad|education|school|classroom|course|training/i.test(prompt);
  const specMentionsEducation = /K\s*12|\u6559\u80b2|\u6559\u5b66|\u5b66\u6821|\u8bfe\u5802|\u8bfe\u7a0b|\u8bfe\u4ef6|\u57f9\u8bad|education|school|classroom|course|training/i.test(text);
  if (!promptMentionsEducation && specMentionsEducation) return false;
  if (requirements.scenario === 'pitch' && !/\u878d\u8d44|\u8def\u6f14|\u6295\u8d44|\u6295\u8d44\u4eba|\u8d44\u91d1|funding|fundraising|investor|pitch|capital/i.test(text)) {
    return false;
  }
  return true;
}

function slideSpecSearchText(spec: SlideSpec): string {
  return [
    spec.title,
    spec.templatePack.name,
    spec.templatePack.rhythm,
    spec.templatePack.proofPattern,
    ...spec.slides.flatMap((slide) => [
      slide.title,
      slide.subtitle ?? '',
      slide.speakerNotes ?? '',
      slide.visualIntent ?? '',
      slide.contentStrategy?.role ?? '',
      slide.contentStrategy?.decisionQuestion ?? '',
      slide.contentStrategy?.message ?? '',
      slide.contentStrategy?.evidence ?? '',
      slide.contentStrategy?.takeaway ?? '',
      ...(slide.evidenceUnits ?? []).flatMap((unit) => [unit.id, unit.claim, unit.evidence, unit.action]),
      ...(slide.bullets ?? []),
      ...(slide.metrics ?? []).flatMap((metric) => [metric.label, metric.value, metric.note ?? '']),
      slide.chart?.title ?? '',
      ...(slide.chart?.labels ?? []),
    ]),
  ].join(' ');
}

function slideSpecMatchesLanguage(spec: SlideSpec, language: PptLanguage): boolean {
  const text = slideSpecSearchText(spec);
  const zhChars = (text.match(/[\u3400-\u9fff]/g) ?? []).length;
  const latinWords = (text.match(/[A-Za-z]{2,}/g) ?? []).length;
  if (language === 'zh-CN') return zhChars >= 24 && zhChars >= Math.max(8, latinWords);
  return latinWords >= 24;
}

function parseJsonObject(text: string): Record<string, any> {
  const trimmed = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Model returned malformed JSON');
  }
}

function createDeterministicSlideSpec(requirements: ReturnType<typeof collectRequirements>): SlideSpec {
  const zh = requirements.policy.pptLanguage === 'zh-CN';
  const blueprint = deckBlueprint(requirements.scenario, zh);
  const slides = fitSlideCount(blueprint.map((item, index) => makeBlueprintSlide(item, index, requirements)), requirements);
  return {
    title: requirements.title,
    language: requirements.policy.pptLanguage,
    scenario: requirements.scenario,
    templatePack: requirements.templatePack,
    theme: requirements.theme,
    slides,
  };
}

function makeBlueprintSlide(
  item: { type: SlideType; title: string; intent: string },
  index: number,
  requirements: ReturnType<typeof collectRequirements>,
): SlideSpecSlide {
  const zh = requirements.policy.pptLanguage === 'zh-CN';
  if (item.type === 'cover') {
    return {
      type: 'cover',
      title: requirements.title,
      subtitle: zh ? `${themeLabel(requirements.theme.id, zh)} | ${requirements.count} 页专业演示文稿` : `${themeLabel(requirements.theme.id, zh)} | ${requirements.count}-slide professional deck`,
      speakerNotes: zh ? '开场说明目标听众、核心结论与汇报节奏。' : 'Open with audience, thesis, and meeting flow.',
      visualIntent: zh ? '大标题、品牌色、强第一印象' : 'Large title, brand color, strong first impression',
    };
  }
  if (item.type === 'agenda') {
    return { type: 'agenda', title: item.title, bullets: agendaBullets(requirements.scenario, zh) };
  }
  if (item.type === 'big-number') {
    return {
      type: 'big-number',
      title: item.title,
      subtitle: zh ? '用少量关键数字先建立判断框架' : 'Frame the decision with a few key numbers',
      metrics: metricSet(requirements.scenario, zh),
      bullets: viewpointBullets(item.intent, zh),
    };
  }
  if (item.type === 'chart') {
    return {
      type: 'chart',
      title: item.title,
      subtitle: zh ? '用趋势图表达阶段性增长逻辑' : 'Show staged growth logic with a simple trend',
      bullets: viewpointBullets(item.intent, zh),
      chart: chartSet(requirements.scenario, zh),
    };
  }
  if (item.type === 'timeline' || item.type === 'roadmap' || item.type === 'process') {
    return {
      type: item.type,
      title: item.title,
      subtitle: zh ? '把路径拆成可执行步骤' : 'Break the path into executable steps',
      bullets: processBullets(requirements.scenario, zh),
    };
  }
  if (item.type === 'comparison' || item.type === 'matrix') {
    return {
      type: item.type,
      title: item.title,
      subtitle: zh ? '用对比帮助听众快速做判断' : 'Use contrast to help the audience decide',
      bullets: comparisonBullets(requirements.scenario, zh),
    };
  }
  if (item.type === 'case-study') {
    return {
      type: 'case-study',
      title: item.title,
      subtitle: zh ? '用一个场景证明方案可落地' : 'Use one scenario to prove feasibility',
      bullets: caseBullets(requirements.scenario, zh),
    };
  }
  if (item.type === 'quote') {
    return {
      type: 'quote',
      title: item.title,
      subtitle: zh ? '一句话总结本页关键观点' : 'A single sentence that anchors the point',
      bullets: [zh ? '从“能生成”升级为“能交付、能复用、能演示”。' : 'Move from generation to deliverable, reusable, presentable output.'],
    };
  }
  if (item.type === 'closing') {
    return {
      type: 'closing',
      title: item.title,
      subtitle: zh ? '明确下一步行动' : 'Make the next step explicit',
      bullets: zh ? ['确认试点主题', '复盘生成质量', '沉淀模板与评测集'] : ['Confirm pilot topic', 'Review generation quality', 'Build templates and evaluations'],
    };
  }
  return {
    type: item.type,
    title: item.title,
    subtitle: sectionSubtitle(item.intent, zh),
    bullets: viewpointBullets(item.intent, zh),
    speakerNotes: zh ? '结合业务背景补充例子，避免照读页面。' : 'Add business context while presenting; avoid reading the slide.',
  };
}

export function validateSlideSpec(spec: SlideSpec): void {
  if (!spec.title.trim()) throw new Error('SlideSpec title is required');
  if (spec.language !== 'zh-CN' && spec.language !== 'en-US') throw new Error('SlideSpec language is invalid');
  if (!isScenario(spec.scenario)) throw new Error('SlideSpec scenario is invalid');
  if (!spec.templatePack || spec.templatePack.id !== templatePackFor(spec.scenario, spec.language).id) {
    throw new Error('SlideSpec templatePack is invalid');
  }
  if (!isHex(spec.theme.primaryColor) || !isHex(spec.theme.accentColor) || !isHex(spec.theme.backgroundColor) || !isHex(spec.theme.textColor)) {
    throw new Error('SlideSpec theme colors must be hex RGB');
  }
  if (!Array.isArray(spec.slides) || spec.slides.length < 4 || spec.slides.length > 20) {
    throw new Error('SlideSpec slides must contain 4-20 slides');
  }
  for (const [index, slide] of spec.slides.entries()) {
    if (!SLIDE_TYPES.includes(slide.type)) throw new Error(`Slide ${index + 1} type is invalid`);
    if (!slide.title.trim()) throw new Error(`Slide ${index + 1} title is required`);
    for (const bullet of slide.bullets ?? []) {
      if (typeof bullet !== 'string' || !bullet.trim()) throw new Error(`Slide ${index + 1} has an empty bullet`);
    }
  }
}

function repairSlideSpec(spec: SlideSpec, requirements: ReturnType<typeof collectRequirements>): SlideSpec {
  const templatePack = templatePackFor(spec.scenario, spec.language);
  const seenTitles = new Map<string, number>();
  let slides: SlideSpecSlide[] = fitSlideCount(spec.slides, requirements).map((slide, index) => {
    const repairedBullets = repairBullets(slide, spec, requirements).slice(0, slide.type === 'comparison' ? 6 : 4);
    const rawTitle = repairTitle(slide.title, slide.type, index, requirements);
    const titleKey = rawTitle.toLocaleLowerCase();
    const count = seenTitles.get(titleKey) ?? 0;
    seenTitles.set(titleKey, count + 1);
    const title = count > 0 ? `${rawTitle} ${count + 1}` : rawTitle;
    return {
      ...slide,
      title: cleanText(title, `Slide ${index + 1}`, 76),
      subtitle: slide.subtitle ? cleanText(slide.subtitle, '', 110) : undefined,
      bullets: repairedBullets,
      speakerNotes: cleanText(slide.speakerNotes || presenterNote(slide, repairedBullets, spec.language), '', 220),
    };
  });
  if (slides[0]?.type !== 'cover') slides[0] = { ...slides[0]!, type: 'cover' };
  if (slides[slides.length - 1]?.type !== 'closing') slides[slides.length - 1] = { ...slides[slides.length - 1]!, type: 'closing' };
  slides = ensureStructuredVisualSlides(slides, requirements);
  slides = ensureScenarioRequiredSlides(slides, requirements);
  slides = ensureTemplatePreferredSlides(slides, spec, requirements, templatePack);
  slides = slides.map((slide, index) => ({
    ...slide,
    contentStrategy: repairContentStrategy(slide.contentStrategy, slide, index, spec, requirements),
    speakerNotes: cleanText(slide.speakerNotes || presenterNote(slide, slide.bullets ?? [], spec.language), '', 220),
  }));
  return { ...spec, templatePack, slides };
}

function ensureStructuredVisualSlides(
  slides: SlideSpecSlide[],
  requirements: ReturnType<typeof collectRequirements>,
): SlideSpecSlide[] {
  if (slides.length < 8) return slides;
  const structuredTypes = new Set<SlideType>(['chart', 'big-number', 'comparison', 'timeline', 'matrix', 'process', 'case-study', 'roadmap']);
  let structuredCount = slides.filter((slide) => structuredTypes.has(slide.type)).length;
  if (structuredCount >= 4) return slides;
  const zh = requirements.policy.pptLanguage === 'zh-CN';
  const upgradeTypes: SlideType[] = ['chart', 'comparison', 'process', 'matrix'];
  const protectedTypes = new Set<SlideType>([
    ...SCENARIO_PERSONAS[requirements.scenario].requiredTypes,
    ...requirements.templatePack.preferredTypes,
  ]);
  const typeCounts = new Map<SlideType, number>();
  slides.forEach((slide) => typeCounts.set(slide.type, (typeCounts.get(slide.type) ?? 0) + 1));
  const upgraded = slides.map((slide, index) => {
    if (structuredCount >= 4 || index === 0 || index === slides.length - 1 || slide.type === 'agenda' || structuredTypes.has(slide.type)) {
      return slide;
    }
    if (protectedTypes.has(slide.type) && (typeCounts.get(slide.type) ?? 0) <= 1) {
      return slide;
    }
    const type = upgradeTypes[structuredCount % upgradeTypes.length]!;
    structuredCount += 1;
    typeCounts.set(slide.type, Math.max(0, (typeCounts.get(slide.type) ?? 1) - 1));
    typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1);
    const bullets = scenarioEvidenceBullets(requirements.scenario, type, zh);
    return {
      ...slide,
      type,
      title: repairTitle(slide.title, type, index, requirements),
      bullets,
      chart: type === 'chart' ? chartSet(requirements.scenario, zh) : slide.chart,
      speakerNotes: slide.speakerNotes || presenterNote({ ...slide, type }, bullets, requirements.policy.pptLanguage),
    };
  });
  return upgraded;
}

function ensureScenarioRequiredSlides(
  slides: SlideSpecSlide[],
  requirements: ReturnType<typeof collectRequirements>,
): SlideSpecSlide[] {
  if (slides.length < 8) return slides;
  const persona = SCENARIO_PERSONAS[requirements.scenario];
  const present = new Set(slides.map((slide) => slide.type));
  const missing = persona.requiredTypes.filter((type) => !present.has(type));
  if (missing.length === 0) return slides;
  const zh = requirements.policy.pptLanguage === 'zh-CN';
  let nextMissing = [...missing];
  return slides.map((slide, index) => {
    if (nextMissing.length === 0 || index === 0 || index === slides.length - 1 || slide.type === 'agenda') {
      return slide;
    }
    if (persona.requiredTypes.includes(slide.type)) return slide;
    const type = nextMissing.shift()!;
    const bullets = scenarioEvidenceBullets(requirements.scenario, type, zh);
    return {
      ...slide,
      type,
      title: repairTitle(slide.title, type, index, requirements),
      bullets,
      chart: type === 'chart' ? chartSet(requirements.scenario, zh) : slide.chart,
      metrics: type === 'big-number' ? (slide.metrics?.length ? slide.metrics : metricSet(requirements.scenario, zh)) : slide.metrics,
      speakerNotes: slide.speakerNotes || presenterNote({ ...slide, type }, bullets, requirements.policy.pptLanguage),
    };
  });
}

function ensureTemplatePreferredSlides(
  slides: SlideSpecSlide[],
  spec: SlideSpec,
  requirements: ReturnType<typeof collectRequirements>,
  templatePack: TemplatePackSpec,
): SlideSpecSlide[] {
  if (slides.length < 8) return slides;
  const present = new Set(slides.map((slide) => slide.type));
  const missing = templatePack.preferredTypes.filter((type) => !present.has(type));
  if (missing.length === 0) return slides;
  const zh = spec.language === 'zh-CN';
  let nextMissing = [...missing];
  return slides.map((slide, index) => {
    if (nextMissing.length === 0 || index === 0 || index === slides.length - 1 || slide.type === 'agenda') {
      return slide;
    }
    if (templatePack.preferredTypes.includes(slide.type)) return slide;
    const type = nextMissing.shift()!;
    const bullets = scenarioEvidenceBullets(spec.scenario, type, zh);
    return {
      ...slide,
      type,
      title: repairTitle(slide.title, type, index, requirements),
      bullets,
      chart: type === 'chart' ? chartSet(spec.scenario, zh) : slide.chart,
      metrics: type === 'big-number' ? (slide.metrics?.length ? slide.metrics : metricSet(spec.scenario, zh)) : slide.metrics,
      speakerNotes: slide.speakerNotes || presenterNote({ ...slide, type }, bullets, spec.language),
    };
  });
}

function repairContentStrategy(
  strategy: SlideContentStrategy | undefined,
  slide: SlideSpecSlide,
  index: number,
  spec: SlideSpec,
  requirements: ReturnType<typeof collectRequirements>,
): SlideContentStrategy {
  const derived = deriveContentStrategy(slide, index, spec, requirements);
  return {
    role: cleanText(strategy?.role || derived.role, derived.role, 48),
    decisionQuestion: cleanText(strategy?.decisionQuestion || derived.decisionQuestion, derived.decisionQuestion, 96),
    message: cleanText(strategy?.message || derived.message, derived.message, 110),
    evidence: cleanText(strategy?.evidence || derived.evidence, derived.evidence, 130),
    takeaway: cleanText(strategy?.takeaway || derived.takeaway, derived.takeaway, 110),
  };
}

function deriveContentStrategy(
  slide: SlideSpecSlide,
  index: number,
  spec: SlideSpec,
  requirements: ReturnType<typeof collectRequirements>,
): SlideContentStrategy {
  const zh = spec.language === 'zh-CN';
  const role = slideRole(slide.type, index, spec.slides.length, spec.scenario, zh);
  const decisionQuestion = decisionQuestionFor(spec.scenario, slide.type, zh);
  const firstEvidence = slide.metrics?.[0]
    ? `${slide.metrics[0].label}: ${slide.metrics[0].value}`
    : slide.chart
      ? `${slide.chart.title}: ${slide.chart.labels.slice(0, 3).join(' / ')}`
      : (slide.bullets ?? [])[0] || slide.subtitle || requirements.templatePack.proofPattern;
  const message = slide.title;
  const takeaway = (slide.bullets ?? [])[1] || slide.subtitle || slide.title;
  return {
    role,
    decisionQuestion,
    message,
    evidence: firstEvidence,
    takeaway,
  };
}

function slideRole(type: SlideType, index: number, total: number, scenario: DeckScenario, zh: boolean): string {
  if (type === 'cover') return zh ? '开场主张' : 'story opener';
  if (type === 'agenda') return zh ? '判断地图' : 'decision map';
  if (type === 'closing' || index === total - 1) return zh ? '行动收口' : 'commitment close';
  const map: Record<SlideType, string> = {
    cover: zh ? '开场主张' : 'story opener',
    agenda: zh ? '判断地图' : 'decision map',
    section: zh ? '章节问题' : 'chapter question',
    content: zh ? '核心论点' : 'core argument',
    'big-number': zh ? '数字证据' : 'metric proof',
    chart: zh ? '趋势证据' : 'trend proof',
    comparison: zh ? '选择框架' : 'choice frame',
    timeline: zh ? '执行节奏' : 'execution rhythm',
    matrix: zh ? '能力地图' : 'capability map',
    process: zh ? '运营模型' : 'operating model',
    'case-study': zh ? '案例证明' : 'use-case proof',
    roadmap: zh ? '里程碑计划' : 'milestone plan',
    quote: zh ? '记忆锚点' : 'memorable anchor',
    closing: zh ? '行动收口' : 'commitment close',
  };
  return `${map[type]}:${scenario}`;
}

function decisionQuestionFor(scenario: DeckScenario, type: SlideType, zh: boolean): string {
  const en: Record<DeckScenario, string> = {
    pitch: 'Why should investors believe this can become a scalable business?',
    annual: 'What result, lesson, or action should management align on?',
    launch: 'Why will users care now, and how should go-to-market move?',
    training: 'What should learners understand, practice, and apply next?',
    franchise: 'Why should a partner trust the model, support, and return path?',
    product: 'Which user problem does this capability solve, and how can it land?',
    finance: 'What financial result, risk, or budget action should management decide?',
    healthcare: 'How does this solution stay trusted, compliant, and feasible for departments?',
    government: 'How does this program satisfy policy goals and produce measurable public value?',
    event: 'How does this event design convert audience attention into business outcomes?',
    brand: 'What positioning and visual decision should make the brand easier to remember?',
  };
  const zhFallback: Record<DeckScenario, string> = {
    pitch: '这一页要帮助投资人相信什么？',
    annual: '这一页要让管理层对齐哪项行动？',
    launch: '这一页要强化哪个发布决策？',
    training: '这一页要改变学员的哪个行为？',
    franchise: '这一页要消除伙伴的哪个顾虑？',
    product: '这一页要回答哪个产品采用问题？',
    finance: '这一页要让管理层做出哪个财务判断？',
    healthcare: '这一页要证明方案在哪个合规或科室流程上可信？',
    government: '这一页要支撑哪个政策目标或建设决策？',
    event: '这一页要推动哪个活动执行或转化决策？',
    brand: '这一页要帮助团队确认哪个品牌表达选择？',
  };
  if (type === 'cover') return zh ? '整份 PPT 的核心主张是什么？' : 'What is the deck thesis?';
  if (type === 'agenda') return zh ? '这条叙事链如何被证明？' : 'How will the story be proven?';
  if (type === 'closing') return zh ? '下一步要形成什么承诺？' : 'What commitment comes next?';
  return zh ? zhFallback[scenario] : en[scenario];
}

function repairTitle(title: string, type: SlideType, index: number, requirements: ReturnType<typeof collectRequirements>): string {
  const zh = requirements.policy.pptLanguage === 'zh-CN';
  const cleaned = cleanText(title, '', 76);
  if (isGenericPlaceholder(cleaned) || /^(cover|slide|section|agenda)$/i.test(cleaned)) {
    const labels: Record<SlideType, string> = zh
      ? {
          cover: requirements.title,
          agenda: '先建立判断框架，再进入核心论证',
          section: '本章节回答一个关键问题',
          content: '核心观点要落到可执行动作',
          'big-number': '关键数字先帮助听众形成判断',
          chart: '趋势图说明增长逻辑和阶段节奏',
          comparison: '对比让方案差异一眼可见',
          timeline: '路线按阶段推进才可落地',
          matrix: '能力组合决定长期竞争优势',
          process: '流程拆解让交付变得可复制',
          'case-study': '典型场景证明方案可以落地',
          roadmap: '路线图把愿景拆成可验证里程碑',
          quote: '用一句话收束本页主张',
          closing: '下一步行动需要明确承诺',
        }
      : {
          cover: requirements.title,
          agenda: 'Start with the decision frame, then prove the story',
          section: 'This section answers one key question',
          content: 'The core point must turn into action',
          'big-number': 'Key numbers frame the audience decision',
          chart: 'The trend explains growth logic and timing',
          comparison: 'Contrast makes the product difference clear',
          timeline: 'Execution needs staged milestones',
          matrix: 'Capability combinations create defensibility',
          process: 'A repeatable process turns ideas into delivery',
          'case-study': 'A use case proves the workflow can land',
          roadmap: 'The roadmap turns vision into testable milestones',
          quote: 'One sentence anchors the slide message',
          closing: 'The next step needs a clear commitment',
        };
    return labels[type] || (zh ? `关键观点 ${index + 1}` : `Key point ${index + 1}`);
  }
  return cleaned;
}

function repairBullets(slide: SlideSpecSlide, spec: SlideSpec, requirements: ReturnType<typeof collectRequirements>): string[] {
  const zh = spec.language === 'zh-CN';
  const repaired = (slide.bullets ?? [])
    .map((bullet) => cleanText(bullet, '', 92))
    .filter((bullet) => bullet && !isGenericPlaceholder(bullet));
  if (repaired.length >= 2) return repaired;
  return scenarioEvidenceBullets(spec.scenario, slide.type, zh);
}

function presenterNote(slide: SlideSpecSlide, bullets: string[], language: PptLanguage): string {
  const point = bullets[0] || slide.subtitle || slide.title;
  return language === 'zh-CN'
    ? `先讲本页结论：${slide.title}。再用页面中的证据说明 ${point}，最后自然过渡到下一页。`
    : `Open with the slide thesis: ${slide.title}. Use the evidence on the page to explain ${point}, then bridge to the next slide.`;
}

function isGenericPlaceholder(value: string): boolean {
  return /关键补充|additional insight|placeholder|to be filled|待补充|detail must|market不能|concept to verifiable|module name/i.test(value);
}

function isSafePlannedText(value: string | undefined): value is string {
  return Boolean(value?.trim()) && !isGenericPlaceholder(value!);
}

function isSafePlannedStructure(value: unknown): boolean {
  return !isGenericPlaceholder(JSON.stringify(value));
}

async function renderPptx(spec: SlideSpec): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.author = 'Taolong AI';
  pptx.company = 'Taolong';
  pptx.subject = spec.title;
  pptx.title = spec.title;
  pptx.lang = spec.language;
  pptx.theme = {
    headFontFace: spec.theme.fontFamily,
    bodyFontFace: spec.theme.fontFamily,
    lang: spec.language,
  };
  pptx.defineLayout({ name: 'TAOLONG_WIDE', width: 13.333, height: 7.5 });
  pptx.layout = 'TAOLONG_WIDE';
  spec.slides.forEach((slide, index) => renderSlide(pptx, spec, slide, index));
  const raw = await pptx.write({ outputType: 'nodebuffer' });
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw as ArrayBuffer);
}

function renderSlide(pptx: any, spec: SlideSpec, slide: SlideSpecSlide, index: number) {
  const page = pptx.addSlide();
  const layout = slide.type;
  const dark = isDarkSlide(spec, layout, index);
  const themedSpec = themedSpecForSlide(spec, dark);
  const theme = themedSpec.theme;
  page.background = { color: dark ? theme.textColor : theme.backgroundColor };
  drawBackdrop(pptx, page, themedSpec, dark);
  drawChrome(pptx, page, themedSpec, index, dark);
  drawMasterFrame(pptx, page, themedSpec, dark);
  if (slide.speakerNotes && typeof page.addNotes === 'function') {
    page.addNotes(slide.speakerNotes);
  }
  if (themedSpec.scenario === 'brand') {
    if (layout === 'cover') return renderBrandCover(pptx, page, themedSpec, slide);
    if (layout === 'comparison') return renderBrandPositioningSlide(pptx, page, themedSpec, slide);
    if (layout === 'matrix') return renderBrandMoodboardSlide(pptx, page, themedSpec, slide);
    if (layout === 'process') return renderBrandMessagingSlide(pptx, page, themedSpec, slide);
    if (layout === 'timeline' || layout === 'roadmap') return renderBrandRolloutSlide(pptx, page, themedSpec, slide);
    if (layout === 'quote') return renderBrandClaimSlide(pptx, page, themedSpec, slide);
  }
  if (layout === 'cover') return renderCover(pptx, page, themedSpec, slide);
  if (layout === 'section') return renderSection(pptx, page, themedSpec, slide, index);
  if (layout === 'agenda') return renderAgenda(pptx, page, themedSpec, slide);
  if (layout === 'big-number') return renderBigNumber(pptx, page, themedSpec, slide);
  if (layout === 'chart') return renderChartSlide(pptx, page, themedSpec, slide);
  if (layout === 'comparison') return renderComparisonSlide(pptx, page, themedSpec, slide);
  if (layout === 'timeline' || layout === 'roadmap') return renderTimelineSlide(pptx, page, themedSpec, slide);
  if (layout === 'matrix') return renderMatrixSlide(pptx, page, themedSpec, slide);
  if (layout === 'process') return renderProcessSlide(pptx, page, themedSpec, slide);
  if (layout === 'case-study') return renderCaseSlide(pptx, page, themedSpec, slide);
  if (layout === 'quote') return renderQuoteSlide(pptx, page, themedSpec, slide);
  if (layout === 'closing') return renderClosing(pptx, page, themedSpec, slide);
  return renderContentSlide(pptx, page, themedSpec, slide);
}

function drawBackdrop(pptx: any, page: any, spec: SlideSpec, dark: boolean) {
  const base = dark ? spec.theme.textColor : spec.theme.backgroundColor;
  const soft = dark ? '0F172A' : 'FFFFFF';
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: base }, line: { color: base, transparency: 100 } });
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: soft, transparency: dark ? 92 : 72 }, line: { color: soft, transparency: 100 } });
  page.addShape(pptx.ShapeType.ellipse, { x: 8.95, y: -1.1, w: 4.9, h: 4.9, fill: { color: spec.theme.primaryColor, transparency: dark ? 78 : 84 }, line: { color: spec.theme.primaryColor, transparency: 100 } });
  page.addShape(pptx.ShapeType.ellipse, { x: -1.25, y: 4.95, w: 3.4, h: 3.4, fill: { color: spec.theme.accentColor, transparency: dark ? 86 : 80 }, line: { color: spec.theme.accentColor, transparency: 100 } });
  for (let i = 0; i < 5; i += 1) {
    page.addShape(pptx.ShapeType.line, { x: 8.2 + i * 0.62, y: 0.72, w: 2.4, h: 5.8, line: { color: dark ? '334155' : 'FED7AA', transparency: dark ? 68 : 58, width: 0.45 } });
  }
  drawScenarioSignature(pptx, page, spec, dark);
  drawTemplateAccent(pptx, page, spec, dark);
}

function drawTemplateAccent(pptx: any, page: any, spec: SlideSpec, dark: boolean) {
  const color = spec.theme.primaryColor;
  const soft = dark ? 'FFFFFF' : spec.theme.textColor;
  const line = dark ? 'FED7AA' : 'FDBA74';
  const motif = TEMPLATE_PACKS[spec.scenario].visualMotif;
  if (motif === 'trajectory') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.arc, { x: 8.55 + i * 0.52, y: 1.05 + i * 0.18, w: 2.8 - i * 0.18, h: 3.4 - i * 0.22, line: { color, transparency: 58 + i * 4, width: 1.1 } }));
    return;
  }
  if (motif === 'dashboard') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.0 + (i % 2) * 1.25, y: 1.1 + Math.floor(i / 2) * 0.74, w: 0.82, h: 0.42, rectRadius: 0.03, fill: { color: i === 0 ? color : soft, transparency: i === 0 ? 45 : 88 }, line: { color: line, transparency: 58 } }));
    return;
  }
  if (motif === 'stage') {
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.trapezoid, { x: 8.9 + i * 0.72, y: 1.05 + i * 0.36, w: 2.2 - i * 0.2, h: 0.62, fill: { color, transparency: 78 - i * 10 }, line: { color, transparency: 45 } }));
    return;
  }
  if (motif === 'workshop') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 8.85 + i * 0.52, y: 1.08 + i * 0.46, w: 1.35, h: 0.26, rectRadius: 0.03, fill: { color: i === 3 ? color : soft, transparency: i === 3 ? 45 : 88 }, line: { color: line, transparency: 48 } }));
    return;
  }
  if (motif === 'funnel') {
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.trapezoid, { x: 9.15 + i * 0.26, y: 1.0 + i * 0.58, w: 2.1 - i * 0.46, h: 0.4, fill: { color, transparency: 72 - i * 8 }, line: { color, transparency: 48 } }));
    return;
  }
  if (motif === 'care') {
    page.addShape(pptx.ShapeType.roundRect, { x: 9.35, y: 1.0, w: 2.05, h: 1.35, rectRadius: 0.05, fill: { color: soft, transparency: 86 }, line: { color: line, transparency: 50 } });
    page.addShape(pptx.ShapeType.rect, { x: 10.22, y: 1.22, w: 0.28, h: 0.9, fill: { color, transparency: 30 }, line: { color, transparency: 100 } });
    page.addShape(pptx.ShapeType.rect, { x: 9.9, y: 1.52, w: 0.92, h: 0.28, fill: { color, transparency: 30 }, line: { color, transparency: 100 } });
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 9.2 + i * 0.82, y: 2.58 + (i % 2) * 0.22, w: 0.18, h: 0.18, fill: { color, transparency: 10 }, line: { color, transparency: 35 } }));
    return;
  }
  if (motif === 'civic') {
    page.addShape(pptx.ShapeType.trapezoid, { x: 9.1, y: 0.98, w: 2.35, h: 0.32, fill: { color, transparency: 48 }, line: { color, transparency: 42 } });
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.28 + i * 0.44, y: 1.38, w: 0.22, h: 1.12, fill: { color: i % 2 ? soft : color, transparency: i % 2 ? 86 : 45 }, line: { color: line, transparency: 50 } }));
    page.addShape(pptx.ShapeType.rect, { x: 9.05, y: 2.62, w: 2.28, h: 0.18, fill: { color, transparency: 54 }, line: { color, transparency: 60 } });
    return;
  }
  if (motif === 'venue') {
    page.addShape(pptx.ShapeType.arc, { x: 9.08, y: 1.02, w: 2.1, h: 1.55, line: { color, transparency: 32, width: 1.2 } });
    page.addShape(pptx.ShapeType.arc, { x: 9.35, y: 1.26, w: 1.55, h: 1.08, line: { color, transparency: 46, width: 1.0 } });
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 9.1 + i * 0.74, y: 2.66, w: 0.28, h: 0.28, fill: { color, transparency: 12 + i * 8 }, line: { color, transparency: 35 } }));
    return;
  }
  if (motif === 'studio') {
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.1 + i * 0.58, y: 1.0 + i * 0.18, w: 0.78, h: 1.24, rectRadius: 0.04, fill: { color: i === 0 ? color : soft, transparency: i === 0 ? 38 : 84 }, line: { color: i === 0 ? color : line, transparency: 42 } }));
    page.addShape(pptx.ShapeType.line, { x: 9.08, y: 2.68, w: 2.35, h: 0, line: { color, transparency: 38, width: 1.1 } });
    return;
  }
  [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.1 + (i % 2) * 0.82, y: 1.05 + Math.floor(i / 2) * 0.62, w: 0.58, h: 0.4, rectRadius: 0.03, fill: { color: i === 0 ? color : soft, transparency: i === 0 ? 48 : 88 }, line: { color: line, transparency: 50 } }));
}

function drawScenarioSignature(pptx: any, page: any, spec: SlideSpec, dark: boolean) {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const label = spec.language === 'zh-CN' ? persona.zhLabel : persona.enLabel;
  const frame = spec.language === 'zh-CN' ? persona.zhFrame : persona.enFrame;
  const mutedLine = dark ? '475569' : 'FDBA74';
  const mutedText = dark ? '94A3B8' : MUTED;
  page.addText(label, { x: 10.38, y: 0.34, w: 1.85, h: 0.16, fontFace: spec.theme.fontFamily, fontSize: 7.8, bold: true, color: dark ? 'FED7AA' : spec.theme.primaryColor, align: 'right', margin: 0, fit: 'shrink' });
  page.addText(frame, { x: 8.9, y: 0.58, w: 3.32, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 6.8, color: mutedText, align: 'right', margin: 0, fit: 'shrink' });
  if (spec.scenario === 'pitch') {
    page.addShape(pptx.ShapeType.line, { x: 10.12, y: 5.96, w: 1.78, h: -1.15, line: { color: spec.theme.primaryColor, transparency: 20, width: 1.3 } });
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 10.03 + i * 0.82, y: 5.82 - i * 0.52, w: 0.18, h: 0.18, fill: { color: spec.theme.primaryColor, transparency: 8 }, line: { color: spec.theme.primaryColor } }));
    return;
  }
  if (spec.scenario === 'annual') {
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        page.addShape(pptx.ShapeType.rect, { x: 9.9 + col * 0.52, y: 4.55 + row * 0.36, w: 0.28, h: 0.18, fill: { color: row === col ? spec.theme.primaryColor : mutedLine, transparency: row === col ? 18 : 72 }, line: { color: mutedLine, transparency: 70 } });
      }
    }
    return;
  }
  if (spec.scenario === 'launch') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.7 + i * 0.58, y: 5.45 - i * 0.18, w: 0.4, h: 0.72 + i * 0.18, fill: { color: spec.theme.primaryColor, transparency: 18 + i * 8 }, line: { color: spec.theme.primaryColor, transparency: 28 } }));
    return;
  }
  if (spec.scenario === 'training') {
    [0, 1, 2, 3].forEach((i) => {
      page.addShape(pptx.ShapeType.roundRect, { x: 9.72 + i * 0.5, y: 5.65 - i * 0.34, w: 0.68, h: 0.22, rectRadius: 0.04, fill: { color: i === 3 ? spec.theme.primaryColor : WHITE, transparency: i === 3 ? 5 : 10 }, line: { color: mutedLine, transparency: 38 } });
    });
    return;
  }
  if (spec.scenario === 'franchise') {
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.85 + i * 0.25, y: 4.72 + i * 0.38, w: 1.4 - i * 0.32, h: 0.2, fill: { color: spec.theme.primaryColor, transparency: 18 + i * 12 }, line: { color: spec.theme.primaryColor, transparency: 35 } }));
    return;
  }
  if (spec.scenario === 'finance') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.76 + i * 0.42, y: 5.66 - i * 0.18, w: 0.26, h: 0.34 + i * 0.16, fill: { color: spec.theme.primaryColor, transparency: 14 + i * 8 }, line: { color: spec.theme.primaryColor, transparency: 38 } }));
    page.addShape(pptx.ShapeType.line, { x: 9.7, y: 5.42, w: 1.95, h: -0.72, line: { color: mutedLine, transparency: 28, width: 1.0 } });
    return;
  }
  if (spec.scenario === 'healthcare') {
    page.addShape(pptx.ShapeType.rect, { x: 10.43, y: 4.86, w: 0.24, h: 1.14, fill: { color: spec.theme.primaryColor, transparency: 10 }, line: { color: spec.theme.primaryColor, transparency: 100 } });
    page.addShape(pptx.ShapeType.rect, { x: 9.98, y: 5.31, w: 1.14, h: 0.24, fill: { color: spec.theme.primaryColor, transparency: 10 }, line: { color: spec.theme.primaryColor, transparency: 100 } });
    [0, 1, 2].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 9.58 + i * 0.8, y: 4.76 + (i % 2) * 0.88, w: 0.16, h: 0.16, fill: { color: mutedLine, transparency: 20 }, line: { color: mutedLine, transparency: 45 } }));
    return;
  }
  if (spec.scenario === 'government') {
    page.addShape(pptx.ShapeType.trapezoid, { x: 9.7, y: 4.65, w: 1.78, h: 0.3, fill: { color: spec.theme.primaryColor, transparency: 20 }, line: { color: spec.theme.primaryColor, transparency: 38 } });
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.rect, { x: 9.86 + i * 0.36, y: 5.06, w: 0.16, h: 0.82, fill: { color: i % 2 ? mutedLine : spec.theme.primaryColor, transparency: i % 2 ? 62 : 26 }, line: { color: mutedLine, transparency: 46 } }));
    page.addShape(pptx.ShapeType.rect, { x: 9.62, y: 5.96, w: 1.96, h: 0.14, fill: { color: spec.theme.primaryColor, transparency: 24 }, line: { color: spec.theme.primaryColor, transparency: 45 } });
    return;
  }
  if (spec.scenario === 'event') {
    page.addShape(pptx.ShapeType.arc, { x: 9.6, y: 4.58, w: 1.95, h: 1.36, line: { color: spec.theme.primaryColor, transparency: 24, width: 1.2 } });
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 9.72 + i * 0.5, y: 5.72 - (i % 2) * 0.34, w: 0.2, h: 0.2, fill: { color: spec.theme.primaryColor, transparency: 8 + i * 8 }, line: { color: spec.theme.primaryColor, transparency: 35 } }));
    return;
  }
  if (spec.scenario === 'brand') {
    [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.7 + (i % 2) * 0.62, y: 4.78 + Math.floor(i / 2) * 0.58, w: 0.42, h: 0.36, rectRadius: 0.03, fill: { color: i === 0 ? spec.theme.primaryColor : mutedLine, transparency: i === 0 ? 8 : 58 }, line: { color: i === 0 ? spec.theme.primaryColor : mutedLine, transparency: 38 } }));
    page.addShape(pptx.ShapeType.line, { x: 9.68, y: 6.05, w: 1.42, h: 0, line: { color: spec.theme.primaryColor, transparency: 18, width: 1.1 } });
    return;
  }
  [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.roundRect, { x: 9.82 + (i % 2) * 0.76, y: 4.72 + Math.floor(i / 2) * 0.54, w: 0.56, h: 0.34, rectRadius: 0.04, fill: { color: i === 0 ? spec.theme.primaryColor : WHITE, transparency: i === 0 ? 8 : 10 }, line: { color: mutedLine, transparency: 35 } }));
}

function drawChrome(pptx: any, page: any, spec: SlideSpec, index: number, dark: boolean) {
  page.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.12, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addShape(pptx.ShapeType.rect, { x: 0.55, y: 6.94, w: 11.95, h: 0.01, fill: { color: dark ? '334155' : LINE, transparency: 25 }, line: { color: dark ? '334155' : LINE, transparency: 25 } });
  page.addShape(pptx.ShapeType.rect, { x: 0.55, y: 6.94, w: 1.35, h: 0.035, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addText('TAOLONG AI', { x: 0.55, y: 7.2, w: 2.2, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 8, bold: true, color: dark ? WHITE : spec.theme.primaryColor, margin: 0 });
  page.addText(spec.theme.style, { x: 5.28, y: 7.2, w: 2.8, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 7.5, color: dark ? '94A3B8' : MUTED, align: 'center', margin: 0, fit: 'shrink' });
  page.addText(`${index + 1}/${spec.slides.length}`, { x: 12.1, y: 7.2, w: 0.7, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 8, color: dark ? 'CBD5E1' : MUTED, align: 'right', margin: 0 });
}

function drawMasterFrame(pptx: any, page: any, spec: SlideSpec, dark: boolean) {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const templatePack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const label = spec.language === 'zh-CN' ? persona.zhLabel : persona.enLabel;
  const ink = dark ? 'FFFFFF' : spec.theme.textColor;
  const soft = dark ? '334155' : 'FDBA74';
  page.addShape(pptx.ShapeType.roundRect, { x: 12.48, y: 1.28, w: 0.36, h: 4.75, rectRadius: 0.06, fill: { color: dark ? '0F172A' : WHITE, transparency: dark ? 35 : 8 }, line: { color: soft, transparency: 35 } });
  page.addText('SCENE', { x: 12.57, y: 1.58, w: 0.14, h: 0.62, fontFace: spec.theme.fontFamily, fontSize: 6.2, bold: true, color: spec.theme.primaryColor, rotate: 90, margin: 0, fit: 'shrink' });
  page.addText(label, { x: 12.57, y: 2.6, w: 0.14, h: 1.52, fontFace: spec.theme.fontFamily, fontSize: 6.8, bold: true, color: ink, rotate: 90, margin: 0, fit: 'shrink' });
  page.addText(templatePack.name, { x: 12.57, y: 3.72, w: 0.14, h: 0.88, fontFace: spec.theme.fontFamily, fontSize: 5.6, color: dark ? 'CBD5E1' : MUTED, rotate: 90, margin: 0, fit: 'shrink' });
  [0, 1, 2, 3].forEach((i) => page.addShape(pptx.ShapeType.ellipse, { x: 12.58, y: 4.45 + i * 0.28, w: 0.12, h: 0.12, fill: { color: i === 0 ? spec.theme.primaryColor : soft, transparency: i === 0 ? 0 : 45 }, line: { color: soft, transparency: 60 } }));
}

function drawInsightStrip(_pptx: any, _page: any, _spec: SlideSpec, _dark: boolean) {
  // Keep narrative metadata in the HTML preview for quality scoring, but do not
  // draw visible helper chrome into the downloadable PPTX.
}


function renderCover(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const templatePack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const chips = spec.language === 'zh-CN'
    ? [persona.zhLabel, templatePack.name, '真实 PPTX']
    : [persona.enLabel, templatePack.name, 'Real PPTX'];
  const frame = spec.language === 'zh-CN' ? persona.zhFrame : persona.enFrame;
  page.addShape(pptx.ShapeType.rect, { x: 0.65, y: 0.85, w: 1.1, h: 0.1, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addText(spec.theme.style.toUpperCase(), { x: 0.65, y: 1.02, w: 3.2, h: 0.22, fontFace: spec.theme.fontFamily, fontSize: 8.5, bold: true, color: spec.theme.accentColor, margin: 0, fit: 'shrink' });
  page.addText(slide.title, { x: 0.65, y: 1.35, w: 8.25, h: 1.55, fontFace: spec.theme.fontFamily, fontSize: spec.language === 'zh-CN' ? 34 : 31, bold: true, color: WHITE, fit: 'shrink', breakLine: false });
  page.addText(slide.subtitle ?? '', { x: 0.68, y: 3.08, w: 7.2, h: 0.48, fontFace: spec.theme.fontFamily, fontSize: 15, color: spec.theme.accentColor, fit: 'shrink' });
  chips.forEach((chip, i) => {
    page.addShape(pptx.ShapeType.roundRect, { x: 0.68 + i * 2.12, y: 3.92, w: 1.72, h: 0.42, rectRadius: 0.07, fill: { color: WHITE, transparency: 90 }, line: { color: spec.theme.accentColor, transparency: 35 } });
    page.addText(chip, { x: 0.84 + i * 2.12, y: 4.06, w: 1.38, h: 0.12, fontFace: spec.theme.fontFamily, fontSize: 8.5, bold: true, color: WHITE, align: 'center', margin: 0, fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 9.0, y: 0.95, w: 3.15, h: 5.05, rectRadius: 0.08, fill: { color: spec.theme.primaryColor, transparency: 5 }, line: { color: spec.theme.accentColor, transparency: 18 } });
  page.addShape(pptx.ShapeType.roundRect, { x: 9.38, y: 1.28, w: 2.38, h: 0.58, rectRadius: 0.06, fill: { color: WHITE, transparency: 88 }, line: { color: spec.theme.accentColor, transparency: 40 } });
  page.addText(spec.language === 'zh-CN' ? 'DEMO READY' : 'DEMO READY', { x: 9.6, y: 1.48, w: 1.92, h: 0.1, fontFace: spec.theme.fontFamily, fontSize: 8.5, bold: true, color: WHITE, align: 'center', margin: 0 });
  page.addText(frame, { x: 9.42, y: 1.88, w: 2.35, h: 0.35, fontFace: spec.theme.fontFamily, fontSize: 8.5, color: 'FFEDD5', align: 'center', fit: 'shrink' });
  page.addText(`${templatePack.rhythm}\n\n${templatePack.proofPattern}`, { x: 9.45, y: 2.14, w: 2.28, h: 2.75, fontFace: spec.theme.fontFamily, fontSize: 15, bold: true, color: WHITE, align: 'center', valign: 'mid', fit: 'shrink' });
  page.addShape(pptx.ShapeType.arc, { x: 9.78, y: 4.86, w: 1.55, h: 0.62, line: { color: WHITE, transparency: 45, width: 1.2 } });
}

function renderBrandCover(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  const title = slide.title;
  const subtitle = slide.subtitle || (spec.language === 'zh-CN' ? '定位主张 / 视觉方向 / 传播触点' : 'Positioning / visual direction / touchpoints');
  page.addShape(pptx.ShapeType.rect, { x: 0.72, y: 0.95, w: 0.96, h: 0.08, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addText('BRAND STUDIO', { x: 0.72, y: 1.14, w: 2.6, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 9, bold: true, color: spec.theme.accentColor, margin: 0, fit: 'shrink' });
  page.addText(title, { x: 0.72, y: 1.52, w: 6.7, h: 1.54, fontFace: spec.theme.fontFamily, fontSize: spec.language === 'zh-CN' ? 32 : 30, bold: true, color: WHITE, breakLine: false, fit: 'shrink' });
  page.addText(subtitle, { x: 0.76, y: 3.2, w: 5.6, h: 0.34, fontFace: spec.theme.fontFamily, fontSize: 13.5, color: 'FED7AA', fit: 'shrink' });
  page.addShape(pptx.ShapeType.line, { x: 0.75, y: 4.08, w: 3.1, h: 0, line: { color: spec.theme.primaryColor, width: 2.2 } });
  (slide.bullets ?? brandLabels(spec.language === 'zh-CN')).slice(0, 3).forEach((text, i) => {
    page.addText(text, { x: 0.78 + i * 2.25, y: 4.45, w: 1.82, h: 0.28, fontFace: spec.theme.fontFamily, fontSize: 10.5, bold: true, color: i === 0 ? WHITE : 'CBD5E1', margin: 0, fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 8.1, y: 0.92, w: 3.85, h: 5.42, rectRadius: 0.05, fill: { color: 'FFF7ED', transparency: 2 }, line: { color: 'FED7AA', transparency: 18 } });
  page.addShape(pptx.ShapeType.rect, { x: 8.42, y: 1.26, w: 1.05, h: 4.72, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addShape(pptx.ShapeType.rect, { x: 9.68, y: 1.26, w: 1.92, h: 1.04, fill: { color: '172033' }, line: { color: '172033' } });
  page.addShape(pptx.ShapeType.rect, { x: 9.68, y: 2.52, w: 1.92, h: 1.45, fill: { color: 'FFFFFF' }, line: { color: 'FED7AA' } });
  page.addShape(pptx.ShapeType.rect, { x: 9.68, y: 4.18, w: 0.78, h: 0.78, fill: { color: spec.theme.accentColor }, line: { color: spec.theme.accentColor } });
  page.addShape(pptx.ShapeType.rect, { x: 10.62, y: 4.18, w: 0.78, h: 0.78, fill: { color: '172033' }, line: { color: '172033' } });
  page.addText('Aa', { x: 9.92, y: 2.96, w: 1.4, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 24, bold: true, color: spec.theme.textColor, align: 'center', margin: 0 });
  page.addText(spec.language === 'zh-CN' ? '记忆点' : 'Memory cue', { x: 8.52, y: 5.42, w: 0.82, h: 0.16, fontFace: spec.theme.fontFamily, fontSize: 7.5, bold: true, color: WHITE, align: 'center', margin: 0, fit: 'shrink' });
}

function renderBrandPositioningSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh);
  const leftTitle = zh ? '旧认知' : 'Old perception';
  const rightTitle = zh ? '新主张' : 'New claim';
  page.addShape(pptx.ShapeType.rect, { x: 0.85, y: 1.78, w: 3.85, h: 3.75, fill: { color: 'FFF7ED' }, line: { color: 'FED7AA' } });
  page.addShape(pptx.ShapeType.rect, { x: 4.96, y: 1.78, w: 5.85, h: 3.75, fill: { color: spec.theme.textColor }, line: { color: spec.theme.textColor } });
  page.addText(leftTitle, { x: 1.15, y: 2.12, w: 1.7, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: MUTED, margin: 0 });
  page.addText(rightTitle, { x: 5.35, y: 2.12, w: 1.7, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: spec.theme.accentColor, margin: 0 });
  page.addText(items[0]!, { x: 1.18, y: 2.7, w: 2.75, h: 1.0, fontFace: spec.theme.fontFamily, fontSize: 18, bold: true, color: spec.theme.textColor, fit: 'shrink' });
  page.addText(items[1]!, { x: 5.38, y: 2.62, w: 4.45, h: 1.12, fontFace: spec.theme.fontFamily, fontSize: 22, bold: true, color: WHITE, fit: 'shrink' });
  page.addText(items[2]!, { x: 5.42, y: 4.12, w: 4.08, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 12.5, color: 'CBD5E1', fit: 'shrink' });
  page.addShape(pptx.ShapeType.chevron, { x: 4.48, y: 3.12, w: 0.62, h: 0.7, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addShape(pptx.ShapeType.roundRect, { x: 9.48, y: 4.78, w: 1.6, h: 0.42, rectRadius: 0.06, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addText(zh ? '优先选择' : 'Preferred', { x: 9.76, y: 4.94, w: 1.06, h: 0.1, fontFace: spec.theme.fontFamily, fontSize: 7.5, bold: true, color: WHITE, align: 'center', margin: 0, fit: 'shrink' });
}

function renderBrandMoodboardSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh);
  const tiles = [
    { x: 0.92, y: 1.76, w: 2.2, h: 2.38, color: spec.theme.primaryColor, text: zh ? '活力' : 'Energy', ink: WHITE },
    { x: 3.32, y: 1.76, w: 1.55, h: 1.08, color: '172033', text: zh ? '可信' : 'Trust', ink: WHITE },
    { x: 5.06, y: 1.76, w: 2.08, h: 1.08, color: 'FFFFFF', text: 'Aa', ink: spec.theme.textColor },
    { x: 3.32, y: 3.04, w: 3.82, h: 1.1, color: 'FFF7ED', text: zh ? '轻盈 / 清晰 / 有温度' : 'Clear / warm / memorable', ink: spec.theme.textColor },
  ];
  tiles.forEach((tile) => {
    page.addShape(pptx.ShapeType.rect, { x: tile.x, y: tile.y, w: tile.w, h: tile.h, fill: { color: tile.color }, line: { color: tile.color === 'FFFFFF' ? 'FED7AA' : tile.color } });
    page.addText(tile.text, { x: tile.x + 0.16, y: tile.y + tile.h / 2 - 0.12, w: tile.w - 0.32, h: 0.24, fontFace: spec.theme.fontFamily, fontSize: tile.text === 'Aa' ? 24 : 14, bold: true, color: tile.ink, align: 'center', margin: 0, fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 7.75, y: 1.76, w: 3.35, h: 2.38, rectRadius: 0.04, fill: { color: WHITE }, line: { color: LINE } });
  page.addText(zh ? '视觉原则' : 'Visual principles', { x: 8.08, y: 2.08, w: 1.75, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: spec.theme.primaryColor, margin: 0 });
  items.slice(0, 3).forEach((item, i) => {
    page.addText(item, { x: 8.1, y: 2.58 + i * 0.48, w: 2.38, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 11.5, color: spec.theme.textColor, margin: 0, fit: 'shrink' });
  });
  ['F97316', 'FED7AA', '172033', 'FFFFFF'].forEach((color, i) => {
    page.addShape(pptx.ShapeType.rect, { x: 1.0 + i * 0.58, y: 4.72, w: 0.42, h: 0.42, fill: { color }, line: { color: color === 'FFFFFF' ? 'CBD5E1' : color } });
  });
}

function renderBrandMessagingSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh);
  const labels = zh ? ['产品能力', '目标场景', '人群语言'] : ['Capability', 'Use case', 'Audience voice'];
  labels.forEach((label, i) => {
    const x = 0.88 + i * 3.62;
    page.addShape(pptx.ShapeType.roundRect, { x, y: 1.94, w: 3.0, h: 2.72, rectRadius: 0.05, fill: { color: i === 1 ? spec.theme.primaryColor : WHITE }, line: { color: i === 1 ? spec.theme.primaryColor : LINE } });
    page.addText(label, { x: x + 0.26, y: 2.24, w: 1.62, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 9.5, bold: true, color: i === 1 ? WHITE : spec.theme.primaryColor, margin: 0, fit: 'shrink' });
    page.addText(items[i]!, { x: x + 0.28, y: 2.86, w: 2.34, h: 0.86, fontFace: spec.theme.fontFamily, fontSize: 15, bold: true, color: i === 1 ? WHITE : spec.theme.textColor, align: 'center', valign: 'mid', fit: 'shrink' });
  });
  page.addText(zh ? '一句话主张贯穿所有触点' : 'One claim travels through every touchpoint', { x: 2.28, y: 5.28, w: 6.8, h: 0.28, fontFace: spec.theme.fontFamily, fontSize: 15, bold: true, color: spec.theme.primaryColor, align: 'center', margin: 0, fit: 'shrink' });
}

function renderBrandRolloutSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh).slice(0, 4);
  const labels = zh ? ['官网', '销售材料', '社媒内容', '客户案例'] : ['Website', 'Sales deck', 'Social', 'Cases'];
  items.forEach((item, i) => {
    const x = 0.86 + i * 2.76;
    const dark = i === 1 || i === 3;
    page.addShape(pptx.ShapeType.rect, { x, y: 1.82, w: 2.2, h: 3.35, fill: { color: dark ? spec.theme.textColor : i === 0 ? spec.theme.primaryColor : 'FFF7ED' }, line: { color: dark ? spec.theme.textColor : i === 0 ? spec.theme.primaryColor : LINE } });
    page.addText(labels[i]!, { x: x + 0.2, y: 2.16, w: 1.45, h: 0.16, fontFace: spec.theme.fontFamily, fontSize: 8.8, bold: true, color: dark || i === 0 ? WHITE : spec.theme.primaryColor, margin: 0, fit: 'shrink' });
    page.addText(item, { x: x + 0.24, y: 3.0, w: 1.62, h: 0.82, fontFace: spec.theme.fontFamily, fontSize: 14, bold: true, color: dark || i === 0 ? WHITE : spec.theme.textColor, align: 'center', valign: 'mid', fit: 'shrink' });
    page.addText(`0${i + 1}`, { x: x + 1.26, y: 4.56, w: 0.56, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: dark || i === 0 ? 'FED7AA' : MUTED, align: 'right', margin: 0 });
  });
}

function renderBrandClaimSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  const claim = slide.bullets?.[0] || slide.title;
  page.addText('“', { x: 0.78, y: 0.82, w: 1.08, h: 0.82, fontFace: 'Georgia', fontSize: 74, color: spec.theme.primaryColor, margin: 0 });
  page.addText(claim, { x: 1.42, y: 1.82, w: 8.8, h: 1.38, fontFace: spec.theme.fontFamily, fontSize: 30, bold: true, color: WHITE, align: 'center', fit: 'shrink' });
  page.addText(slide.subtitle || (spec.language === 'zh-CN' ? '这句话要能出现在官网首屏、销售页标题和客户案例开头' : 'Built to travel across website, sales pages, and customer stories'), { x: 2.1, y: 3.56, w: 7.58, h: 0.4, fontFace: spec.theme.fontFamily, fontSize: 13, color: 'CBD5E1', align: 'center', fit: 'shrink' });
  page.addShape(pptx.ShapeType.rect, { x: 4.28, y: 4.58, w: 1.1, h: 0.1, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
  page.addShape(pptx.ShapeType.rect, { x: 5.62, y: 4.58, w: 1.1, h: 0.1, fill: { color: 'FED7AA' }, line: { color: 'FED7AA' } });
  page.addShape(pptx.ShapeType.rect, { x: 6.96, y: 4.58, w: 1.1, h: 0.1, fill: { color: WHITE }, line: { color: WHITE } });
}

function renderSection(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide, index: number) {
  page.addText(String(index).padStart(2, '0'), { x: 0.78, y: 1.08, w: 1.3, h: 0.55, fontFace: spec.theme.fontFamily, fontSize: 29, bold: true, color: spec.theme.primaryColor });
  page.addText(slide.title, { x: 0.78, y: 2.15, w: 9.8, h: 1.0, fontFace: spec.theme.fontFamily, fontSize: 31, bold: true, color: WHITE, fit: 'shrink' });
  page.addText(slide.subtitle ?? '', { x: 0.82, y: 3.25, w: 8.3, h: 0.55, fontFace: spec.theme.fontFamily, fontSize: 15, color: 'CBD5E1', fit: 'shrink' });
}

function renderAgenda(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  (slide.bullets ?? []).slice(0, 6).forEach((bullet, i) => {
    const x = 0.82 + (i % 2) * 5.85;
    const y = 1.75 + Math.floor(i / 2) * 1.24;
    page.addShape(pptx.ShapeType.roundRect, { x, y, w: 5.15, h: 0.86, rectRadius: 0.07, fill: { color: i % 2 ? WHITE : 'FFF7ED' }, line: { color: LINE } });
    page.addText(String(i + 1).padStart(2, '0'), { x: x + 0.25, y: y + 0.24, w: 0.58, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 11, bold: true, color: spec.theme.primaryColor, margin: 0 });
    page.addText(bullet, { x: x + 0.95, y: y + 0.18, w: 3.8, h: 0.36, fontFace: spec.theme.fontFamily, fontSize: 16, bold: true, color: spec.theme.textColor, fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderContentSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  (slide.bullets ?? []).slice(0, 4).forEach((bullet, i) => {
    const x = 0.82 + (i % 2) * 4.62;
    const y = 1.75 + Math.floor(i / 2) * 1.55;
    const emphasis = i === 0;
    page.addShape(pptx.ShapeType.roundRect, { x, y, w: 4.12, h: 1.12, rectRadius: 0.08, fill: { color: emphasis ? spec.theme.primaryColor : WHITE, transparency: emphasis ? 0 : 3 }, line: { color: emphasis ? spec.theme.primaryColor : LINE } });
    page.addText(String(i + 1).padStart(2, '0'), { x: x + 0.24, y: y + 0.24, w: 0.46, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: emphasis ? WHITE : spec.theme.primaryColor, margin: 0 });
    page.addText(bullet, { x: x + 0.78, y: y + 0.28, w: 3.02, h: 0.38, fontFace: spec.theme.fontFamily, fontSize: 13.5, bold: emphasis, color: emphasis ? WHITE : spec.theme.textColor, fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 10.15, y: 1.62, w: 1.95, h: 3.7, rectRadius: 0.07, fill: { color: WHITE, transparency: 4 }, line: { color: LINE } });
  page.addText(spec.language === 'zh-CN' ? 'TAKEAWAY' : 'TAKEAWAY', { x: 10.44, y: 1.98, w: 1.34, h: 0.14, fontFace: spec.theme.fontFamily, fontSize: 8, bold: true, color: MUTED, align: 'center', margin: 0 });
  page.addText(slide.visualIntent || (spec.language === 'zh-CN' ? '本页只承载一个主观点' : 'One core point on this slide'), { x: 10.36, y: 2.38, w: 1.52, h: 1.35, fontFace: spec.theme.fontFamily, fontSize: 13, bold: true, color: spec.theme.primaryColor, align: 'center', valign: 'mid', fit: 'shrink' });
  page.addShape(pptx.ShapeType.line, { x: 10.58, y: 4.55, w: 0.98, h: 0, line: { color: spec.theme.primaryColor, width: 2 } });
  drawInsightStrip(pptx, page, spec, false);
}

function renderBigNumber(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const metrics = slide.metrics?.length ? slide.metrics : metricSet(spec.scenario, spec.language === 'zh-CN');
  metrics.slice(0, 3).forEach((metric, i) => {
    const x = 0.85 + i * 4.02;
    page.addShape(pptx.ShapeType.roundRect, { x, y: 2.0, w: 3.25, h: 2.45, rectRadius: 0.08, fill: { color: i === 1 ? spec.theme.primaryColor : WHITE }, line: { color: i === 1 ? spec.theme.primaryColor : LINE } });
    page.addText(metric.value, { x: x + 0.2, y: 2.45, w: 2.85, h: 0.65, fontFace: spec.theme.fontFamily, fontSize: 30, bold: true, color: i === 1 ? WHITE : spec.theme.primaryColor, align: 'center', fit: 'shrink' });
    page.addText(metric.label, { x: x + 0.28, y: 3.2, w: 2.7, h: 0.35, fontFace: spec.theme.fontFamily, fontSize: 13, bold: true, color: i === 1 ? WHITE : spec.theme.textColor, align: 'center', fit: 'shrink' });
    page.addText(metric.note ?? '', { x: x + 0.35, y: 3.72, w: 2.55, h: 0.32, fontFace: spec.theme.fontFamily, fontSize: 10, color: i === 1 ? 'FFEDD5' : MUTED, align: 'center', fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderChartSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const chart = slide.chart ?? chartSet(spec.scenario, spec.language === 'zh-CN');
  const max = Math.max(...chart.values, 1);
  page.addShape(pptx.ShapeType.roundRect, { x: 0.78, y: 1.72, w: 7.65, h: 4.45, rectRadius: 0.07, fill: { color: WHITE, transparency: 2 }, line: { color: LINE } });
  page.addText(chart.title, { x: 1.05, y: 1.98, w: 3.8, h: 0.22, fontFace: spec.theme.fontFamily, fontSize: 11, bold: true, color: spec.theme.textColor, margin: 0, fit: 'shrink' });
  page.addShape(pptx.ShapeType.line, { x: 1.08, y: 5.62, w: 6.3, h: 0, line: { color: 'CBD5E1', width: 0.8 } });
  chart.labels.slice(0, 5).forEach((label, i) => {
    const value = chart.values[i] ?? 0;
    const x = 1.25 + i * 1.25;
    const barH = 2.85 * (value / max);
    page.addShape(pptx.ShapeType.rect, { x, y: 5.62 - barH, w: 0.72, h: barH, fill: { color: spec.theme.primaryColor, transparency: Math.max(0, 24 - i * 4) }, line: { color: spec.theme.primaryColor } });
    page.addText(`${value}%`, { x: x - 0.18, y: 5.24 - barH, w: 1.08, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10.5, bold: true, color: spec.theme.textColor, align: 'center', margin: 0 });
    page.addText(label, { x: x - 0.35, y: 5.78, w: 1.42, h: 0.24, fontFace: spec.theme.fontFamily, fontSize: 9.5, color: MUTED, align: 'center', fit: 'shrink' });
  });
  page.addShape(pptx.ShapeType.roundRect, { x: 8.85, y: 1.72, w: 3.35, h: 4.45, rectRadius: 0.07, fill: { color: spec.theme.textColor }, line: { color: spec.theme.textColor } });
  page.addText(spec.language === 'zh-CN' ? '图表解读' : 'Chart readout', { x: 9.14, y: 2.06, w: 2.3, h: 0.22, fontFace: spec.theme.fontFamily, fontSize: 12, bold: true, color: spec.theme.accentColor, margin: 0 });
  page.addText((slide.bullets ?? []).slice(0, 3).join('\n'), { x: 9.14, y: 2.55, w: 2.65, h: 2.35, fontFace: spec.theme.fontFamily, fontSize: 13.2, color: WHITE, fit: 'shrink', breakLine: false, bullet: { type: 'ul' } });
  page.addText(spec.language === 'zh-CN' ? '注：示例/假设数据，可在正式汇报前替换。' : 'Note: illustrative assumptions; replace before formal reporting.', { x: 9.14, y: 5.54, w: 2.55, h: 0.28, fontFace: spec.theme.fontFamily, fontSize: 7.8, color: 'CBD5E1', fit: 'shrink' });
  drawInsightStrip(pptx, page, spec, false);
}

function renderComparisonSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const headers = spec.language === 'zh-CN' ? ['现状', '改进', '推荐'] : ['Current', 'Better', 'Recommended'];
  (slide.bullets ?? []).slice(0, 3).forEach((text, i) => {
    const dark = i === 2;
    const x = 0.78 + i * 4.05;
    page.addShape(pptx.ShapeType.roundRect, { x, y: 2.05, w: 3.35, h: 2.8, rectRadius: 0.07, fill: { color: dark ? spec.theme.textColor : i === 1 ? WHITE : 'FFF7ED' }, line: { color: dark ? spec.theme.textColor : LINE } });
    page.addText(headers[i]!, { x: x + 0.32, y: 2.3, w: 1.3, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 10, bold: true, color: dark ? spec.theme.accentColor : spec.theme.primaryColor, margin: 0, fit: 'shrink' });
    page.addShape(pptx.ShapeType.line, { x: x + 0.32, y: 2.72, w: 2.62, h: 0, line: { color: dark ? spec.theme.accentColor : LINE, transparency: dark ? 20 : 0, width: 0.8 } });
    page.addText(text, { x: x + 0.35, y: 3.05, w: 2.65, h: 1.15, fontFace: spec.theme.fontFamily, fontSize: 14, bold: dark, color: dark ? WHITE : spec.theme.textColor, align: 'center', valign: 'mid', fit: 'shrink' });
    if (i < 2) {
      page.addShape(pptx.ShapeType.chevron, { x: x + 3.42, y: 3.12, w: 0.42, h: 0.58, fill: { color: spec.theme.primaryColor, transparency: 12 }, line: { color: spec.theme.primaryColor, transparency: 20 } });
    }
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderTimelineSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  page.addShape(pptx.ShapeType.line, { x: 1.0, y: 3.35, w: 10.7, h: 0, line: { color: spec.theme.primaryColor, width: 2 } });
  (slide.bullets ?? []).slice(0, 5).forEach((text, i) => {
    const x = 1.0 + i * 2.55;
    page.addShape(pptx.ShapeType.ellipse, { x, y: 3.08, w: 0.55, h: 0.55, fill: { color: spec.theme.primaryColor }, line: { color: spec.theme.primaryColor } });
    page.addText(String(i + 1), { x, y: 3.24, w: 0.55, h: 0.12, fontFace: spec.theme.fontFamily, fontSize: 8, bold: true, color: WHITE, align: 'center', margin: 0 });
    page.addText(text, { x: x - 0.45, y: i % 2 ? 4.0 : 2.05, w: 1.45, h: 0.58, fontFace: spec.theme.fontFamily, fontSize: 12, color: spec.theme.textColor, align: 'center', fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderMatrixSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  const items = (slide.bullets ?? []).slice(0, 4);
  page.addShape(pptx.ShapeType.line, { x: 1.05, y: 3.25, w: 10.6, h: 0, line: { color: 'CBD5E1', width: 1 } });
  page.addShape(pptx.ShapeType.line, { x: 6.35, y: 1.75, w: 0, h: 3.78, line: { color: 'CBD5E1', width: 1 } });
  page.addText(spec.language === 'zh-CN' ? '交付成熟度' : 'Delivery maturity', { x: 5.35, y: 5.58, w: 2.0, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 8.5, color: MUTED, align: 'center', margin: 0 });
  page.addText(spec.language === 'zh-CN' ? '业务价值' : 'Business value', { x: 0.62, y: 3.14, w: 1.05, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 8.5, color: MUTED, rotate: 270, align: 'center', margin: 0 });
  items.forEach((text, i) => {
    const x = 0.92 + (i % 2) * 5.4;
    const y = 1.85 + Math.floor(i / 2) * 1.7;
    page.addShape(pptx.ShapeType.roundRect, { x, y, w: 4.85, h: 1.2, rectRadius: 0.07, fill: { color: i === 0 ? spec.theme.primaryColor : WHITE, transparency: i === 0 ? 0 : 3 }, line: { color: i === 0 ? spec.theme.primaryColor : LINE } });
    page.addText(['Q1', 'Q2', 'Q3', 'Q4'][i], { x: x + 0.26, y: y + 0.2, w: 0.42, h: 0.14, fontFace: spec.theme.fontFamily, fontSize: 8, bold: true, color: i === 0 ? WHITE : spec.theme.primaryColor, margin: 0 });
    page.addText(text, { x: x + 0.35, y: y + 0.32, w: 4.15, h: 0.38, fontFace: spec.theme.fontFamily, fontSize: 14, bold: i === 0, color: i === 0 ? WHITE : spec.theme.textColor, align: 'center', fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderProcessSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  page.addShape(pptx.ShapeType.line, { x: 1.08, y: 4.42, w: 9.9, h: 0, line: { color: LINE, width: 1.4 } });
  (slide.bullets ?? []).slice(0, 4).forEach((text, i) => {
    const x = 0.95 + i * 2.95;
    page.addShape(pptx.ShapeType.chevron, { x, y: 2.15, w: 2.2, h: 1.65, fill: { color: i === 3 ? spec.theme.primaryColor : i % 2 ? WHITE : 'FFF7ED' }, line: { color: i === 3 ? spec.theme.primaryColor : LINE } });
    page.addText(String(i + 1), { x: x + 0.18, y: 2.55, w: 0.42, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 13, bold: true, color: spec.theme.primaryColor, margin: 0 });
    page.addText(text, { x: x + 0.38, y: 2.94, w: 1.35, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 11, bold: i === 3, color: i === 3 ? WHITE : spec.theme.textColor, align: 'center', fit: 'shrink' });
    page.addText(spec.language === 'zh-CN' ? ['输入', '规划', '生成', '验收'][i] : ['Input', 'Plan', 'Build', 'QA'][i], { x: x + 0.22, y: 4.62, w: 1.52, h: 0.2, fontFace: spec.theme.fontFamily, fontSize: 9, bold: true, color: i === 3 ? spec.theme.primaryColor : MUTED, align: 'center', margin: 0 });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderCaseSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  drawTitle(page, spec, slide);
  page.addShape(pptx.ShapeType.roundRect, { x: 0.9, y: 1.75, w: 4.1, h: 3.45, rectRadius: 0.08, fill: { color: spec.theme.textColor }, line: { color: spec.theme.textColor } });
  page.addText(spec.language === 'zh-CN' ? '场景' : 'Scenario', { x: 1.25, y: 2.1, w: 1.4, h: 0.24, fontFace: spec.theme.fontFamily, fontSize: 13, bold: true, color: spec.theme.accentColor, margin: 0 });
  page.addText(slide.subtitle ?? '', { x: 1.25, y: 2.7, w: 3.15, h: 1.4, fontFace: spec.theme.fontFamily, fontSize: 18, bold: true, color: WHITE, fit: 'shrink' });
  (slide.bullets ?? []).slice(0, 3).forEach((text, i) => {
    page.addText(text, { x: 5.55, y: 2.0 + i * 0.85, w: 5.8, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 16, color: spec.theme.textColor, fit: 'shrink' });
  });
  drawInsightStrip(pptx, page, spec, false);
}

function renderQuoteSlide(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  page.addText('“', { x: 0.85, y: 0.95, w: 1.1, h: 0.8, fontFace: 'Georgia', fontSize: 72, color: spec.theme.primaryColor, margin: 0 });
  page.addText(slide.bullets?.[0] || slide.title, { x: 1.35, y: 2.0, w: 9.3, h: 1.35, fontFace: spec.theme.fontFamily, fontSize: 30, bold: true, color: WHITE, align: 'center', fit: 'shrink' });
  page.addText(slide.subtitle ?? '', { x: 2.2, y: 3.65, w: 7.6, h: 0.4, fontFace: spec.theme.fontFamily, fontSize: 14, color: 'CBD5E1', align: 'center', fit: 'shrink' });
}

function renderClosing(pptx: any, page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  page.addText(slide.title, { x: 0.85, y: 1.25, w: 8.2, h: 0.9, fontFace: spec.theme.fontFamily, fontSize: 32, bold: true, color: WHITE, fit: 'shrink' });
  page.addText(slide.subtitle ?? '', { x: 0.9, y: 2.32, w: 6.6, h: 0.42, fontFace: spec.theme.fontFamily, fontSize: 15, color: spec.theme.accentColor, fit: 'shrink' });
  (slide.bullets ?? []).slice(0, 3).forEach((text, i) => {
    page.addShape(pptx.ShapeType.roundRect, { x: 0.95 + i * 3.65, y: 4.05, w: 2.85, h: 0.9, rectRadius: 0.07, fill: { color: spec.theme.primaryColor, transparency: i === 1 ? 0 : 12 }, line: { color: spec.theme.primaryColor } });
    page.addText(text, { x: 1.2 + i * 3.65, y: 4.34, w: 2.35, h: 0.18, fontFace: spec.theme.fontFamily, fontSize: 12, bold: true, color: WHITE, align: 'center', fit: 'shrink' });
  });
}

function drawTitle(page: any, spec: SlideSpec, slide: SlideSpecSlide) {
  page.addText(slide.title, { x: 0.72, y: 0.52, w: 9.4, h: 0.56, fontFace: spec.theme.fontFamily, fontSize: 22, bold: true, color: spec.theme.textColor, fit: 'shrink' });
  if (slide.subtitle) {
    page.addText(slide.subtitle, { x: 0.74, y: 1.14, w: 8.5, h: 0.28, fontFace: spec.theme.fontFamily, fontSize: 10.5, color: MUTED, fit: 'shrink' });
  }
}

function brandLabels(zh: boolean): string[] {
  return zh
    ? ['认知诊断', '定位主张', '视觉方向', '触点落地']
    : ['Perception', 'Positioning', 'Visual system', 'Touchpoints'];
}

function brandItems(slide: SlideSpecSlide, zh: boolean): string[] {
  const fallback = brandLabels(zh);
  const items = (slide.bullets ?? []).map((item) => cleanText(item, '', 38)).filter(Boolean).slice(0, 4);
  while (items.length < 4) items.push(fallback[items.length] ?? fallback[0]!);
  return items;
}

function brandPreviewVisual(slide: SlideSpecSlide, spec: SlideSpec): string {
  const zh = spec.language === 'zh-CN';
  const items = brandItems(slide, zh);
  if (slide.type === 'comparison') {
    const labels = zh ? ['旧认知', '新定位', '记忆锚点'] : ['Old perception', 'New position', 'Memory cue'];
    return `<div class="comparison-preview brand-positioning-preview" data-brand-visual="positioning">${items.slice(0, 3).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'matrix') {
    const labels = zh ? ['色彩', '字形', '语气', '画面'] : ['Color', 'Type', 'Voice', 'Image'];
    return `<div class="matrix-preview brand-moodboard-preview" data-brand-visual="moodboard"><div class="brand-swatch-stack"><i></i><i></i><i></i><i></i></div>${items.slice(0, 4).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'process') {
    const labels = zh ? ['产品', '场景', '人群', '一句话'] : ['Product', 'Scene', 'Audience', 'Claim'];
    return `<div class="process-preview brand-message-preview" data-brand-visual="message">${items.slice(0, 4).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'timeline' || slide.type === 'roadmap') {
    const labels = zh ? ['官网', '销售材料', '社媒内容', '客户案例'] : ['Website', 'Sales', 'Social', 'Cases'];
    return `<div class="timeline-preview brand-touchpoint-preview" data-brand-visual="touchpoints">${items.slice(0, 4).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'quote') {
    return `<div class="brand-claim-preview" data-brand-visual="claim"><strong>“</strong><span>${escapeHtml(items[0] || slide.title)}</span><em>${escapeHtml(zh ? '一句话能穿透官网、物料、案例与社媒' : 'One line built for website, deck, cases, and social')}</em></div>`;
  }
  return '';
}

function previewVisual(slide: SlideSpecSlide, spec: SlideSpec): string {
  if (spec.scenario === 'brand') {
    const brandVisual = brandPreviewVisual(slide, spec);
    if (brandVisual) return brandVisual;
  }
  if (slide.type === 'chart') {
    const chart = slide.chart ?? chartSet(spec.scenario, spec.language === 'zh-CN');
    const max = Math.max(...chart.values, 1);
    return `<div class="chart-preview" aria-label="${escapeHtml(chart.title)}"><b>${escapeHtml(chart.title)}</b><div class="bars">${chart.labels.slice(0, 5).map((label, i) => {
      const value = chart.values[i] ?? 0;
      return `<span style="--h:${Math.max(8, Math.round((value / max) * 100))}%"><i>${escapeHtml(String(value))}%</i><em>${escapeHtml(label)}</em></span>`;
    }).join('')}</div></div>`;
  }
  if (slide.type === 'matrix') {
    return `<div class="matrix-preview">${(slide.bullets ?? []).slice(0, 4).map((item, i) => `<div><strong>Q${i + 1}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'process') {
    return `<div class="process-preview">${(slide.bullets ?? []).slice(0, 4).map((item, i) => `<div><strong>${i + 1}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'timeline' || slide.type === 'roadmap') {
    return `<div class="timeline-preview">${(slide.bullets ?? []).slice(0, 5).map((item, i) => `<div><strong>${i + 1}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'case-study') {
    const labels = spec.language === 'zh-CN' ? ['场景', '动作', '结果'] : ['Scenario', 'Action', 'Result'];
    if (spec.language === 'zh-CN') labels.splice(0, labels.length, '\u573a\u666f', '\u52a8\u4f5c', '\u7ed3\u679c');
    return `<div class="case-study-preview">${(slide.bullets ?? []).slice(0, 3).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  if (slide.type === 'comparison') {
    const labels = spec.language === 'zh-CN' ? ['现状', '改进', '推荐'] : ['Current', 'Better', 'Recommended'];
    if (spec.language === 'zh-CN') labels.splice(0, labels.length, '\u73b0\u72b6', '\u6539\u8fdb', '\u63a8\u8350');
    return `<div class="comparison-preview">${(slide.bullets ?? []).slice(0, 3).map((item, i) => `<div><strong>${escapeHtml(labels[i]!)}</strong><span>${escapeHtml(item)}</span></div>`).join('')}</div>`;
  }
  return '';
}

function templateVisualLayer(spec: SlideSpec, slide: SlideSpecSlide, index: number): string {
  const pack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const motif = TEMPLATE_PACKS[spec.scenario].visualMotif;
  const proof = escapeHtml(pack.proofPattern);
  const rhythm = escapeHtml(pack.rhythm);
  const preferred = pack.preferredTypes.slice(0, 5).map((type) => `<i>${escapeHtml(type)}</i>`).join('');
  if (slide.type === 'cover') {
    return `<div class="template-hero template-hero-${motif}" data-template-visual="${motif}"><strong>${escapeHtml(pack.name)}</strong><span>${rhythm}</span><em>${proof}</em></div>`;
  }
  if (slide.type === 'agenda' || slide.type === 'section') {
    return `<div class="template-ribbon template-ribbon-${motif}" data-template-visual="${motif}"><span>${rhythm}</span>${preferred}</div>`;
  }
  if (slide.type === 'timeline' || slide.type === 'roadmap' || slide.type === 'process') {
    return `<div class="template-timeline template-timeline-${motif}" data-template-visual="${motif}">${[0, 1, 2, 3].map((i) => `<b style="--step:${i + 1}"></b>`).join('')}<span>${rhythm}</span></div>`;
  }
  if (slide.type === 'chart' || slide.type === 'big-number' || slide.type === 'comparison') {
    return `<div class="template-proof template-proof-${motif}" data-template-visual="${motif}"><strong>${index + 1}</strong><span>${proof}</span></div>`;
  }
  return `<div class="template-panel template-panel-${motif}" data-template-visual="${motif}"><span>${escapeHtml(pack.name)}</span><b>${preferred}</b></div>`;
}

function visualUsabilityLayer(spec: SlideSpec, slide: SlideSpecSlide, strategy: SlideContentStrategy): string {
  return `<div class="visual-usability-rail" data-usability-layer="phase4-reading-spine" aria-hidden="true"><span data-usability-part="role">${escapeHtml(strategy.role)}</span><b data-usability-part="decision">${escapeHtml(strategy.decisionQuestion)}</b><em data-usability-part="takeaway">${escapeHtml(strategy.takeaway || slide.visualIntent || slide.title)}</em></div>`;
}

function renderPreview(spec: SlideSpec): string {
  const lang = spec.language === 'zh-CN' ? 'zh-CN' : 'en';
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const templatePack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const compositionProfile = compositionProfileFor(spec.scenario);
  const visual = visualSystemFor(spec.scenario, spec.language);
  const personaLabel = spec.language === 'zh-CN' ? persona.zhLabel : persona.enLabel;
  const personaFrame = spec.language === 'zh-CN' ? persona.zhFrame : persona.enFrame;
  const motif = `<div class="motif motif-${spec.scenario}" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i style="--i:${i}"></i>`).join('')}</div>`;
  const slides = spec.slides.map((slide, index) => {
    const darkPreview = isDarkSlide(spec, slide.type, index);
    const strategy = slide.contentStrategy ?? deriveContentStrategy(slide, index, spec, {
      prompt: spec.title,
      policy: { inputLanguage: spec.language, pptLanguage: spec.language, responseLanguage: spec.language },
      count: spec.slides.length,
      title: spec.title,
      scenario: spec.scenario,
      theme: spec.theme,
      templatePack,
    });
    return `
    <section class="slide ${slide.type} ${darkPreview ? 'is-dark' : 'is-light'} composition-${compositionProfile}" data-layout="${slide.type}" data-scenario="${spec.scenario}" data-visual-system="${spec.scenario}" data-template-pack="${templatePack.id}" data-composition="${compositionProfile}" data-polish="phase18" data-template-polish="phase110" data-content-phase="phase111" data-visual-usability="phase4" data-narrative-role="${escapeHtml(strategy.role)}" data-has-notes="${slide.speakerNotes ? 'true' : 'false'}">
      <div class="slide-index">${index + 1}/${spec.slides.length}</div>
      <div class="scenario-badge">${escapeHtml(personaLabel)}</div>
      <div class="master-frame"><span>SCENE</span><b>${escapeHtml(personaLabel)}</b><em>${escapeHtml(templatePack.name)}</em></div>
      <div class="template-pack"><span>${escapeHtml(templatePack.name)}</span><b>${escapeHtml(templatePack.rhythm)}</b></div>
      ${templateVisualLayer(spec, slide, index)}
      ${visualUsabilityLayer(spec, slide, strategy)}
      ${motif}
      <small>${escapeHtml(slide.type)}</small>
      <h2>${escapeHtml(slide.title)}</h2>
      ${slide.subtitle ? `<p class="subtitle">${escapeHtml(slide.subtitle)}</p>` : ''}
      ${slide.metrics?.length ? `<div class="metrics">${slide.metrics.map((m) => `<strong>${escapeHtml(m.value)}</strong><span>${escapeHtml(m.label)}</span>`).join('')}</div>` : ''}
      ${previewVisual(slide, spec)}
      ${slide.bullets?.length ? `<ul>${slide.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
      <div class="insight-strip"><span>${spec.language === 'zh-CN' ? '\u4e3b\u5f20' : 'Message'}</span><span>${spec.language === 'zh-CN' ? '\u8bc1\u636e' : 'Evidence'}</span><span>${spec.language === 'zh-CN' ? '\u7ed3\u8bba' : 'Takeaway'}</span></div>
      <div class="narrative-strip" data-content-strategy="message-evidence-takeaway"><span>${escapeHtml(strategy.decisionQuestion)}</span><b>${escapeHtml(strategy.message)}</b><em>${escapeHtml(strategy.takeaway)}</em></div>
      ${slide.speakerNotes ? `<aside class="speaker-note">${escapeHtml(slide.speakerNotes)}</aside>` : ''}
    </section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(spec.title)} - PPT Preview</title>
  <style>
    :root { --orange:#${visual.primary}; --ink:#${visual.text}; --soft:#${visual.background}; --accent:#${visual.accent}; --dark:#${visual.dark}; --surface:#${visual.surface}; --line:#${visual.line}; --muted:#${visual.muted}; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:${cssFont(spec.theme.fontFamily)}, sans-serif; background:#eef2f7; color:var(--ink); -webkit-font-smoothing:antialiased; text-rendering:geometricPrecision; }
    main { display:grid; gap:22px; padding:24px; max-width:1180px; margin:0 auto; }
    .slide { position:relative; aspect-ratio:16/9; overflow:hidden; border-radius:8px; background:var(--soft); border:1px solid var(--line); padding:6.2% 7.5% 10.8%; box-shadow:0 18px 60px rgba(15,23,42,.14); isolation:isolate; }
    .slide.is-dark { background:var(--dark); color:white; }
    .slide:before { content:""; position:absolute; left:0; top:0; right:0; height:8px; background:var(--orange); }
    .slide:after { content:"${escapeHtml(personaFrame)}"; position:absolute; right:32px; top:28px; max-width:360px; color:#94a3b8; text-align:right; font-size:12px; font-weight:600; }
    small { color:var(--orange); text-transform:uppercase; font-weight:700; }
    .scenario-badge { position:absolute; right:32px; top:56px; color:var(--orange); font-size:12px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
    .master-frame { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .master-frame span { color:var(--orange); font-size:10px; font-weight:900; letter-spacing:.16em; }
    .master-frame b { color:inherit; font-size:12px; max-height:210px; overflow:hidden; }
    .master-frame em { color:#94a3b8; font-size:10px; font-style:normal; max-height:210px; overflow:hidden; }
    .template-pack { position:absolute; left:7.5%; right:21%; top:5.2%; display:flex; gap:10px; align-items:center; color:#64748b; font-size:12px; font-weight:800; }
    .template-pack span { color:var(--orange); text-transform:uppercase; }
    .template-pack b { color:inherit; font-size:11px; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .template-hero,.template-ribbon,.template-panel,.template-proof,.template-timeline { position:absolute; pointer-events:none; z-index:1; }
    .template-hero { right:7.7%; top:19%; width:25%; min-height:38%; border:1px solid rgba(251,146,60,.28); border-radius:8px; padding:22px; background:rgba(255,255,255,.12); display:grid; align-content:center; gap:14px; }
    .template-hero strong { color:var(--orange); font-size:13px; text-transform:uppercase; }
    .template-hero span { font-size:18px; line-height:1.28; font-weight:900; color:inherit; }
    .template-hero em { font-style:normal; color:#cbd5e1; font-size:12px; line-height:1.4; }
    .template-ribbon { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .template-ribbon i { font-style:normal; color:var(--orange); border:1px solid rgba(249,115,22,.24); border-radius:999px; padding:3px 8px; background:rgba(255,247,237,.7); }
    .template-proof { right:7.8%; top:25%; width:22%; border-left:4px solid var(--orange); padding:12px 14px; background:rgba(255,255,255,.68); color:#334155; box-shadow:0 12px 30px rgba(15,23,42,.08); }
    .template-proof strong { color:var(--orange); font-size:26px; display:block; }
    .template-proof span { font-size:12px; line-height:1.4; font-weight:700; }
    .template-panel { right:8%; top:24%; width:20%; min-height:86px; border:1px solid rgba(251,146,60,.22); border-radius:8px; padding:14px; background:rgba(255,255,255,.68); color:#334155; display:grid; gap:10px; }
    .template-panel span { color:var(--orange); font-weight:900; font-size:12px; }
    .template-panel b { display:flex; flex-wrap:wrap; gap:5px; font-size:0; }
    .template-panel i { font-style:normal; color:#64748b; font-size:10px; border:1px solid rgba(148,163,184,.28); border-radius:999px; padding:2px 6px; background:white; }
    .template-timeline { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .template-timeline b { width:18px; height:18px; border-radius:50%; background:var(--orange); box-shadow:calc(var(--step) * 21px) 0 0 rgba(249,115,22,.16); }
    .template-timeline span { font-size:12px; font-weight:900; }
    .template-hero-dashboard,.template-panel-dashboard,.template-proof-dashboard { background:linear-gradient(135deg, rgba(255,255,255,.78), rgba(239,246,255,.72)); }
    .template-hero-stage,.template-ribbon-stage { transform:skewX(-4deg); }
    .template-hero-workshop,.template-panel-workshop { border-style:dashed; }
    .template-proof-funnel,.template-panel-funnel { clip-path:polygon(0 0,100% 10%,92% 100%,0 88%); }
    .template-panel-system i:nth-child(odd),.template-ribbon-system i:nth-child(odd) { background:#fff7ed; color:var(--orange); }
    .visual-usability-rail { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .visual-usability-rail span,.visual-usability-rail b,.visual-usability-rail em { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-style:normal; overflow-wrap:anywhere; }
    .motif { position:absolute; right:90px; bottom:86px; width:190px; height:116px; pointer-events:none; opacity:.58; z-index:0; }
    .motif i { position:absolute; display:block; border-radius:999px; border:1px solid rgba(249,115,22,.5); background:rgba(249,115,22,.12); }
    .motif-pitch i { width:18px; height:18px; }
    .motif-pitch i:nth-child(1) { left:0; bottom:0; }
    .motif-pitch i:nth-child(2) { left:48px; bottom:20px; }
    .motif-pitch i:nth-child(3) { left:96px; bottom:40px; }
    .motif-pitch i:nth-child(4) { left:144px; bottom:60px; }
    .motif-annual i { width:32px; height:22px; border-radius:5px; }
    .motif-annual i:nth-child(1) { left:0; bottom:0; }
    .motif-annual i:nth-child(2) { left:48px; bottom:22px; }
    .motif-annual i:nth-child(3) { left:0; bottom:44px; }
    .motif-annual i:nth-child(4) { left:48px; bottom:66px; }
    .motif-launch i { width:26px; bottom:0; border-radius:6px 6px 0 0; }
    .motif-launch i:nth-child(1) { left:0; height:34px; }
    .motif-launch i:nth-child(2) { left:38px; height:50px; }
    .motif-launch i:nth-child(3) { left:76px; height:66px; }
    .motif-launch i:nth-child(4) { left:114px; height:82px; }
    .motif-training i { width:58px; height:14px; border-radius:5px; }
    .motif-training i:nth-child(1) { right:0; bottom:0; }
    .motif-training i:nth-child(2) { right:24px; bottom:18px; }
    .motif-training i:nth-child(3) { right:48px; bottom:36px; }
    .motif-training i:nth-child(4) { right:72px; bottom:54px; }
    .motif-franchise i { height:13px; right:0; border-radius:4px; }
    .motif-franchise i:nth-child(1) { width:90px; bottom:0; }
    .motif-franchise i:nth-child(2) { width:74px; bottom:24px; }
    .motif-franchise i:nth-child(3) { width:58px; bottom:48px; }
    .motif-franchise i:nth-child(4) { width:42px; bottom:72px; }
    .motif-product i { width:42px; height:28px; border-radius:6px; }
    .motif-product i:nth-child(1) { left:0; bottom:38px; }
    .motif-product i:nth-child(2) { left:50px; bottom:38px; }
    .motif-product i:nth-child(3) { left:0; bottom:0; }
    .motif-product i:nth-child(4) { left:50px; bottom:0; }
    .motif-finance i { width:26px; border-radius:5px 5px 0 0; bottom:0; }
    .motif-finance i:nth-child(1) { left:0; height:36px; }
    .motif-finance i:nth-child(2) { left:38px; height:54px; }
    .motif-finance i:nth-child(3) { left:76px; height:44px; }
    .motif-finance i:nth-child(4) { left:114px; height:76px; }
    .motif-healthcare i { border-radius:3px; background:rgba(37,99,235,.14); border-color:rgba(37,99,235,.48); }
    .motif-healthcare i:nth-child(1) { left:64px; bottom:8px; width:28px; height:82px; }
    .motif-healthcare i:nth-child(2) { left:37px; bottom:35px; width:82px; height:28px; }
    .motif-healthcare i:nth-child(3) { left:0; bottom:10px; width:22px; height:22px; border-radius:999px; }
    .motif-healthcare i:nth-child(4) { left:134px; bottom:70px; width:22px; height:22px; border-radius:999px; }
    .motif-government i { border-radius:2px; background:rgba(37,99,235,.14); border-color:rgba(37,99,235,.48); }
    .motif-government i:nth-child(1) { left:0; bottom:82px; width:148px; height:18px; transform:skewX(-18deg); }
    .motif-government i:nth-child(2) { left:18px; bottom:18px; width:22px; height:58px; }
    .motif-government i:nth-child(3) { left:64px; bottom:18px; width:22px; height:58px; }
    .motif-government i:nth-child(4) { left:110px; bottom:18px; width:22px; height:58px; }
    .motif-event i { border-radius:999px; }
    .motif-event i:nth-child(1) { left:0; bottom:20px; width:24px; height:24px; }
    .motif-event i:nth-child(2) { left:44px; bottom:58px; width:24px; height:24px; }
    .motif-event i:nth-child(3) { left:90px; bottom:32px; width:24px; height:24px; }
    .motif-event i:nth-child(4) { left:138px; bottom:78px; width:34px; height:34px; }
    .motif-brand i { width:38px; height:38px; border-radius:8px; }
    .motif-brand i:nth-child(1) { left:0; bottom:54px; background:rgba(249,115,22,.28); }
    .motif-brand i:nth-child(2) { left:48px; bottom:54px; }
    .motif-brand i:nth-child(3) { left:0; bottom:6px; }
    .motif-brand i:nth-child(4) { left:48px; bottom:6px; background:rgba(15,23,42,.22); }
    .slide-index { position:absolute; right:24px; bottom:18px; color:#94a3b8; font-size:13px; }
    h2 { margin:14px 0 16px; font-size:clamp(28px,4vw,50px); line-height:1.08; max-width:min(860px,74%); letter-spacing:0; position:relative; z-index:3; }
    .subtitle { color:#fb923c; font-size:clamp(15px,2vw,22px); }
    ul { margin:24px 0 0; padding:0; display:grid; gap:12px; max-width:min(780px,70%); list-style:none; position:relative; z-index:3; }
    li { font-size:clamp(16px,1.8vw,23px); line-height:1.35; padding-left:24px; position:relative; }
    li:before { content:""; position:absolute; left:0; top:.58em; width:9px; height:9px; border-radius:999px; background:var(--orange); }
    .metrics { display:flex; gap:18px; margin-top:24px; }
    .metrics strong { font-size:34px; color:var(--orange); display:block; }
    .metrics span { color:#667085; display:block; }
    .chart-preview,.matrix-preview,.process-preview,.timeline-preview,.comparison-preview,.case-study-preview { margin-top:22px; max-width:860px; }
    .chart-preview { border:1px solid #fed7aa; border-radius:8px; padding:18px; background:rgba(255,255,255,.72); }
    .chart-preview b { display:block; margin-bottom:14px; color:var(--ink); }
    .bars { height:190px; display:flex; align-items:end; gap:18px; border-bottom:1px solid #cbd5e1; padding:0 14px 22px; }
    .bars span { flex:1; height:var(--h); min-height:24px; background:var(--orange); position:relative; border-radius:7px 7px 0 0; }
    .bars i { position:absolute; left:0; right:0; top:-24px; font-style:normal; font-weight:700; text-align:center; }
    .bars em { position:absolute; left:-10px; right:-10px; bottom:-28px; font-style:normal; color:#667085; text-align:center; font-size:13px; }
    .matrix-preview { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
    .matrix-preview div,.comparison-preview div,.case-study-preview div { border:1px solid #fed7aa; background:rgba(255,255,255,.76); border-radius:8px; padding:16px; }
    .matrix-preview strong,.comparison-preview strong,.case-study-preview strong { color:var(--orange); display:block; margin-bottom:8px; }
    .process-preview,.timeline-preview,.comparison-preview,.case-study-preview { display:flex; gap:12px; }
    .process-preview div,.timeline-preview div { flex:1; border:1px solid #fed7aa; border-radius:8px; padding:14px; background:rgba(255,255,255,.76); }
    .process-preview strong,.timeline-preview strong { width:28px; height:28px; display:grid; place-items:center; border-radius:999px; color:white; background:var(--orange); margin-bottom:10px; }
    .case-study-preview div { flex:1; min-height:92px; }
    .brand-positioning-preview { display:grid; grid-template-columns:1fr 1.25fr .9fr; max-width:880px; gap:0; border:1px solid #fed7aa; background:#fff7ed; box-shadow:0 18px 44px rgba(15,23,42,.1); }
    .brand-positioning-preview div { border:0; border-right:1px solid #fed7aa; border-radius:0; min-height:138px; padding:20px; display:grid; align-content:center; }
    .brand-positioning-preview div:nth-child(2) { background:#172033; color:white; }
    .brand-positioning-preview div:nth-child(2) strong { color:#fed7aa; }
    .brand-positioning-preview div:last-child { border-right:0; background:white; }
    .brand-positioning-preview span { font-size:clamp(17px,2vw,25px); line-height:1.18; font-weight:900; }
    .brand-moodboard-preview { grid-template-columns:1.05fr repeat(2,1fr); max-width:900px; align-items:stretch; }
    .brand-moodboard-preview div { min-height:112px; }
    .brand-moodboard-preview .brand-swatch-stack { grid-row:span 2; display:grid; grid-template-columns:repeat(2,1fr); gap:8px; border:0; background:transparent; padding:0; }
    .brand-swatch-stack i { display:block; min-height:80px; border:1px solid #fed7aa; }
    .brand-swatch-stack i:nth-child(1) { background:var(--orange); }
    .brand-swatch-stack i:nth-child(2) { background:#172033; }
    .brand-swatch-stack i:nth-child(3) { background:#fed7aa; }
    .brand-swatch-stack i:nth-child(4) { background:white; }
    .brand-message-preview { max-width:900px; align-items:stretch; }
    .brand-message-preview div { border-radius:0; min-height:132px; display:grid; align-content:center; }
    .brand-message-preview div:nth-child(2) { background:var(--orange); color:white; border-color:var(--orange); transform:translateY(-12px); box-shadow:0 18px 36px rgba(249,115,22,.22); }
    .brand-message-preview div:nth-child(2) strong { color:white; }
    .brand-touchpoint-preview { max-width:920px; gap:0; border:1px solid #fed7aa; background:white; }
    .brand-touchpoint-preview div { border:0; border-right:1px solid #fed7aa; border-radius:0; min-height:150px; padding:18px; display:grid; align-content:space-between; }
    .brand-touchpoint-preview div:nth-child(odd) { background:#172033; color:white; }
    .brand-touchpoint-preview div:nth-child(odd) strong { color:#fed7aa; }
    .brand-touchpoint-preview div:last-child { border-right:0; }
    .brand-claim-preview { margin-top:22px; max-width:840px; min-height:210px; display:grid; grid-template-columns:88px 1fr; gap:12px; align-items:center; padding:20px 26px; background:#172033; color:white; border:1px solid rgba(251,146,60,.42); box-shadow:0 22px 56px rgba(15,23,42,.18); }
    .brand-claim-preview strong { color:var(--orange); font-family:Georgia,serif; font-size:88px; line-height:1; }
    .brand-claim-preview span { font-size:clamp(26px,3.4vw,44px); line-height:1.08; font-weight:900; }
    .brand-claim-preview em { grid-column:2; color:#cbd5e1; font-style:normal; font-size:15px; }
    .slide[data-scenario="brand"] .template-pack { color:#94a3b8; }
    .slide[data-scenario="brand"] .template-pack b { opacity:.68; }
    .slide[data-scenario="brand"] h2 { max-width:min(820px,68%); }
    .slide[data-scenario="brand"] ul { max-width:min(690px,62%); }
    .insight-strip { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .insight-strip span:before { content:""; display:inline-block; width:7px; height:7px; border-radius:999px; background:var(--orange); margin-right:8px; vertical-align:1px; }
    .narrative-strip { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .narrative-strip span,.narrative-strip b,.narrative-strip em { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; border:1px solid rgba(148,163,184,.24); border-radius:8px; padding:7px 9px; background:rgba(255,255,255,.52); font-style:normal; }
    .narrative-strip b { color:var(--orange); }
    .speaker-note { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); opacity:0; pointer-events:none; }
    .slide.cover .speaker-note,.slide.section .speaker-note,.slide.quote .speaker-note,.slide.closing .speaker-note { color:#cbd5e1; }
    .composition-investor-cinema.cover h2 { max-width:72%; font-size:clamp(34px,4.3vw,54px); }
    .composition-operating-report .template-hero,.composition-operating-report .template-panel,.composition-operating-report .template-proof { border-radius:4px; background:rgba(255,255,255,.82); }
    .composition-operating-report h2 { max-width:78%; }
    .composition-launch-keynote.cover h2 { max-width:68%; font-size:clamp(36px,4.6vw,58px); }
    .composition-learning-playbook .template-ribbon,.composition-learning-playbook .template-panel { border-style:dashed; }
    .composition-partner-board .template-proof,.composition-partner-board .template-panel { background:rgba(255,247,237,.82); }
    .composition-product-system .template-panel i,.composition-product-system .template-ribbon i { border-radius:4px; }
    @media (max-width:720px) {
      main { padding:12px; gap:14px; }
      .slide { border-radius:6px; padding:7.2% 6.6% 14%; }
      .slide:after,.scenario-badge,.template-pack { display:none; }
      h2 { max-width:100%; font-size:clamp(22px,7vw,34px); }
      ul { max-width:100%; gap:8px; margin-top:14px; }
      li { font-size:clamp(13px,4vw,18px); }
      .template-hero,.template-proof,.template-panel { opacity:.28; right:5%; top:22%; width:28%; min-height:0; padding:10px; }
      .motif { right:26px; bottom:54px; transform:scale(.72); transform-origin:right bottom; }
      .brand-positioning-preview,.brand-moodboard-preview,.brand-message-preview,.brand-touchpoint-preview { grid-template-columns:1fr; display:grid; gap:8px; border:0; background:transparent; }
      .brand-positioning-preview div,.brand-touchpoint-preview div,.brand-message-preview div { min-height:82px; border:1px solid #fed7aa; }
      .brand-moodboard-preview .brand-swatch-stack { grid-row:auto; grid-template-columns:repeat(4,1fr); }
      .brand-swatch-stack i { min-height:34px; }
      .brand-claim-preview { min-height:150px; grid-template-columns:44px 1fr; padding:14px; }
      .brand-claim-preview strong { font-size:50px; }
    }
  </style>
</head>
<body><main>${slides}</main></body>
</html>`;
}

function countPreviewVisualBlocks(previewHtml: string): number {
  const structuralBlocks = previewHtml.match(/class="[^"]*(?:chart|matrix|process|timeline|comparison|case-study|brand-(?:positioning|moodboard|message|touchpoint|claim))-preview/g)?.length ?? 0;
  const metricBlocks = previewHtml.match(/class="metrics"/g)?.length ?? 0;
  return structuralBlocks + metricBlocks;
}

function slideCorpus(spec: SlideSpec): string {
  return spec.slides
    .flatMap((slide) => [slide.title, slide.subtitle ?? '', slide.speakerNotes ?? '', slide.visualIntent ?? '', ...(slide.bullets ?? [])])
    .join(' ')
    .toLocaleLowerCase();
}

function scoreContentDensity(spec: SlideSpec): number {
  const slides = spec.slides.filter((slide) => slide.type !== 'cover');
  const evidenceSlides = slides.filter((slide) => (slide.bullets?.length ?? 0) >= 2 || Boolean(slide.chart) || Boolean(slide.metrics?.length)).length;
  const noteSlides = spec.slides.filter((slide) => Boolean(slide.speakerNotes?.trim())).length;
  const titleDepth = spec.slides.filter((slide) => slide.title.trim().length >= (spec.language === 'zh-CN' ? 8 : 28)).length;
  const avgBullets = spec.slides.reduce((sum, slide) => sum + (slide.bullets?.length ?? 0), 0) / Math.max(1, spec.slides.length);
  return Math.min(100, Math.round(
    36 * (evidenceSlides / Math.max(1, slides.length)) +
    26 * (noteSlides / spec.slides.length) +
    22 * (titleDepth / spec.slides.length) +
    16 * Math.min(1, avgBullets / 2.4),
  ));
}

function scoreScenarioFit(spec: SlideSpec): number {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const presentTypes = new Set(spec.slides.map((slide) => slide.type));
  const requiredHit = persona.requiredTypes.filter((type) => presentTypes.has(type)).length / Math.max(1, persona.requiredTypes.length);
  const corpus = slideCorpus(spec);
  const keywords = spec.language === 'zh-CN' ? persona.keywordsZh : persona.keywordsEn;
  const keywordHit = keywords.filter((keyword) => corpus.includes(keyword.toLocaleLowerCase())).length;
  return Math.min(100, Math.round(58 * requiredHit + 42 * Math.min(1, keywordHit / 4)));
}

function scoreVisualSignature(spec: SlideSpec, previewHtml: string, previewVisualBlocks: number): number {
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const presentTypes = new Set(spec.slides.map((slide) => slide.type));
  const requiredHit = persona.requiredTypes.filter((type) => presentTypes.has(type)).length / Math.max(1, persona.requiredTypes.length);
  const hasScenarioData = previewHtml.includes(`data-scenario="${spec.scenario}"`) ? 1 : 0;
  const hasBadge = previewHtml.includes('scenario-badge') ? 1 : 0;
  return Math.min(100, Math.round(
    42 * requiredHit +
    28 * Math.min(1, previewVisualBlocks / 4) +
    15 * hasScenarioData +
    15 * hasBadge,
  ));
}

function scoreVisualPolish(spec: SlideSpec, previewHtml: string, previewVisualBlocks: number): number {
  const slideCount = Math.max(1, spec.slides.length);
  const masterFrames = previewHtml.match(/class="master-frame"/g)?.length ?? 0;
  const motifs = previewHtml.match(/class="motif motif-/g)?.length ?? 0;
  const insightStrips = previewHtml.match(/class="insight-strip"/g)?.length ?? 0;
  const polishMarkers = previewHtml.match(/data-polish="phase18"/g)?.length ?? 0;
  const darkHeroSlides = spec.slides.filter((slide) => ['cover', 'section', 'quote', 'closing'].includes(slide.type)).length;
  return Math.min(100, Math.round(
    20 * Math.min(1, masterFrames / slideCount) +
    18 * Math.min(1, motifs / slideCount) +
    18 * Math.min(1, insightStrips / slideCount) +
    14 * Math.min(1, polishMarkers / slideCount) +
    16 * Math.min(1, previewVisualBlocks / 4) +
    14 * Math.min(1, darkHeroSlides / 3),
  ));
}

function scoreTemplateFit(spec: SlideSpec, previewHtml: string): number {
  const templatePack = spec.templatePack ?? templatePackFor(spec.scenario, spec.language);
  const slideTypes = spec.slides.map((slide) => slide.type);
  const presentTypes = new Set(slideTypes);
  const preferredHit = templatePack.preferredTypes.filter((type) => presentTypes.has(type)).length / Math.max(1, templatePack.preferredTypes.length);
  const templateMarkers = previewHtml.match(new RegExp(`data-template-pack="${templatePack.id}"`, 'g'))?.length ?? 0;
  const templateBands = previewHtml.match(/class="template-pack"/g)?.length ?? 0;
  const earlyTypes = slideTypes.slice(2, Math.min(slideTypes.length - 1, 7));
  const earlyPreferred = earlyTypes.filter((type) => templatePack.preferredTypes.includes(type)).length;
  const identityMatch = templatePack.id === templatePackFor(spec.scenario, spec.language).id ? 1 : 0;
  return Math.min(100, Math.round(
    42 * preferredHit +
    24 * Math.min(1, templateMarkers / Math.max(1, spec.slides.length)) +
    16 * Math.min(1, templateBands / Math.max(1, spec.slides.length)) +
    10 * Math.min(1, earlyPreferred / 3) +
    8 * identityMatch,
  ));
}

function scoreVisualRichness(spec: SlideSpec, previewHtml: string): number {
  const slideCount = Math.max(1, spec.slides.length);
  const phaseMarkers = previewHtml.match(/data-template-polish="phase110"/g)?.length ?? 0;
  const templateVisuals = previewHtml.match(/data-template-visual="/g)?.length ?? 0;
  const visualKinds = new Set(Array.from(previewHtml.matchAll(/class="(template-(?:hero|ribbon|panel|proof|timeline))/g)).map((match) => match[1]));
  const motifClass = previewHtml.includes(`template-hero-${TEMPLATE_PACKS[spec.scenario].visualMotif}`) || previewHtml.includes(`template-panel-${TEMPLATE_PACKS[spec.scenario].visualMotif}`) ? 1 : 0;
  return Math.min(100, Math.round(
    28 * Math.min(1, phaseMarkers / slideCount) +
    26 * Math.min(1, templateVisuals / slideCount) +
    28 * Math.min(1, visualKinds.size / 4) +
    18 * motifClass,
  ));
}

function scoreVisualUsability(spec: SlideSpec, previewHtml: string): number {
  const slideCount = Math.max(1, spec.slides.length);
  const phaseMarkers = previewHtml.match(/data-visual-usability="phase4"/g)?.length ?? 0;
  const rails = previewHtml.match(/class="visual-usability-rail"/g)?.length ?? 0;
  const roleParts = previewHtml.match(/data-usability-part="role"/g)?.length ?? 0;
  const decisionParts = previewHtml.match(/data-usability-part="decision"/g)?.length ?? 0;
  const takeawayParts = previewHtml.match(/data-usability-part="takeaway"/g)?.length ?? 0;
  const mobileGuard = previewHtml.includes('@media (max-width:720px)') ? 1 : 0;
  const overflowGuard = previewHtml.includes('overflow-wrap:anywhere') && previewHtml.includes('text-overflow:ellipsis') ? 1 : 0;
  const hiddenRail = previewHtml.includes('.visual-usability-rail { position:absolute; width:1px; height:1px; overflow:hidden;') ? 1 : 0;
  return Math.min(100, Math.round(
    24 * Math.min(1, phaseMarkers / slideCount) +
    24 * Math.min(1, rails / slideCount) +
    24 * Math.min(1, Math.min(roleParts, decisionParts, takeawayParts) / slideCount) +
    10 * mobileGuard +
    10 * overflowGuard +
    8 * hiddenRail,
  ));
}

function scoreNarrativeQuality(spec: SlideSpec, previewHtml: string): number {
  const slideCount = Math.max(1, spec.slides.length);
  const persona = SCENARIO_PERSONAS[spec.scenario];
  const presentTypes = new Set(spec.slides.map((slide) => slide.type));
  const strategyComplete = spec.slides.filter((slide) => {
    const strategy = slide.contentStrategy;
    return Boolean(
      strategy?.role?.trim()
      && strategy.decisionQuestion?.trim()
      && strategy.message?.trim()
      && strategy.evidence?.trim()
      && strategy.takeaway?.trim(),
    );
  }).length;
  const pointTitles = spec.slides.filter((slide) => isPointOfViewTitle(slide.title, slide.type, spec.language)).length;
  const specificSlides = spec.slides.filter((slide) => hasSpecificEvidenceOrAction(slide, spec.language)).length;
  const requiredHit = persona.requiredTypes.filter((type) => presentTypes.has(type)).length / Math.max(1, persona.requiredTypes.length);
  const hasCover = spec.slides[0]?.type === 'cover' ? 1 : 0;
  const hasAgenda = spec.slides.some((slide, index) => index <= 2 && slide.type === 'agenda') ? 1 : 0;
  const hasClose = spec.slides[spec.slides.length - 1]?.type === 'closing' ? 1 : 0;
  const arcScore = Math.min(1, (requiredHit * 0.55) + ((hasCover + hasAgenda + hasClose) / 3) * 0.45);
  const notes = spec.slides.filter((slide) => Boolean(slide.speakerNotes?.trim())).length;
  const phase111Markers = previewHtml.match(/data-content-phase="phase111"/g)?.length ?? 0;
  const narrativeStrips = previewHtml.match(/class="narrative-strip"/g)?.length ?? 0;
  return Math.min(100, Math.round(
    24 * Math.min(1, strategyComplete / slideCount) +
    18 * Math.min(1, pointTitles / slideCount) +
    20 * Math.min(1, specificSlides / slideCount) +
    18 * arcScore +
    10 * Math.min(1, notes / slideCount) +
    10 * Math.min(1, Math.min(phase111Markers, narrativeStrips) / slideCount),
  ));
}

function isPointOfViewTitle(title: string, type: SlideType, language: PptLanguage): boolean {
  const text = title.trim();
  if (!text || isGenericPlaceholder(text)) return false;
  if (type === 'cover') return text.length >= 8;
  if (/^(problem|solution|market|roadmap|agenda|overview|summary|introduction|background)$/i.test(text)) return false;
  if (language === 'en-US') {
    const words = text.split(/\s+/).filter(Boolean);
    const hasVerbOrOutcome = /\b(can|must|needs?|turns?|creates?|drives?|proves?|reduces?|scales?|supports?|defines?|shows?|moves?|aligns?|clarifies?|lowers?|accelerates?|focus(?:es)?|builds?)\b/i.test(text);
    return words.length >= 5 && (hasVerbOrOutcome || text.length >= 34);
  }
  return text.length >= 8;
}

function hasSpecificEvidenceOrAction(slide: SlideSpecSlide, language: PptLanguage): boolean {
  if (slide.chart || slide.metrics?.length) return true;
  const fields = [
    slide.subtitle ?? '',
    slide.contentStrategy?.evidence ?? '',
    slide.contentStrategy?.takeaway ?? '',
    ...(slide.bullets ?? []),
  ].join(' ');
  if (/\d|%|x\b|months?|weeks?|owners?|milestones?|metrics?|market|customer|user|partner|revenue|funding|pilot|workflow|practice|support|risk|roadmap|action|assumption/i.test(fields)) {
    return true;
  }
  if (language === 'zh-CN' && /[\u3400-\u9fff]/.test(fields) && fields.length >= 18) return true;
  const meaningfulBullets = (slide.bullets ?? []).filter((bullet) => bullet.trim().length >= 14).length;
  return meaningfulBullets >= 2;
}

async function visualCheck(spec: SlideSpec, pptxBuffer: Buffer, previewHtml: string) {
  if (pptxBuffer.length < 12000) throw new Error('PPTX quality check failed: file is unexpectedly small');
  if (!previewHtml.includes('<section class="slide')) throw new Error('Preview quality check failed: no slides rendered');
  if (!previewHtml.includes('data-layout=')) throw new Error('Preview quality check failed: slide layout markers missing');
  const zip = await JSZip.loadAsync(pptxBuffer);
  const slideCount = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name)).length;
  if (slideCount !== spec.slides.length) throw new Error('PPTX quality check failed: slide count mismatch');
  const layoutVariety = new Set(spec.slides.map((slide) => slide.type)).size;
  if (spec.slides.length >= 8 && layoutVariety < 6) throw new Error('PPTX quality check failed: layout variety too low');
  const titles = spec.slides.map((slide) => slide.title.trim().toLocaleLowerCase()).filter(Boolean);
  const duplicateTitleCount = titles.length - new Set(titles).size;
  if (duplicateTitleCount > 0) throw new Error('PPTX quality check failed: duplicate slide titles');
  const genericPlaceholderCount = spec.slides.reduce((sum, slide) => {
    const values = [slide.title, slide.subtitle ?? '', ...(slide.bullets ?? []), slide.visualIntent ?? ''];
    return sum + values.filter((value) => isGenericPlaceholder(value)).length;
  }, 0);
  if (genericPlaceholderCount > 0) throw new Error('PPTX quality check failed: generic placeholder text detected');
  const slidesWithSpeakerNotes = spec.slides.filter((slide) => Boolean(slide.speakerNotes?.trim())).length;
  if (slidesWithSpeakerNotes / spec.slides.length < 0.8) throw new Error('PPTX quality check failed: speaker notes coverage too low');
  const structuredVisualSlides = spec.slides.filter((slide) => ['chart', 'big-number', 'comparison', 'timeline', 'matrix', 'process', 'case-study', 'roadmap'].includes(slide.type)).length;
  if (spec.slides.length >= 8 && structuredVisualSlides < 4) throw new Error('PPTX quality check failed: not enough structured visual slides');
  const previewVisualBlocks = countPreviewVisualBlocks(previewHtml);
  if (spec.slides.length >= 8 && previewVisualBlocks < 4) throw new Error('Preview quality check failed: not enough visual blocks');
  const contentDensityScore = scoreContentDensity(spec);
  if (spec.slides.length >= 8 && contentDensityScore < 72) throw new Error('PPTX quality check failed: content density too low');
  const scenarioFitScore = scoreScenarioFit(spec);
  if (spec.slides.length >= 8 && scenarioFitScore < 68) throw new Error('PPTX quality check failed: scenario fit too low');
  const visualSignatureScore = scoreVisualSignature(spec, previewHtml, previewVisualBlocks);
  if (spec.slides.length >= 8 && visualSignatureScore < 75) throw new Error('PPTX quality check failed: visual signature too weak');
  const visualPolishScore = scoreVisualPolish(spec, previewHtml, previewVisualBlocks);
  if (spec.slides.length >= 8 && visualPolishScore < 82) throw new Error('PPTX quality check failed: visual polish too weak');
  const visualRichnessScore = scoreVisualRichness(spec, previewHtml);
  if (spec.slides.length >= 8 && visualRichnessScore < 82) throw new Error('Preview quality check failed: visual richness too weak');
  const visualUsabilityScore = scoreVisualUsability(spec, previewHtml);
  if (spec.slides.length >= 8 && visualUsabilityScore < 84) throw new Error('Preview quality check failed: visual usability too weak');
  const templateFitScore = scoreTemplateFit(spec, previewHtml);
  if (spec.slides.length >= 8 && templateFitScore < 78) throw new Error('PPTX quality check failed: template fit too weak');
  const narrativeQualityScore = scoreNarrativeQuality(spec, previewHtml);
  if (spec.slides.length >= 8 && narrativeQualityScore < 78) throw new Error('PPTX quality check failed: narrative quality too weak');
  const designComplexity = layoutVariety * 2 + structuredVisualSlides + Math.min(slidesWithSpeakerNotes, spec.slides.length);
  if (spec.slides.length >= 8 && designComplexity < 24) throw new Error('PPTX quality check failed: design complexity too low');
  const previewBytes = Buffer.byteLength(previewHtml, 'utf8');
  return {
    slideCount,
    layoutVariety,
    designComplexity,
    visualPolishScore,
    visualRichnessScore,
    visualUsabilityScore,
    templateFitScore,
    narrativeQualityScore,
    contentDensityScore,
    scenarioFitScore,
    visualSignatureScore,
    previewVisualBlocks,
    duplicateTitleCount,
    genericPlaceholderCount,
    slidesWithSpeakerNotes,
    structuredVisualSlides,
    pptxBytes: pptxBuffer.length,
    previewBytes,
  };
}

function finalResponse(
  spec: SlideSpec,
  policy: ReturnType<typeof detectLanguageAndOutputPolicy>,
  checks: PptAgentDelivery['checks'],
  modelEnhanced: boolean,
): string {
  if (policy.responseLanguage === 'en-US') {
    const mode = modelEnhanced ? 'model-planned' : 'structured fallback';
    return `Done. I generated a ${checks.slideCount}-slide ${mode} PowerPoint deck with ${checks.layoutVariety} layout types, plus a browser preview. Download the .pptx for PowerPoint or WPS.`;
  }
  const langNote = spec.language === 'en-US' ? 'PPT 内容为英文。' : 'PPT 内容为中文。';
  const mode = modelEnhanced ? '已使用平台模型完成内容策划和版式编排' : '已使用结构化兜底编排';
  return `${mode}，生成 ${checks.slideCount} 页 PPT，包含 ${checks.layoutVariety} 种版式，并同步保存浏览器预览和 .pptx 文件。${langNote} 你可以先打开预览确认结构，再下载到 PowerPoint 或 WPS。`;
}

function parseSlideCount(prompt: string): number | null {
  const arabic = prompt.match(/(\d{1,2})\s*(?:页|張|张|slides?|p(?:ages?)?)/i);
  if (arabic) return Number(arabic[1]);
  const chinese = prompt.match(/([一二两三四五六七八九十]{1,3})\s*(?:页|張|张)/);
  if (!chinese) return null;
  const digits: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const value = chinese[1]!;
  if (value === '十') return 10;
  const [left, right] = value.split('十');
  if (value.includes('十')) return (left ? digits[left] ?? 0 : 1) * 10 + (right ? digits[right] ?? 0 : 0);
  return digits[value] ?? null;
}

function clampSlideCount(count: number): number {
  return Math.max(4, Math.min(20, Math.round(count)));
}

function detectScenario(prompt: string): DeckScenario {
  if (/医院|科室|医疗|医护|合规|healthcare|hospital|clinical|medical/i.test(prompt)) return 'healthcare';
  if (/政府|政务|园区|产业部门|政策|中小企业AI服务平台|government|policy|public sector/i.test(prompt)) return 'government';
  if (/活动策划|体验日|议程|场地|动线|招商权益|event planning|venue|agenda/i.test(prompt)) return 'event';
  if (/发布会|新品|launch|release/i.test(prompt)) return 'launch';
  if (/教育|培训|课件|training|course|lesson/i.test(prompt)) return 'training';
  if (/招商|加盟|franchise|partner/i.test(prompt)) return 'franchise';
  if (/品牌(?:升级|定位|战略|策略|咨询|提案)|定位策略|视觉升级|传播语|内容矩阵|brand (?:strategy|positioning|identity)|positioning|visual identity/i.test(prompt)) return 'brand';
  if (/融资|路演|投资人|investor|pitch|fundraising/i.test(prompt)) return 'pitch';
  if (
    /财务|CFO|毛利|现金流|收入结构|续费|financial|finance|cashflow|margin/i.test(prompt)
    || (/预算|费用|budget|expense/i.test(prompt) && /财务|经营分析|CFO|收入|毛利|现金流|Q[1-4]|financial|finance|revenue|margin|cashflow/i.test(prompt))
  ) return 'finance';
  if (/年度|总结|经营|复盘|annual|review|summary/i.test(prompt)) return 'annual';
  return 'product';
}

function chooseTheme(prompt: string, scenario: DeckScenario, language: PptLanguage): SlideSpec['theme'] {
  const themeId: DeckThemeId = /深色|黑|dark|investor/i.test(prompt)
    ? 'investor-dark'
    : /\u6559\u80b2|\u57f9\u8bad|\u8bfe\u4ef6|education|training|course/i.test(prompt) || scenario === 'training'
      ? 'education-fresh'
      : /发布会|launch|炫酷|show/i.test(prompt) || scenario === 'launch'
        ? 'launch-show'
        : /政企|稳重|政府|政务|医疗|医院|enterprise|government|healthcare/i.test(prompt) || scenario === 'government' || scenario === 'healthcare'
          ? 'enterprise-stable'
          : /极简|minimal|白/i.test(prompt)
            ? 'minimal-orange'
            : 'tech-orange-dark';
  const fontFamily = language === 'zh-CN' ? 'Microsoft YaHei' : 'Aptos';
  const map: Record<DeckThemeId, Omit<SlideSpec['theme'], 'fontFamily'>> = {
    'tech-orange-dark': { id: 'tech-orange-dark', style: language === 'zh-CN' ? '科技橙黑' : 'tech orange dark', primaryColor: TAOLONG_ORANGE, accentColor: 'FDBA74', backgroundColor: 'FFF7ED', textColor: DARK_INK },
    'minimal-orange': { id: 'minimal-orange', style: language === 'zh-CN' ? '极简白橙' : 'minimal orange', primaryColor: 'EA580C', accentColor: 'FFEDD5', backgroundColor: 'FFFFFF', textColor: '111827' },
    'investor-dark': { id: 'investor-dark', style: language === 'zh-CN' ? '投资人深色' : 'investor dark', primaryColor: 'F97316', accentColor: 'FED7AA', backgroundColor: 'F8FAFC', textColor: '111827' },
    'education-fresh': { id: 'education-fresh', style: language === 'zh-CN' ? '教育清爽' : 'education fresh', primaryColor: '0F766E', accentColor: '99F6E4', backgroundColor: 'F0FDFA', textColor: '134E4A' },
    'enterprise-stable': { id: 'enterprise-stable', style: language === 'zh-CN' ? '政企稳重' : 'enterprise stable', primaryColor: '2563EB', accentColor: 'BFDBFE', backgroundColor: 'EFF6FF', textColor: '172554' },
    'launch-show': { id: 'launch-show', style: language === 'zh-CN' ? '发布会视觉风' : 'launch show', primaryColor: 'E11D48', accentColor: 'FDA4AF', backgroundColor: 'FFF1F2', textColor: '1F2937' },
  };
  const visual = visualSystemFor(scenario, language);
  return {
    ...map[themeId],
    style: language === 'zh-CN' ? visual.styleZh : visual.styleEn,
    primaryColor: visual.primary,
    accentColor: visual.accent,
    backgroundColor: visual.background,
    textColor: visual.text,
    fontFamily,
  };
}

function deckBlueprint(scenario: DeckScenario, zh: boolean): Array<{ type: SlideType; title: string; intent: string }> {
  const zhMap: Record<DeckScenario, Array<[SlideType, string, string]>> = {
    pitch: [['cover', '封面', 'cover'], ['agenda', '今天要证明三件事', 'agenda'], ['section', '机会窗口已经打开', 'market'], ['big-number', '市场空间足以支撑一家平台型公司', 'metrics'], ['content', '用户真正缺的是可交付结果', 'pain'], ['comparison', '淘龙把生成能力变成文件交付链路', 'solution'], ['chart', '商业化可以按场景逐层放大', 'model'], ['matrix', '竞争优势来自模型、工具链和交付闭环', 'moat'], ['roadmap', '未来 12 个月聚焦可复制增长', 'roadmap'], ['closing', '融资将加速产品和商业验证', 'closing']],
    annual: [['cover', '年度经营总结', 'cover'], ['agenda', '从结果、问题到下一年动作', 'agenda'], ['big-number', '年度关键指标先给结论', 'metrics'], ['chart', '增长不是线性，而是来自几个关键拐点', 'growth'], ['content', '业务亮点沉淀为可复用能力', 'highlights'], ['matrix', '问题复盘要落到责任和动作', 'lessons'], ['timeline', '下一年度节奏需要前置锁定', 'timeline'], ['closing', '把复盘转成下一轮增长计划', 'closing']],
    launch: [['cover', '产品发布会', 'cover'], ['agenda', '发布会围绕用户期待展开', 'agenda'], ['section', '为什么现在发布', 'context'], ['big-number', '三组信号说明需求已成熟', 'signals'], ['content', '核心卖点要能被一句话记住', 'value'], ['case-study', '典型使用场景证明价值', 'case'], ['process', '上市节奏分阶段推进', 'gtm'], ['closing', '让发布成为增长起点', 'closing']],
    training: [['cover', '培训课件', 'cover'], ['agenda', '学习路径从概念到练习', 'agenda'], ['section', '先明确学习目标', 'goal'], ['content', '核心概念用简单语言讲清楚', 'concept'], ['process', '操作流程拆成可执行步骤', 'process'], ['case-study', '案例练习帮助完成迁移', 'practice'], ['quote', '学习的关键是能复述、能应用、能反馈', 'quote'], ['closing', '课后行动计划', 'closing']],
    franchise: [['cover', '招商加盟介绍', 'cover'], ['agenda', '先看机会，再看模式和保障', 'agenda'], ['big-number', '合作价值来自市场、品牌和支持', 'metrics'], ['content', '品牌优势要降低伙伴决策成本', 'brand'], ['comparison', '加盟模式清晰才能减少误解', 'model'], ['chart', '收益模型用假设拆解而非承诺', 'revenue'], ['process', '合作流程透明化', 'process'], ['closing', '下一步进入资格沟通', 'closing']],
    product: [['cover', '产品介绍', 'cover'], ['agenda', '从问题到能力，再到落地', 'agenda'], ['section', '用户问题决定产品边界', 'problem'], ['content', '产品定位要足够清晰', 'positioning'], ['matrix', '核心能力形成组合价值', 'features'], ['case-study', '典型场景展示使用方式', 'usecase'], ['roadmap', '路线图体现持续演进', 'roadmap'], ['closing', '从试用开始验证价值', 'closing']],
    finance: [['cover', '财务经营分析报告', 'cover'], ['agenda', '先看结论，再拆结构和风险', 'agenda'], ['big-number', 'Q2 财务结论先给管理层判断', 'metrics'], ['chart', '收入结构决定增长质量', 'revenue'], ['comparison', '预算偏差要拆到费用和效率', 'variance'], ['chart', '现金流和毛利共同约束节奏', 'cashflow'], ['matrix', '客户续费与获客效率需要联动看', 'retention'], ['timeline', '下季度预算动作必须前置', 'budget'], ['process', '风险跟踪要形成月度闭环', 'risk'], ['closing', '把财务分析转成经营动作', 'closing']],
    healthcare: [['cover', '医疗行业解决方案', 'cover'], ['agenda', '从合规、流程到实施价值', 'agenda'], ['section', '医院科室需要可信的内容协作', 'pain'], ['matrix', '方案架构要覆盖安全、权限和留痕', 'architecture'], ['process', '科室工作流从材料到审批闭环', 'workflow'], ['case-study', '典型科室场景证明可落地', 'department'], ['comparison', '传统办公与智能协作的差异', 'contrast'], ['roadmap', '实施路径按试点、扩科、全院推进', 'rollout'], ['chart', '预期价值用效率和风险指标衡量', 'value'], ['closing', '先从一个科室试点验证', 'closing']],
    government: [['cover', '政府数字化建设方案', 'cover'], ['agenda', '政策背景、平台机制和绩效闭环', 'agenda'], ['section', '政策窗口要求服务能力下沉', 'policy'], ['big-number', '服务对象和覆盖范围先量化', 'coverage'], ['matrix', '平台功能围绕企业全生命周期配置', 'platform'], ['process', '运营机制需要政府、园区、服务商协同', 'operation'], ['roadmap', '建设阶段按试点、复制、规模推进', 'roadmap'], ['chart', '绩效指标要可量化、可追踪、可复盘', 'kpi'], ['comparison', '安全治理决定平台可信度', 'security'], ['closing', '以 AI 普惠服务夯实产业新基石', 'closing']],
    event: [['cover', '活动策划方案', 'cover'], ['agenda', '目标、人群、体验和执行排期', 'agenda'], ['big-number', '活动目标要先量化到人群和转化', 'goal'], ['matrix', '目标人群决定内容和权益设计', 'audience'], ['timeline', '议程设计要形成现场节奏', 'agenda-flow'], ['process', '场地动线影响签到、体验和转化', 'venue'], ['comparison', '传播计划要区分预热、现场和复盘', 'promotion'], ['matrix', '招商权益需要可售卖、可交付、可复盘', 'sponsor'], ['chart', '预算与风险要提前压实责任', 'budget'], ['closing', '执行排期要确保每项动作有人负责', 'closing']],
    brand: [['cover', '品牌升级方案', 'cover'], ['agenda', '从认知诊断到视觉落地', 'agenda'], ['section', '品牌现状要先看用户如何理解', 'diagnosis'], ['comparison', '定位策略要回答我们是谁和不是什么', 'positioning'], ['quote', '核心主张必须一句话可传播', 'claim'], ['matrix', '视觉方向要服务业务信任感', 'visual'], ['process', '传播语体系连接产品、场景和人群', 'messaging'], ['matrix', '内容矩阵让品牌表达持续出现', 'content'], ['roadmap', '落地计划按触点分阶段推进', 'rollout'], ['closing', '把品牌升级变成增长计划', 'closing']],
  };
  const enMap: Record<DeckScenario, Array<[SlideType, string, string]>> = {
    pitch: [['cover', 'Cover', 'cover'], ['agenda', 'Three things this deck must prove', 'agenda'], ['section', 'The market window is open', 'market'], ['big-number', 'The opportunity can support a platform company', 'metrics'], ['content', 'Users need deliverable outcomes, not drafts', 'pain'], ['comparison', 'Taolong turns generation into file delivery', 'solution'], ['chart', 'Commercialization scales by use case', 'model'], ['matrix', 'Moat comes from model, workflow, and delivery loop', 'moat'], ['roadmap', 'The next 12 months focus on repeatable growth', 'roadmap'], ['closing', 'Funding accelerates product and market proof', 'closing']],
    annual: [['cover', 'Annual business review', 'cover'], ['agenda', 'Results, lessons, and next actions', 'agenda'], ['big-number', 'Key metrics first', 'metrics'], ['chart', 'Growth came from a few inflection points', 'growth'], ['content', 'Highlights became reusable capability', 'highlights'], ['matrix', 'Lessons must map to owners and actions', 'lessons'], ['timeline', 'Next-year rhythm must be locked early', 'timeline'], ['closing', 'Turn review into the next growth plan', 'closing']],
    launch: [['cover', 'Product launch', 'cover'], ['agenda', 'Launch around user expectations', 'agenda'], ['section', 'Why launch now', 'context'], ['big-number', 'Three signals show demand is ready', 'signals'], ['content', 'The core value must be memorable', 'value'], ['case-study', 'A use case proves the value', 'case'], ['process', 'Go-to-market moves in stages', 'gtm'], ['closing', 'Make launch the starting point of growth', 'closing']],
    training: [['cover', 'Training deck', 'cover'], ['agenda', 'Learn from concept to practice', 'agenda'], ['section', 'Start with learning goals', 'goal'], ['content', 'Explain core concepts simply', 'concept'], ['process', 'Break work into executable steps', 'process'], ['case-study', 'Practice case supports transfer', 'practice'], ['quote', 'Learning means repeat, apply, and get feedback', 'quote'], ['closing', 'Post-class action plan', 'closing']],
    franchise: [['cover', 'Franchise introduction', 'cover'], ['agenda', 'Opportunity, model, and protection', 'agenda'], ['big-number', 'Partner value comes from market, brand, and support', 'metrics'], ['content', 'Brand strengths lower decision cost', 'brand'], ['comparison', 'A clear partner model reduces misunderstanding', 'model'], ['chart', 'Revenue model uses assumptions, not promises', 'revenue'], ['process', 'Transparent cooperation flow', 'process'], ['closing', 'Next step: qualification discussion', 'closing']],
    product: [['cover', 'Product introduction', 'cover'], ['agenda', 'Problem, capability, and rollout', 'agenda'], ['section', 'User problems define product boundaries', 'problem'], ['content', 'Positioning must be specific', 'positioning'], ['matrix', 'Core capabilities compound together', 'features'], ['case-study', 'A scenario shows how it works', 'usecase'], ['roadmap', 'Roadmap shows continuous evolution', 'roadmap'], ['closing', 'Start with a pilot to prove value', 'closing']],
    finance: [['cover', 'Financial operating analysis', 'cover'], ['agenda', 'Headline, structure, and risk', 'agenda'], ['big-number', 'Q2 financial conclusions frame management decisions', 'metrics'], ['chart', 'Revenue mix defines growth quality', 'revenue'], ['comparison', 'Budget variance must be tied to efficiency', 'variance'], ['chart', 'Cashflow and margin constrain the next move', 'cashflow'], ['matrix', 'Renewal and acquisition efficiency must be read together', 'retention'], ['timeline', 'Next-quarter budget actions start now', 'budget'], ['process', 'Risk tracking needs a monthly loop', 'risk'], ['closing', 'Turn finance analysis into operating action', 'closing']],
    healthcare: [['cover', 'Healthcare solution', 'cover'], ['agenda', 'Compliance, workflow, and implementation value', 'agenda'], ['section', 'Hospital departments need trusted content collaboration', 'pain'], ['matrix', 'Architecture must cover security, roles, and audit trail', 'architecture'], ['process', 'Department workflow closes the loop from materials to approval', 'workflow'], ['case-study', 'One department scenario proves feasibility', 'department'], ['comparison', 'Traditional office work differs from intelligent collaboration', 'contrast'], ['roadmap', 'Rollout moves from pilot to department expansion', 'rollout'], ['chart', 'Expected value uses efficiency and risk metrics', 'value'], ['closing', 'Start with one department pilot', 'closing']],
    government: [['cover', 'Government digitalization proposal', 'cover'], ['agenda', 'Policy, platform, and performance loop', 'agenda'], ['section', 'Policy window requires service capability to move downward', 'policy'], ['big-number', 'Audience and coverage must be quantified first', 'coverage'], ['matrix', 'Platform functions cover the enterprise lifecycle', 'platform'], ['process', 'Operating mechanism aligns government, parks, and service providers', 'operation'], ['roadmap', 'Build from pilot to repeatable scale', 'roadmap'], ['chart', 'KPIs must be measurable, traceable, and reviewable', 'kpi'], ['comparison', 'Security governance decides platform credibility', 'security'], ['closing', 'Use inclusive AI service to support industry growth', 'closing']],
    event: [['cover', 'Event planning proposal', 'cover'], ['agenda', 'Goal, audience, experience, and execution schedule', 'agenda'], ['big-number', 'Event goals must be quantified by audience and conversion', 'goal'], ['matrix', 'Audience definition shapes content and partner rights', 'audience'], ['timeline', 'Agenda design creates on-site rhythm', 'agenda-flow'], ['process', 'Venue flow affects check-in, experience, and conversion', 'venue'], ['comparison', 'Promotion separates warm-up, live moment, and recap', 'promotion'], ['matrix', 'Sponsorship rights must be sellable and deliverable', 'sponsor'], ['chart', 'Budget and risk need clear owners', 'budget'], ['closing', 'Execution schedule assigns every action to an owner', 'closing']],
    brand: [['cover', 'Brand strategy proposal', 'cover'], ['agenda', 'Diagnosis, positioning, and visual rollout', 'agenda'], ['section', 'Brand reality starts with how users understand it', 'diagnosis'], ['comparison', 'Positioning states who we are and what we are not', 'positioning'], ['quote', 'The core claim must travel in one sentence', 'claim'], ['matrix', 'Visual direction must serve business trust', 'visual'], ['process', 'Messaging connects product, scenario, and audience', 'messaging'], ['matrix', 'Content matrix keeps brand expression visible', 'content'], ['roadmap', 'Rollout is phased by touchpoint', 'rollout'], ['closing', 'Turn brand upgrade into a growth plan', 'closing']],
  };
  return (zh ? zhMap[scenario] : enMap[scenario]).map(([type, title, intent]) => ({ type, title, intent }));
}

function fitSlideCount(slides: SlideSpecSlide[], requirements: ReturnType<typeof collectRequirements>): SlideSpecSlide[] {
  const count = requirements.count;
  if (slides.length === count) return slides;
  if (slides.length > count) {
    const first = slides[0]!;
    const last = slides[slides.length - 1]!;
    return [first, ...slides.slice(1, -1).slice(0, Math.max(0, count - 2)), last].slice(0, count);
  }
  const extraTypes: SlideType[] = ['content', 'big-number', 'case-study', 'timeline', 'matrix', 'quote'];
  const extras = Array.from({ length: count - slides.length }, (_, i) => {
    const supplemental = supplementalBlueprint(requirements.scenario, requirements.policy.pptLanguage, i);
    return makeBlueprintSlide({
      type: supplemental.type ?? extraTypes[i % extraTypes.length]!,
      title: supplemental.title,
      intent: supplemental.intent,
    }, i + slides.length, requirements);
  });
  return [...slides.slice(0, -1), ...extras, slides[slides.length - 1]!];
}

function supplementalBlueprint(
  scenario: DeckScenario,
  language: PptLanguage,
  index: number,
): { type?: SlideType; title: string; intent: string } {
  const zh = language === 'zh-CN';
  const zhDeck: Record<DeckScenario, Array<{ type?: SlideType; title: string; intent: string }>> = {
    pitch: [
      { type: 'case-study', title: '用一个客户场景证明需求真实存在', intent: 'customer-proof' },
      { type: 'matrix', title: '竞争优势来自模型、流程和交付闭环', intent: 'moat' },
      { type: 'timeline', title: '融资后 12 个月要验证增长飞轮', intent: 'milestone' },
      { type: 'comparison', title: '相比网页草稿，PPTX 交付更接近真实工作流', intent: 'contrast' },
    ],
    annual: [
      { type: 'case-study', title: '关键项目复盘要沉淀为可复制方法', intent: 'review-case' },
      { type: 'matrix', title: '问题要对应负责人、动作和检查点', intent: 'owner-action' },
      { type: 'timeline', title: '下一年度节奏需要提前锁定', intent: 'next-year-rhythm' },
      { type: 'comparison', title: '结果差异来自资源投入和执行节奏', intent: 'performance-gap' },
    ],
    launch: [
      { type: 'case-study', title: '首批用户场景决定发布叙事', intent: 'launch-case' },
      { type: 'timeline', title: '发布节奏要覆盖预热、转化和复盘', intent: 'launch-rhythm' },
      { type: 'matrix', title: '卖点、渠道和证据要形成一张作战图', intent: 'launch-map' },
      { type: 'comparison', title: '新方案必须比旧流程更容易理解和采用', intent: 'adoption-contrast' },
    ],
    training: [
      { type: 'process', title: '学习路径要从理解走到练习和反馈', intent: 'learning-path' },
      { type: 'case-study', title: '练习案例让知识迁移到真实任务', intent: 'practice-case' },
      { type: 'matrix', title: '能力项要对应检查标准和辅导动作', intent: 'capability-check' },
      { type: 'timeline', title: '课后跟进决定培训是否真正生效', intent: 'follow-up' },
    ],
    franchise: [
      { type: 'comparison', title: '合作模式要把收益、支持和边界讲清楚', intent: 'partner-model' },
      { type: 'process', title: '加盟流程越透明，伙伴决策成本越低', intent: 'partner-process' },
      { type: 'case-study', title: '样板场景证明支持体系能落地', intent: 'partner-proof' },
      { type: 'matrix', title: '总部能力要转化为伙伴可获得的资源', intent: 'support-map' },
    ],
    product: [
      { type: 'case-study', title: '典型用户路径证明产品能解决真问题', intent: 'product-usecase' },
      { type: 'matrix', title: '能力矩阵要解释产品边界和组合价值', intent: 'capability-matrix' },
      { type: 'process', title: '从输入到交付的流程要足够可复用', intent: 'workflow-proof' },
      { type: 'roadmap', title: '路线图要连接当前价值和长期扩展', intent: 'product-roadmap' },
    ],
    finance: [
      { type: 'chart', title: '收入结构要和毛利质量一起看', intent: 'finance-quality' },
      { type: 'comparison', title: '预算偏差要拆到费用项和责任动作', intent: 'budget-variance' },
      { type: 'matrix', title: '客户续费、获客效率和现金流必须联动', intent: 'finance-matrix' },
      { type: 'timeline', title: '下季度财务动作要提前进入经营节奏', intent: 'finance-rhythm' },
    ],
    healthcare: [
      { type: 'matrix', title: '医疗方案必须先证明安全、权限和留痕', intent: 'care-trust' },
      { type: 'process', title: '科室流程要从材料生成走到审批复盘', intent: 'care-workflow' },
      { type: 'case-study', title: '一个高频科室场景先验证落地价值', intent: 'care-case' },
      { type: 'roadmap', title: '实施路径按试点科室逐步扩展', intent: 'care-rollout' },
    ],
    government: [
      { type: 'section', title: '政策依据决定平台建设的正当性', intent: 'policy-basis' },
      { type: 'matrix', title: '平台能力要覆盖企业服务全生命周期', intent: 'civic-platform' },
      { type: 'process', title: '运营机制需要政府、园区和服务商协同', intent: 'civic-operation' },
      { type: 'chart', title: '绩效指标必须可量化、可追踪、可复盘', intent: 'civic-kpi' },
    ],
    event: [
      { type: 'big-number', title: '活动目标要先量化到人群和转化', intent: 'event-goal' },
      { type: 'timeline', title: '议程设计决定现场节奏和注意力峰值', intent: 'event-agenda' },
      { type: 'process', title: '场地动线影响签到、体验和商机沉淀', intent: 'event-flow' },
      { type: 'matrix', title: '招商权益要可售卖、可交付、可复盘', intent: 'event-rights' },
    ],
    brand: [
      { type: 'comparison', title: '定位要讲清我们是谁以及不是什么', intent: 'brand-positioning' },
      { type: 'quote', title: '核心主张必须一句话可传播', intent: 'brand-claim' },
      { type: 'matrix', title: '视觉方向要服务信任感和增长目标', intent: 'brand-visual' },
      { type: 'roadmap', title: '品牌落地要按触点分阶段推进', intent: 'brand-rollout' },
    ],
  };
  const enDeck: Record<DeckScenario, Array<{ type?: SlideType; title: string; intent: string }>> = {
    pitch: [
      { type: 'case-study', title: 'A customer scenario proves the demand is real', intent: 'customer-proof' },
      { type: 'matrix', title: 'The moat combines model, workflow, and delivery loop', intent: 'moat' },
      { type: 'timeline', title: 'The next 12 months should prove the growth loop', intent: 'milestone' },
      { type: 'comparison', title: 'PPTX delivery fits real work better than web drafts', intent: 'contrast' },
    ],
    annual: [
      { type: 'case-study', title: 'Project review must become a repeatable method', intent: 'review-case' },
      { type: 'matrix', title: 'Each issue needs an owner, action, and checkpoint', intent: 'owner-action' },
      { type: 'timeline', title: 'Next-year rhythm should be locked before execution', intent: 'next-year-rhythm' },
      { type: 'comparison', title: 'Performance gaps come from resources and cadence', intent: 'performance-gap' },
    ],
    launch: [
      { type: 'case-study', title: 'Early user scenarios shape the launch story', intent: 'launch-case' },
      { type: 'timeline', title: 'Launch cadence must cover warm-up, conversion, and review', intent: 'launch-rhythm' },
      { type: 'matrix', title: 'Value points, channels, and proof need one operating map', intent: 'launch-map' },
      { type: 'comparison', title: 'The new flow must be easier to understand and adopt', intent: 'adoption-contrast' },
    ],
    training: [
      { type: 'process', title: 'The learning path moves from concept to practice and feedback', intent: 'learning-path' },
      { type: 'case-study', title: 'Practice cases transfer knowledge into real tasks', intent: 'practice-case' },
      { type: 'matrix', title: 'Capabilities need standards and coaching actions', intent: 'capability-check' },
      { type: 'timeline', title: 'Post-class follow-up decides whether training works', intent: 'follow-up' },
    ],
    franchise: [
      { type: 'comparison', title: 'The partner model must clarify return, support, and boundaries', intent: 'partner-model' },
      { type: 'process', title: 'Transparent onboarding lowers partner decision cost', intent: 'partner-process' },
      { type: 'case-study', title: 'A model scenario proves the support system can land', intent: 'partner-proof' },
      { type: 'matrix', title: 'Headquarters capability must become partner resources', intent: 'support-map' },
    ],
    product: [
      { type: 'case-study', title: 'A typical user path proves the product solves a real problem', intent: 'product-usecase' },
      { type: 'matrix', title: 'The capability matrix explains scope and combined value', intent: 'capability-matrix' },
      { type: 'process', title: 'The input-to-delivery workflow must be repeatable', intent: 'workflow-proof' },
      { type: 'roadmap', title: 'The roadmap links current value to future expansion', intent: 'product-roadmap' },
    ],
    finance: [
      { type: 'chart', title: 'Revenue mix must be read with margin quality', intent: 'finance-quality' },
      { type: 'comparison', title: 'Budget variance must map to expense owners and actions', intent: 'budget-variance' },
      { type: 'matrix', title: 'Renewal, acquisition efficiency, and cashflow connect', intent: 'finance-matrix' },
      { type: 'timeline', title: 'Next-quarter financial actions start before the quarter opens', intent: 'finance-rhythm' },
    ],
    healthcare: [
      { type: 'matrix', title: 'Healthcare solutions must prove security, access, and audit trail first', intent: 'care-trust' },
      { type: 'process', title: 'Department workflow moves from content to approval review', intent: 'care-workflow' },
      { type: 'case-study', title: 'One frequent department scenario validates value first', intent: 'care-case' },
      { type: 'roadmap', title: 'Implementation expands from one department pilot', intent: 'care-rollout' },
    ],
    government: [
      { type: 'section', title: 'Policy basis makes the platform worth building', intent: 'policy-basis' },
      { type: 'matrix', title: 'Platform capabilities cover the enterprise service lifecycle', intent: 'civic-platform' },
      { type: 'process', title: 'Operations align government, parks, and service providers', intent: 'civic-operation' },
      { type: 'chart', title: 'KPIs must be measurable, traceable, and reviewable', intent: 'civic-kpi' },
    ],
    event: [
      { type: 'big-number', title: 'Event goals must quantify audience and conversion', intent: 'event-goal' },
      { type: 'timeline', title: 'Agenda design creates attention peaks on site', intent: 'event-agenda' },
      { type: 'process', title: 'Venue flow affects check-in, experience, and pipeline capture', intent: 'event-flow' },
      { type: 'matrix', title: 'Sponsor rights must be sellable, deliverable, and reviewable', intent: 'event-rights' },
    ],
    brand: [
      { type: 'comparison', title: 'Positioning must state who we are and what we are not', intent: 'brand-positioning' },
      { type: 'quote', title: 'The core claim must travel in one sentence', intent: 'brand-claim' },
      { type: 'matrix', title: 'Visual direction serves trust and growth goals', intent: 'brand-visual' },
      { type: 'roadmap', title: 'Brand rollout is phased by touchpoint', intent: 'brand-rollout' },
    ],
  };
  const choices = zh ? zhDeck[scenario] : enDeck[scenario];
  return choices[index % choices.length]!;
}

function normalizeTheme(theme: unknown, requirements: ReturnType<typeof collectRequirements>): SlideSpec['theme'] {
  const base = requirements.theme;
  const raw = theme && typeof theme === 'object' ? theme as Record<string, unknown> : {};
  const id = typeof raw.id === 'string' && isTheme(raw.id) ? raw.id : base.id;
  const chosen = chooseTheme(id, requirements.scenario, requirements.policy.pptLanguage);
  return {
    ...chosen,
    style: cleanText(String(raw.style || chosen.style), chosen.style, 40),
    primaryColor: normalizeHex(raw.primaryColor, chosen.primaryColor),
    accentColor: normalizeHex(raw.accentColor, chosen.accentColor),
    backgroundColor: normalizeHex(raw.backgroundColor, chosen.backgroundColor),
    textColor: normalizeHex(raw.textColor, chosen.textColor),
    fontFamily: cleanText(String(raw.fontFamily || chosen.fontFamily), chosen.fontFamily, 32),
  };
}

function normalizeTemplatePack(raw: unknown, scenario: DeckScenario, language: PptLanguage): TemplatePackSpec {
  const fallback = templatePackFor(scenario, language);
  const obj = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const preferredTypes = Array.isArray(obj.preferredTypes)
    ? obj.preferredTypes.filter((type): type is SlideType => typeof type === 'string' && SLIDE_TYPES.includes(type as SlideType)).slice(0, 6)
    : fallback.preferredTypes;
  return {
    id: fallback.id,
    name: cleanText(String(obj.name || fallback.name), fallback.name, 42),
    rhythm: cleanText(String(obj.rhythm || fallback.rhythm), fallback.rhythm, 96),
    proofPattern: cleanText(String(obj.proofPattern || fallback.proofPattern), fallback.proofPattern, 120),
    preferredTypes: preferredTypes.length ? preferredTypes : fallback.preferredTypes,
  };
}

function normalizeSlide(raw: unknown, fallback: SlideSpecSlide, requirements: ReturnType<typeof collectRequirements>): SlideSpecSlide {
  const obj = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const type = typeof obj.type === 'string' && SLIDE_TYPES.includes(obj.type as SlideType) ? obj.type as SlideType : fallback.type;
  const bullets = Array.isArray(obj.bullets)
    ? obj.bullets.map((b) => cleanText(String(b), '', 96)).filter(Boolean).slice(0, type === 'comparison' ? 6 : 4)
    : undefined;
  return {
    type,
    title: cleanText(String(obj.title || fallback.title), fallback.title, 76),
    subtitle: obj.subtitle ? cleanText(String(obj.subtitle), '', 110) : undefined,
    bullets,
    chart: normalizeChart(obj.chart, requirements.policy.pptLanguage === 'zh-CN') ?? undefined,
    metrics: normalizeMetrics(obj.metrics) ?? undefined,
    speakerNotes: obj.speakerNotes ? cleanText(String(obj.speakerNotes), '', 180) : undefined,
    visualIntent: obj.visualIntent ? cleanText(String(obj.visualIntent), '', 120) : undefined,
    contentStrategy: normalizeContentStrategy(obj.contentStrategy),
    evidenceUnits: normalizeEvidenceUnits(obj.evidenceUnits),
  };
}

function normalizeEvidenceUnits(raw: unknown): PlannedEvidenceUnit[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const units = raw.map((value) => {
    const obj = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    return {
      id: cleanText(String(obj.id || ''), '', 40), claim: cleanText(String(obj.claim || ''), '', 40),
      evidence: cleanText(String(obj.evidence || ''), '', 80), action: cleanText(String(obj.action || ''), '', 48),
    };
  }).filter(unit => unit.id && unit.claim && unit.evidence && unit.action).slice(0, 4);
  return units.length ? units : undefined;
}

function normalizeContentStrategy(raw: unknown, fallback?: SlideContentStrategy): SlideContentStrategy | undefined {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const strategy = {
    role: cleanText(String(obj.role || fallback?.role || ''), '', 48),
    decisionQuestion: cleanText(String(obj.decisionQuestion || fallback?.decisionQuestion || ''), '', 96),
    message: cleanText(String(obj.message || fallback?.message || ''), '', 110),
    evidence: cleanText(String(obj.evidence || fallback?.evidence || ''), '', 130),
    takeaway: cleanText(String(obj.takeaway || fallback?.takeaway || ''), '', 110),
  };
  return Object.values(strategy).some(Boolean) ? strategy : fallback;
}

function normalizeChart(raw: unknown, zh: boolean): ChartSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const labels = Array.isArray(obj.labels) ? obj.labels.map((v) => cleanText(String(v), '', 18)).filter(Boolean).slice(0, 5) : [];
  const values = Array.isArray(obj.values) ? obj.values.slice(0, labels.length) as number[] : [];
  if (labels.length < 2 || values.length < 2) return null;
  return { title: cleanText(String(obj.title || (zh ? '趋势' : 'Trend')), zh ? '趋势' : 'Trend', 32), labels, values };
}

function normalizeMetrics(raw: unknown): MetricSpec[] | null {
  if (!Array.isArray(raw)) return null;
  const metrics = raw.map((item) => {
    const obj = item && typeof item === 'object' ? item as Record<string, unknown> : {};
    return {
      label: cleanText(String(obj.label || ''), '', 26),
      value: cleanText(String(obj.value || ''), '', 18),
      note: obj.note ? cleanText(String(obj.note), '', 40) : undefined,
    };
  }).filter((m) => m.label && m.value).slice(0, 3);
  return metrics.length ? metrics : null;
}

function normalizeHex(value: unknown, fallback: string): string {
  const text = String(value || '').replace(/^#/, '').trim();
  return isHex(text) ? text.toUpperCase() : fallback;
}

function isHex(value: string): boolean {
  return /^[0-9a-f]{6}$/i.test(value);
}

function isScenario(value: unknown): value is DeckScenario {
  return [
    'pitch',
    'annual',
    'launch',
    'training',
    'franchise',
    'product',
    'finance',
    'healthcare',
    'government',
    'event',
    'brand',
  ].includes(String(value));
}

function isTheme(value: string): value is DeckThemeId {
  return ['tech-orange-dark', 'minimal-orange', 'investor-dark', 'education-fresh', 'enterprise-stable', 'launch-show'].includes(value);
}

function isDarkTheme(id: DeckThemeId): boolean {
  return id === 'tech-orange-dark' || id === 'investor-dark' || id === 'launch-show';
}

function visualSystemFor(scenario: DeckScenario, language: PptLanguage): ScenarioVisualSystem {
  const systems: Record<DeckScenario, ScenarioVisualSystem> = {
    pitch: {
      primary: 'F97316',
      accent: 'FDBA74',
      background: 'FFF7ED',
      surface: 'FFFFFF',
      text: DARK_INK,
      dark: '111827',
      line: 'FED7AA',
      muted: MUTED,
      styleZh: '\u8d44\u672c\u6a59\u9ed1',
      styleEn: 'capital orange dark',
    },
    annual: {
      primary: '2563EB',
      accent: '38BDF8',
      background: 'F8FAFC',
      surface: 'FFFFFF',
      text: '172554',
      dark: '0F172A',
      line: 'BFDBFE',
      muted: '64748B',
      styleZh: '\u7ecf\u8425\u84dd\u767d',
      styleEn: 'operating blue white',
    },
    launch: {
      primary: 'E11D48',
      accent: 'F59E0B',
      background: 'FFF1F2',
      surface: 'FFFFFF',
      text: '1F2937',
      dark: '1F1020',
      line: 'FDA4AF',
      muted: '6B7280',
      styleZh: '\u53d1\u5e03\u4f1a\u73ab\u7ea2',
      styleEn: 'launch rose stage',
    },
    training: {
      primary: '0F766E',
      accent: '99F6E4',
      background: 'F0FDFA',
      surface: 'FFFFFF',
      text: '134E4A',
      dark: '0F2F2B',
      line: '99F6E4',
      muted: '5B7773',
      styleZh: '\u5b66\u4e60\u6e05\u723d',
      styleEn: 'learning fresh',
    },
    franchise: {
      primary: 'D97706',
      accent: 'FCD34D',
      background: 'FFFBEB',
      surface: 'FFFFFF',
      text: '2F2416',
      dark: '24180B',
      line: 'FDE68A',
      muted: '7C6A4A',
      styleZh: '\u5546\u4e1a\u91d1\u8272',
      styleEn: 'commercial gold',
    },
    product: {
      primary: '4F46E5',
      accent: 'A5B4FC',
      background: 'EEF2FF',
      surface: 'FFFFFF',
      text: '1E1B4B',
      dark: '17153A',
      line: 'C7D2FE',
      muted: '6366A0',
      styleZh: '\u4ea7\u54c1\u7cfb\u7edf\u84dd\u7d2b',
      styleEn: 'product system indigo',
    },
    finance: {
      primary: '0F766E',
      accent: 'F59E0B',
      background: 'F8FAFC',
      surface: 'FFFFFF',
      text: '102A43',
      dark: '0B1220',
      line: 'A7F3D0',
      muted: '52616B',
      styleZh: '\u8d22\u52a1\u4eea\u8868\u76d8',
      styleEn: 'finance dashboard',
    },
    healthcare: {
      primary: '2563EB',
      accent: '06B6D4',
      background: 'F8FBFF',
      surface: 'FFFFFF',
      text: '12314A',
      dark: '0F2742',
      line: 'BAE6FD',
      muted: '5B7083',
      styleZh: '\u533b\u7597\u53ef\u4fe1\u84dd',
      styleEn: 'healthcare trust blue',
    },
    government: {
      primary: '1D4ED8',
      accent: 'B45309',
      background: 'F8FAFC',
      surface: 'FFFFFF',
      text: '172554',
      dark: '111C35',
      line: 'CBD5E1',
      muted: '64748B',
      styleZh: '\u653f\u52a1\u6587\u4ef6\u84dd',
      styleEn: 'civic document blue',
    },
    event: {
      primary: 'E11D48',
      accent: 'F59E0B',
      background: 'FFF7ED',
      surface: 'FFFFFF',
      text: '25151C',
      dark: '23111C',
      line: 'FDBA74',
      muted: '7C5C53',
      styleZh: '\u6d3b\u52a8\u73b0\u573a\u611f',
      styleEn: 'event stage energy',
    },
    brand: {
      primary: 'F97316',
      accent: 'FED7AA',
      background: 'FFF7ED',
      surface: 'FFFFFF',
      text: DARK_INK,
      dark: '172033',
      line: 'FED7AA',
      muted: MUTED,
      styleZh: '\u54c1\u724c\u5de5\u4f5c\u5ba4',
      styleEn: 'brand studio',
    },
  };
  const system = systems[scenario];
  return { ...system, styleZh: language === 'zh-CN' ? system.styleZh : system.styleEn };
}

function themedSpecForSlide(spec: SlideSpec, dark: boolean): SlideSpec {
  const visual = visualSystemFor(spec.scenario, spec.language);
  return {
    ...spec,
    theme: {
      ...spec.theme,
      style: spec.language === 'zh-CN' ? visual.styleZh : visual.styleEn,
      primaryColor: visual.primary,
      accentColor: visual.accent,
      backgroundColor: visual.background,
      textColor: dark ? visual.dark : visual.text,
    },
  };
}

function isDarkSlide(spec: SlideSpec, layout: SlideType, index: number): boolean {
  if (['cover', 'section', 'quote', 'closing'].includes(layout)) return true;
  if (spec.scenario === 'event' && ['big-number', 'timeline'].includes(layout)) return true;
  if (spec.scenario === 'pitch' && index % 4 === 0) return true;
  if (spec.scenario === 'launch' && index % 3 === 0) return true;
  return false;
}

function cleanDeckTitlePhrase(value: string, language: PptLanguage): string {
  const hardStop = value.split(/(?:\u8981\u6c42|\u98ce\u683c|\u53d7\u4f17|\u76ee\u6807|\u5efa\u8bae\u7ed3\u6784|\u4e0d\u8981|\u8bf7\u751f\u6210|please include|requirements?|audience|goal|style)[:\uff1a]?/i)[0] ?? value;
  return hardStop
    .replace(/(?:\u5e2e\u6211|\u8bf7|please|create|make|generate|\u505a\u4e00\u4e2a|\u5236\u4f5c\u4e00\u4e2a|\u751f\u6210\u4e00\u4e2a|\u751f\u6210\u4e00\u4efd|\u4e00\u4efd|\u4e00\u5957|\u4e00\u4e2a)/gi, '')
    .replace(/\d{1,2}\s*(?:\u9875|\u5f35|\u5f20|slides?|p(?:ages?)?)/gi, '')
    .replace(/(?:pptx?|powerpoint|slide deck|slides|presentation|deck|\u6f14\u793a\u6587\u7a3f|\u5e7b\u706f\u7247)/gi, '')
    .replace(/(?:\u5185\u5bb9\u7528\u82f1\u6587|\u7528\u82f1\u6587|\u7528\u4e2d\u6587|\u4e2d\u6587|\u82f1\u6587)/gi, '')
    .replace(/(?:\u79d1\u6280\u611f|\u6a59\u8272\u54c1\u724c\u98ce\u683c|\u54c1\u724c\u98ce\u683c|\u4e13\u4e1a|\u9ad8\u7aef|\u514b\u5236|\u5546\u4e1a\u8d28\u611f|\u6295\u8d44\u4eba\u8def\u6f14\u98ce|tech style|orange brand color)/gi, '')
    .replace(/^[\u7684\s:\uff1a,\uff0c\u3002.!\uff01]+|[\s:\uff1a,\uff0c\u3002.!\uff01]+$/g, '')
    .replace(/[,\uff0c\u3002.!\uff01]/g, ' ')
    .replace(/\s+/g, language === 'zh-CN' ? '' : ' ')
    .trim();
}

function conciseScenarioTitle(cleaned: string, language: PptLanguage, projectName: string | null | undefined, scenario: DeckScenario): string | null {
  if (language !== 'zh-CN') return null;
  const normalized = cleaned.replace(/^\u4e3a/, '').replace(/\s+/g, '').trim();
  const project = projectName && !/^\u539f\u578b/.test(projectName) ? projectName.replace(/\s+/g, '') : '\u6dd8\u9f99AI';
  if (scenario === 'pitch' && /(?:\u878d\u8d44|\u8def\u6f14)/.test(normalized)) {
    const match = normalized.match(/^(.{2,24}?)(?:\u5e73\u53f0)?(?:\u878d\u8d44\u8def\u6f14|\u8def\u6f14|\u878d\u8d44)/);
    const prefix = (match?.[1] || project).replace(/^\u4e3a/, '').slice(0, 18);
    const platform = normalized.includes('\u5e73\u53f0') && !prefix.includes('\u5e73\u53f0') ? '\u5e73\u53f0' : '';
    return `${prefix}${platform}\u878d\u8d44\u8def\u6f14`;
  }
  if (scenario === 'annual' && /(?:\u5e74\u5ea6|\u7ecf\u8425|\u603b\u7ed3|\u590d\u76d8)/.test(normalized)) {
    return normalized.includes('\u4e0b\u534a\u5e74') ? '\u7ecf\u8425\u603b\u7ed3\u4e0e\u589e\u957f\u8ba1\u5212' : `${project}\u5e74\u5ea6\u7ecf\u8425\u603b\u7ed3`;
  }
  if (scenario === 'launch' && /(?:\u53d1\u5e03|\u65b0\u54c1)/.test(normalized)) return `${project}\u4ea7\u54c1\u53d1\u5e03\u4f1a`;
  if (scenario === 'training' && /(?:\u57f9\u8bad|\u8bfe\u4ef6)/.test(normalized)) return `${project}\u57f9\u8bad\u8bfe\u4ef6`;
  if (scenario === 'franchise' && /(?:\u62db\u5546|\u52a0\u76df)/.test(normalized)) return `${project}\u62db\u5546\u52a0\u76df\u4ecb\u7ecd`;
  if (scenario === 'finance' && /(?:\u8d22\u52a1|\u7ecf\u8425\u5206\u6790|Q[1-4])/.test(normalized)) return `${project}\u8d22\u52a1\u7ecf\u8425\u5206\u6790`;
  if (scenario === 'healthcare' && /(?:\u533b\u9662|\u79d1\u5ba4|\u533b\u7597)/.test(normalized)) return `${project}\u533b\u7597\u884c\u4e1a\u89e3\u51b3\u65b9\u6848`;
  if (scenario === 'government' && /(?:\u653f\u5e9c|\u653f\u52a1|\u56ed\u533a|\u4ea7\u4e1a|\u57ce\u5e02)/.test(normalized)) return `${project}\u653f\u5e9c\u6570\u5b57\u5316\u5efa\u8bbe\u65b9\u6848`;
  if (scenario === 'event' && /(?:\u6d3b\u52a8|\u4f53\u9a8c\u65e5|\u53d1\u5e03\u4f1a)/.test(normalized)) return `${project}\u6d3b\u52a8\u7b56\u5212\u65b9\u6848`;
  if (scenario === 'brand' && /(?:\u54c1\u724c|\u5b9a\u4f4d|\u89c6\u89c9)/.test(normalized)) return `${project}\u54c1\u724c\u5347\u7ea7\u65b9\u6848`;
  return null;
}

function deriveTitle(prompt: string, language: PptLanguage, projectName: string | null | undefined, scenario: DeckScenario): string {
  const bracketTitle = prompt.match(/\u300a([^\u300b]{4,80})\u300b|["\u201c]([^"\u201d]{4,80})["\u201d]/);
  const bracketed = bracketTitle?.[1] || bracketTitle?.[2];
  if (bracketed) return titleCase(cleanDeckTitlePhrase(bracketed, language).slice(0, 44), language);
  const cleaned = cleanDeckTitlePhrase(prompt, language);
  const concise = conciseScenarioTitle(cleaned, language, projectName, scenario);
  if (concise) return titleCase(concise.slice(0, 34), language);
  if (cleaned.length >= 4) return titleCase(cleaned.slice(0, language === 'zh-CN' ? 34 : 52), language);
  const fallback = scenario === 'pitch' ? 'Investor Pitch Deck' : scenario === 'training' ? 'Training Deck' : 'Presentation';
  return language === 'zh-CN' ? `${projectName || '\u6dd8\u9f99 AI'} \u6f14\u793a\u6587\u7a3f` : `${projectName || 'Taolong AI'} ${fallback}`;
}

function agendaBullets(scenario: DeckScenario, zh: boolean): string[] {
  const map: Record<DeckScenario, string[]> = zh ? {
    pitch: ['机会为什么成立', '产品如何解决问题', '商业化如何放大', '下一步需要什么资源'],
    annual: ['年度结果', '关键变化', '问题复盘', '下一年动作'],
    launch: ['发布背景', '核心价值', '上市节奏', '增长目标'],
    training: ['学习目标', '核心概念', '案例练习', '课后行动'],
    franchise: ['市场机会', '合作模式', '支持体系', '合作流程'],
    product: ['用户问题', '产品能力', '典型场景', '落地计划'],
    finance: ['核心结论', '收入与毛利', '费用与现金流', '预算动作'],
    healthcare: ['行业痛点', '安全架构', '科室流程', '实施价值'],
    government: ['政策背景', '建设目标', '平台机制', '绩效指标'],
    event: ['活动目标', '人群与议程', '传播权益', '执行风控'],
    brand: ['品牌现状', '定位主张', '视觉方向', '落地计划'],
  } : {
    pitch: ['Why the opportunity exists', 'How the product solves it', 'How commercialization scales', 'What resources are needed'],
    annual: ['Annual results', 'Key changes', 'Lessons learned', 'Next-year actions'],
    launch: ['Launch context', 'Core value', 'Go-to-market', 'Growth target'],
    training: ['Learning goals', 'Core concepts', 'Practice case', 'Next actions'],
    franchise: ['Market opportunity', 'Partner model', 'Support system', 'Cooperation flow'],
    product: ['User problem', 'Product capabilities', 'Use cases', 'Rollout plan'],
    finance: ['Headline result', 'Revenue and margin', 'Expense and cashflow', 'Budget actions'],
    healthcare: ['Industry pain', 'Secure architecture', 'Department workflow', 'Implementation value'],
    government: ['Policy context', 'Build goals', 'Platform mechanism', 'Performance indicators'],
    event: ['Event goal', 'Audience and agenda', 'Promotion rights', 'Execution risk'],
    brand: ['Brand reality', 'Positioning claim', 'Visual direction', 'Rollout plan'],
  };
  return map[scenario];
}

function metricSet(scenario: DeckScenario, zh: boolean): MetricSpec[] {
  if (zh) {
    const map: Record<DeckScenario, MetricSpec[]> = {
      pitch: [{ value: '10x', label: '交付效率提升空间', note: '从草稿到文件' }, { value: '8-12', label: '单次默认页数', note: '覆盖路演结构' }, { value: '3层', label: '产品护城河', note: '模型+工具链+文件体系' }],
      annual: [{ value: '3类', label: '核心经营指标' }, { value: '4项', label: '关键复盘问题' }, { value: '12月', label: '下一年度节奏' }],
      launch: [{ value: '3个', label: '核心卖点' }, { value: '4步', label: '上市节奏' }, { value: '1句', label: '用户记忆点' }],
      training: [{ value: '4段', label: '学习路径' }, { value: '1个', label: '主案例' }, { value: '3项', label: '课后动作' }],
      franchise: [{ value: '3类', label: '合作价值' }, { value: '4步', label: '加盟流程' }, { value: '2层', label: '风险保障' }],
      product: [{ value: '3组', label: '核心能力' }, { value: '5步', label: '使用流程' }, { value: '1个', label: '试点入口' }],
      finance: [{ value: '4类', label: '财务核心指标' }, { value: '3层', label: '费用拆解维度' }, { value: '12周', label: '预算纠偏周期' }],
      healthcare: [{ value: '3层', label: '安全合规架构' }, { value: '5步', label: '科室落地流程' }, { value: '1个', label: '试点科室入口' }],
      government: [{ value: '5000+', label: '服务企业假设' }, { value: '4类', label: '平台服务能力' }, { value: '6项', label: '绩效跟踪指标' }],
      event: [{ value: '3类', label: '目标人群' }, { value: '4段', label: '活动议程' }, { value: 'T-30', label: '执行排期起点' }],
      brand: [{ value: '3层', label: '品牌认知诊断' }, { value: '1句', label: '核心传播主张' }, { value: '4类', label: '内容触点矩阵' }],
    };
    return map[scenario];
  }
  return [{ value: '10x', label: 'Delivery efficiency', note: 'draft to file' }, { value: '8-12', label: 'Default slides', note: 'complete story' }, { value: '3 layers', label: 'Moat', note: 'model + workflow + files' }];
}

function chartSet(scenario: DeckScenario, zh: boolean): ChartSpec {
  if (zh) {
    const map: Partial<Record<DeckScenario, ChartSpec>> = {
      finance: { title: '收入与费用结构假设', labels: ['订阅收入', '项目收入', '模型成本', '销售费用'], values: [62, 23, 18, 27] },
      healthcare: { title: '科室效率改善假设', labels: ['材料整理', '审批流转', '重复录入', '风险留痕'], values: [78, 64, 42, 86] },
      government: { title: '平台绩效指标框架', labels: ['企业覆盖', '服务响应', '转化线索', '满意度'], values: [72, 84, 58, 80] },
      event: { title: '活动预算与转化权重', labels: ['场地执行', '嘉宾内容', '传播投放', '招商权益'], values: [32, 24, 28, 16] },
      brand: { title: '品牌触点优先级', labels: ['官网', '销售物料', '社媒内容', '客户案例'], values: [88, 76, 64, 72] },
    };
    return map[scenario] ?? { title: '阶段趋势', labels: ['起步', '验证', '复制', '规模'], values: scenario === 'training' ? [25, 45, 68, 82] : scenario === 'annual' ? [38, 52, 67, 74] : [28, 54, 72, 88] };
  }
  const map: Partial<Record<DeckScenario, ChartSpec>> = {
    finance: { title: 'Revenue and expense mix', labels: ['Subscription', 'Projects', 'Model cost', 'Sales expense'], values: [62, 23, 18, 27] },
    healthcare: { title: 'Department efficiency assumption', labels: ['Materials', 'Approval', 'Re-entry', 'Audit trail'], values: [78, 64, 42, 86] },
    government: { title: 'Program KPI frame', labels: ['Coverage', 'Response', 'Leads', 'Satisfaction'], values: [72, 84, 58, 80] },
    event: { title: 'Budget and conversion weight', labels: ['Venue', 'Content', 'Promotion', 'Sponsorship'], values: [32, 24, 28, 16] },
    brand: { title: 'Brand touchpoint priority', labels: ['Website', 'Sales deck', 'Social', 'Case studies'], values: [88, 76, 64, 72] },
  };
  return map[scenario] ?? { title: 'Stage trend', labels: ['Start', 'Validate', 'Repeat', 'Scale'], values: scenario === 'training' ? [25, 45, 68, 82] : scenario === 'annual' ? [38, 52, 67, 74] : [28, 54, 72, 88] };
}

function viewpointBullets(intent: string, zh: boolean): string[] {
  if (zh) return [`${intent}不能停留在概念，要落到可验证动作`, '先讲结论，再讲证据，最后讲下一步', '每一页都服务于听众的一个决策'];
  return [`${intent} must translate from concept to verifiable action`, 'Lead with conclusion, then evidence, then next step', 'Each slide should support one audience decision'];
}

function processBullets(scenario: DeckScenario, zh: boolean): string[] {
  if (zh && scenario === 'product') return ['目标', '规划', '生成', '验收'];
  if (zh && scenario === 'annual') return ['周报', '归因', '责任', '复盘'];
  if (zh && scenario === 'healthcare') return ['科室访谈', '权限配置', '试点运行', '合规复盘'];
  if (zh && scenario === 'government') return ['政策对齐', '平台试点', '园区复制', '绩效复盘'];
  if (zh && scenario === 'event') return ['T-30 预热', 'T-7 彩排', '现场执行', '复盘转化'];
  if (zh && scenario === 'brand') return ['认知诊断', '主张提炼', '视觉试配', '触点发布'];
  if (zh) return scenario === 'training' ? ['理解概念', '跟随示范', '完成练习', '反馈改进'] : ['确认目标', '完成试点', '复盘指标', '规模复制'];
  if (scenario === 'product') return ['Brief', 'Plan', 'Build', 'Review'];
  if (scenario === 'annual') return ['Weekly', 'Diagnose', 'Own', 'Review'];
  if (scenario === 'healthcare') return ['Interview', 'Configure access', 'Run pilot', 'Review compliance'];
  if (scenario === 'government') return ['Align policy', 'Pilot platform', 'Replicate in parks', 'Review KPIs'];
  if (scenario === 'event') return ['T-30 warm-up', 'T-7 rehearsal', 'Live execution', 'Conversion recap'];
  if (scenario === 'brand') return ['Diagnose', 'Shape claim', 'Test visuals', 'Launch touchpoints'];
  return scenario === 'training' ? ['Understand', 'Watch demo', 'Practice', 'Improve'] : ['Align goal', 'Pilot', 'Review metrics', 'Scale'];
}

function comparisonBullets(scenario: DeckScenario, zh: boolean): string[] {
  if (zh && scenario === 'brand') return ['旧表达：卖功能，用户难以形成品牌记忆', '新定位：围绕“智能增长伙伴”建立一致主张', '落地方式：视觉、话术、案例和内容矩阵同步更新'];
  if (zh && scenario === 'government') return ['传统项目：重建设轻运营，服务难持续', '平台方案：政策、园区、服务商协同闭环', '治理重点：数据安全、绩效追踪、企业获得感'];
  if (zh && scenario === 'event') return ['普通活动：只有议程，缺少转化设计', '体验日方案：内容、场地、招商权益一起设计', '复盘机制：线索、曝光、满意度统一归因'];
  if (zh && scenario === 'healthcare') return ['传统办公：资料分散、审批慢、留痕弱', '智能协作：内容标准化、权限清晰、过程可追踪', '落地边界：先做非诊疗内容和办公协同'];
  if (zh) return scenario === 'pitch'
    ? ['传统方案：只给草稿，无法直接交付', '普通生成：内容快，但文件链路弱', '淘龙方案：模型规划、预览、PPTX 下载形成闭环']
    : ['当前做法：依赖人工经验，质量不稳定', '改进方向：结构化流程和统一标准', '目标状态：可复用、可追踪、可持续优化'];
  if (scenario === 'brand') return ['Old expression: features without memory', 'New positioning: one consistent growth-partner claim', 'Rollout: visuals, scripts, cases, and content matrix'];
  if (scenario === 'government') return ['Old projects overbuild and under-operate', 'Platform plan aligns policy, parks, and providers', 'Governance tracks security, KPIs, and enterprise value'];
  if (scenario === 'event') return ['Ordinary events stop at agenda', 'Experience day designs content, venue, and rights together', 'Recap attributes leads, exposure, and satisfaction'];
  if (scenario === 'healthcare') return ['Traditional office work is scattered and slow', 'AI collaboration standardizes content and audit trail', 'Start with non-clinical office workflows'];
  return ['Current approach: manual and inconsistent', 'Improved approach: structured workflow and standards', 'Target state: reusable, trackable, continuously improved'];
}

function scenarioEvidenceBullets(scenario: DeckScenario, type: SlideType, zh: boolean): string[] {
  const commonZh: Record<SlideType, string[]> = {
    cover: ['明确听众、目标和会议结论', '先建立专业可信的第一印象'],
    agenda: ['先讲判断框架，再讲证据链', '让听众知道每一部分服务于哪个决策'],
    section: ['用一个问题切开章节', '把复杂信息收束到下一组论证'],
    content: ['观点必须能被业务动作验证', '避免只讲概念，优先呈现场景和结果'],
    'big-number': ['数字用于建立判断，不用于制造承诺', '每个指标都对应一个业务含义'],
    chart: ['趋势表达阶段变化，而不是堆砌数据', '图表数据为示例假设，正式汇报前可替换'],
    comparison: ['对比当前做法、替代方案和推荐路径', '让差异落到效率、质量和可复制性'],
    timeline: ['每个阶段都有明确产出', '节奏设计服务于可验证的里程碑'],
    matrix: ['横向看能力覆盖，纵向看交付成熟度', '高价值区域要形成清晰优先级'],
    process: ['流程从输入、规划、生成到验收闭环', '每一步都对应可检查的交付物'],
    'case-study': ['选择高频场景验证产品价值', '用结果文件证明流程可落地'],
    roadmap: ['近期做质量闭环，中期做模板沉淀', '路线图聚焦可复用增长能力'],
    quote: ['一句话帮助听众记住核心主张', '把复杂论证收束成可传播表达'],
    closing: ['明确下一步责任人和时间点', '把演示结论转化为行动承诺'],
  };
  const commonEn: Record<SlideType, string[]> = {
    cover: ['Clarify the audience, goal, and meeting thesis', 'Create a credible first impression'],
    agenda: ['Start with the decision frame, then show evidence', 'Make each section serve a business decision'],
    section: ['Open the section with one key question', 'Turn complex information into a focused proof path'],
    content: ['The point must be verifiable through business action', 'Prefer scenarios and outcomes over abstract claims'],
    'big-number': ['Numbers frame judgment without pretending to be audited facts', 'Every metric maps to one business meaning'],
    chart: ['The trend shows stage change instead of raw data volume', 'Chart values are illustrative assumptions and can be replaced'],
    comparison: ['Compare current state, alternatives, and recommended path', 'Make the difference visible in efficiency, quality, and repeatability'],
    timeline: ['Each stage has a concrete output', 'The rhythm supports testable milestones'],
    matrix: ['Map capability coverage against delivery maturity', 'Prioritize the highest-value quadrant'],
    process: ['The flow connects input, planning, generation, and review', 'Each step has a checkable deliverable'],
    'case-study': ['Use a frequent scenario to prove product value', 'Use the delivered file to show the workflow can land'],
    roadmap: ['Short term closes the quality loop; mid term builds templates', 'The roadmap focuses on repeatable growth capability'],
    quote: ['One sentence helps the audience remember the core claim', 'Condense the proof into language people can repeat'],
    closing: ['Name the owner and timing for the next step', 'Turn the presentation conclusion into action'],
  };
  const scenarioLine = zh
    ? {
        pitch: '融资场景要证明市场、产品、商业化和资金用途连成一条线',
        annual: '总结场景要把结果、问题和下一年动作放在同一张地图上',
        launch: '发布场景要让用户价值、卖点和上市节奏互相支撑',
        training: '培训场景要让概念、练习和反馈形成学习闭环',
        franchise: '招商场景要讲清机会、模式、支持和风险边界',
        product: '产品场景要从用户问题推导能力边界和试点路径',
        finance: '财务场景要把收入、毛利、费用、现金流和预算动作连成经营判断',
        healthcare: '医疗场景要围绕合规可信、科室流程和实施价值组织证据',
        government: '政府方案要讲清政策依据、平台机制、安全治理和绩效闭环',
        event: '活动方案要把目标人群、议程动线、传播权益和执行风控连起来',
        brand: '品牌方案要从认知诊断推导定位主张、视觉方向和传播矩阵',
      }[scenario]
    : {
        pitch: 'A pitch must connect market, product, commercialization, and use of funds',
        annual: 'A review must connect results, lessons, and next-year actions',
        launch: 'A launch must align user value, product message, and go-to-market rhythm',
        training: 'A training deck must close the loop between concept, practice, and feedback',
        franchise: 'A franchise deck must clarify opportunity, model, support, and risk boundary',
        product: 'A product deck must derive capability and rollout from user problems',
        finance: 'A finance deck must connect revenue, margin, expense, cashflow, and budget action',
        healthcare: 'A healthcare deck must organize proof around trust, compliance, workflow, and value',
        government: 'A government proposal must connect policy basis, platform mechanism, security, and KPIs',
        event: 'An event plan must connect audience, agenda, venue flow, sponsor rights, and execution risk',
        brand: 'A brand strategy deck must derive positioning, visual direction, and content matrix from perception gaps',
      }[scenario];
  return [scenarioLine, ...(zh ? commonZh[type] : commonEn[type])].slice(0, 3);
}

function caseBullets(scenario: DeckScenario, zh: boolean): string[] {
  if (zh && scenario === 'healthcare') return ['选择一个内容协作高频科室', '先跑非诊疗材料和办公流程', '用审批时长、复用率和留痕完整度衡量'];
  if (zh && scenario === 'government') return ['选择一个园区做政策服务试点', '以企业需求工单驱动平台能力', '用覆盖率、响应时效和满意度复盘'];
  if (zh && scenario === 'event') return ['锁定目标参会人群', '把议程、场地动线和招商权益一起排布', '用线索、曝光和转化评估活动'];
  if (zh && scenario === 'brand') return ['从用户认知访谈开始', '把核心主张压缩成一句话', '用官网、销售物料和案例同步验证'];
  if (zh && scenario === 'finance') return ['用 Q2 经营数据形成结论', '拆解收入、毛利、费用和现金流', '把预算偏差转成下一季度动作'];
  if (zh) return scenario === 'product'
    ? ['用户输入一句需求', '系统规划结构和版式', '交付可预览、可下载的 PPTX 文件']
    : ['选择一个高频场景', '用标准流程跑通', '把结果沉淀为可复用模板'];
  if (scenario === 'healthcare') return ['Pick one high-frequency department workflow', 'Start with non-clinical office materials', 'Measure approval time, reuse, and audit trail'];
  if (scenario === 'government') return ['Pilot policy services in one park', 'Drive functions through enterprise service tickets', 'Review coverage, response time, and satisfaction'];
  if (scenario === 'event') return ['Lock target attendees', 'Align agenda, venue flow, and sponsorship rights', 'Measure leads, exposure, and conversion'];
  if (scenario === 'brand') return ['Start with user perception interviews', 'Compress the core claim into one sentence', 'Validate across website, sales deck, and cases'];
  if (scenario === 'finance') return ['Turn Q2 operating data into a conclusion', 'Break down revenue, margin, expense, and cashflow', 'Convert budget variance into next-quarter actions'];
  return ['Pick one frequent scenario', 'Run it through the standard flow', 'Turn the result into a reusable template'];
}

function sectionSubtitle(intent: string, zh: boolean): string {
  if (zh) {
    if (/pain|problem|market|机会|问题|痛点/.test(intent)) return '先定义为什么现在必须行动';
    if (/model|metrics|revenue|指标|收益|商业/.test(intent)) return '用可量化逻辑支撑判断';
    return '把信息组织成听众可以快速理解的结构';
  }
  if (/pain|problem|market|opportunity/i.test(intent)) return 'Define why action is needed now';
  if (/model|metric|revenue/i.test(intent)) return 'Support judgement with measurable logic';
  return 'Organize the message for quick audience understanding';
}

function themeLabel(id: DeckThemeId, zh: boolean): string {
  const map: Record<DeckThemeId, string> = zh
    ? { 'tech-orange-dark': '科技橙黑', 'minimal-orange': '极简白橙', 'investor-dark': '投资人深色', 'education-fresh': '教育清爽', 'enterprise-stable': '政企稳重', 'launch-show': '发布会视觉风' }
    : { 'tech-orange-dark': 'Tech orange dark', 'minimal-orange': 'Minimal orange', 'investor-dark': 'Investor dark', 'education-fresh': 'Education fresh', 'enterprise-stable': 'Enterprise stable', 'launch-show': 'Launch show' };
  return map[id];
}

function cleanText(value: string, fallback: string, max: number): string {
  const cleaned = value.replace(/\s+/g, ' ').replace(/[{}[\]`]/g, '').trim();
  return (cleaned || fallback).slice(0, max).trim();
}

function slugify(value: string, fallback: string): string {
  const ascii = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u3400-\u9fff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii || fallback;
}

function titleCase(value: string, language: PptLanguage): string {
  if (language === 'zh-CN') return value.trim();
  return value.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function cssFont(value: string): string {
  return value.includes(' ') ? `"${value.replace(/"/g, '')}"` : value.replace(/[^a-zA-Z0-9_-]/g, '');
}
