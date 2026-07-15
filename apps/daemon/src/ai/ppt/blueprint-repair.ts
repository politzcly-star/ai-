import { SCENARIO_PERSONAS, templatePackFor } from './catalog.js';
import {
  agendaBullets,
  caseBullets,
  chartSet,
  comparisonBullets,
  metricSet,
  processBullets,
  scenarioEvidenceBullets,
  sectionSubtitle,
  themeLabel,
  viewpointBullets,
} from './content-library.js';
import { repairContentStrategy } from './content-strategy.js';
import { cleanText } from './text-utils.js';
import type {
  DeckScenario,
  PptLanguage,
  SlideSpec,
  SlideSpecSlide,
  SlideType,
  TemplatePackSpec,
} from './types.js';

export interface PptBlueprintRequirements {
  prompt: string;
  policy: { pptLanguage: PptLanguage };
  count: number;
  title: string;
  scenario: DeckScenario;
  theme: SlideSpec['theme'];
  templatePack: TemplatePackSpec;
}

export function createDeterministicSlideSpec(requirements: PptBlueprintRequirements): SlideSpec {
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

export function makeBlueprintSlide(
  item: { type: SlideType; title: string; intent: string },
  index: number,
  requirements: PptBlueprintRequirements,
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

export function repairSlideSpec(spec: SlideSpec, requirements: PptBlueprintRequirements): SlideSpec {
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
      subtitle: slide.subtitle ? cleanText(slide.subtitle, '', 110) : sectionSubtitle(slide.type, spec.language === 'zh-CN'),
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
  slides = ensureProductionRoleContent(slides, requirements);
  return { ...spec, templatePack, slides };
}

function ensureProductionRoleContent(slides: SlideSpecSlide[], requirements: PptBlueprintRequirements): SlideSpecSlide[] {
  if (slides.length !== 10) return slides;
  const zh = requirements.policy.pptLanguage === 'zh-CN';
  const threeUnitRoles = new Set([1, 2, 4, 6, 7, 8]);
  return slides.map((slide, index) => {
    if (index === 3) {
      const validChart = Boolean(slide.chart && slide.chart.labels.length >= 2 && slide.chart.labels.length === slide.chart.values.length);
      const metricCount = slide.metrics?.length ?? 0;
      if (validChart || metricCount >= 3) return slide;
      const units = [...new Set([
        ...(slide.bullets ?? []),
        ...scenarioEvidenceBullets(requirements.scenario, slide.type, zh),
      ].map((value) => value.trim()).filter(Boolean))];
      return { ...slide, bullets: units.slice(0, 4) };
    }
    if (index === 5) {
      const comparisonUnits = zh
        ? ['当前依赖人工串联', '目标采用标准流程', '当前判断反复重做', '目标规则直接复用', '当前结果分散难追踪', '目标持续复盘改进']
        : ['Current work is manually connected', 'Target work follows a standard flow', 'Current decisions are repeatedly rebuilt', 'Target rules are directly reusable', 'Current results are scattered', 'Target results support continuous review'];
      const distinct = [...new Set((slide.bullets ?? []).map((value) => value.trim()).filter(Boolean))];
      return distinct.length >= 6 ? { ...slide, bullets: distinct.slice(0, 6) } : { ...slide, bullets: comparisonUnits };
    }
    if (!threeUnitRoles.has(index)) return slide;
    const distinct = [...new Set([
      ...(slide.bullets ?? []),
      ...scenarioEvidenceBullets(requirements.scenario, slide.type, zh),
    ].map((value) => value.trim()).filter(Boolean))];
    return { ...slide, bullets: distinct.slice(0, 4) };
  });
}

export function ensureStructuredVisualSlides(
  slides: SlideSpecSlide[],
  requirements: PptBlueprintRequirements,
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

export function ensureScenarioRequiredSlides(
  slides: SlideSpecSlide[],
  requirements: PptBlueprintRequirements,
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

export function ensureTemplatePreferredSlides(
  slides: SlideSpecSlide[],
  spec: SlideSpec,
  requirements: PptBlueprintRequirements,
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

export function repairTitle(title: string, type: SlideType, index: number, requirements: PptBlueprintRequirements): string {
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

export function repairBullets(slide: SlideSpecSlide, spec: SlideSpec, requirements: PptBlueprintRequirements): string[] {
  const zh = spec.language === 'zh-CN';
  const repaired = (slide.bullets ?? [])
    .map((bullet) => cleanText(bullet, '', 92))
    .filter((bullet) => bullet && !isGenericPlaceholder(bullet));
  if (repaired.length >= 2) return repaired;
  return scenarioEvidenceBullets(spec.scenario, slide.type, zh);
}

export function presenterNote(slide: SlideSpecSlide, bullets: string[], language: PptLanguage): string {
  const point = bullets[0] || slide.subtitle || slide.title;
  return language === 'zh-CN'
    ? `先讲本页结论：${slide.title}。再用页面中的证据说明 ${point}，最后自然过渡到下一页。`
    : `Open with the slide thesis: ${slide.title}. Use the evidence on the page to explain ${point}, then bridge to the next slide.`;
}

export function isGenericPlaceholder(value: string): boolean {
  return /关键补充|additional insight|placeholder|to be filled|待补充|detail must|market不能|concept to verifiable|module name/i.test(value);
}

export function deckBlueprint(scenario: DeckScenario, zh: boolean): Array<{ type: SlideType; title: string; intent: string }> {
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

export function fitSlideCount(slides: SlideSpecSlide[], requirements: PptBlueprintRequirements): SlideSpecSlide[] {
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

export function supplementalBlueprint(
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
