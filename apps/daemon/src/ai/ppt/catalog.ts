import type {
  DeckCompositionProfile,
  DeckScenario,
  PptLanguage,
  SlideType,
  TemplatePackId,
  TemplatePackSpec,
} from './types.js';

export interface ScenarioPersona {
  zhLabel: string;
  enLabel: string;
  zhFrame: string;
  enFrame: string;
  requiredTypes: SlideType[];
  keywordsZh: string[];
  keywordsEn: string[];
}

export interface TemplatePackDefinition {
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

export const SCENARIO_PERSONAS: Record<DeckScenario, ScenarioPersona> = {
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

export const TEMPLATE_PACKS: Record<DeckScenario, TemplatePackDefinition> = {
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

export function templatePackFor(scenario: DeckScenario, language: PptLanguage): TemplatePackSpec {
  const pack = TEMPLATE_PACKS[scenario];
  return {
    id: pack.id,
    name: language === 'zh-CN' ? pack.zhName : pack.enName,
    rhythm: language === 'zh-CN' ? pack.zhRhythm : pack.enRhythm,
    proofPattern: language === 'zh-CN' ? pack.zhProofPattern : pack.enProofPattern,
    preferredTypes: pack.preferredTypes,
  };
}

export function compositionProfileFor(scenario: DeckScenario): DeckCompositionProfile {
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

