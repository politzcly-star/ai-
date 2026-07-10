import type { DeckScenario, DeckThemeId, SlideType, MetricSpec, ChartSpec } from './types.js';

export function agendaBullets(scenario: DeckScenario, zh: boolean): string[] {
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

export function metricSet(scenario: DeckScenario, zh: boolean): MetricSpec[] {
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

export function chartSet(scenario: DeckScenario, zh: boolean): ChartSpec {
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

export function viewpointBullets(intent: string, zh: boolean): string[] {
  if (zh) return [`${intent}不能停留在概念，要落到可验证动作`, '先讲结论，再讲证据，最后讲下一步', '每一页都服务于听众的一个决策'];
  return [`${intent} must translate from concept to verifiable action`, 'Lead with conclusion, then evidence, then next step', 'Each slide should support one audience decision'];
}

export function processBullets(scenario: DeckScenario, zh: boolean): string[] {
  if (zh && scenario === 'healthcare') return ['科室访谈', '权限配置', '试点运行', '合规复盘'];
  if (zh && scenario === 'government') return ['政策对齐', '平台试点', '园区复制', '绩效复盘'];
  if (zh && scenario === 'event') return ['T-30 预热', 'T-7 彩排', '现场执行', '复盘转化'];
  if (zh && scenario === 'brand') return ['认知诊断', '主张提炼', '视觉试配', '触点发布'];
  if (zh) return scenario === 'training' ? ['理解概念', '跟随示范', '完成练习', '反馈改进'] : ['确认目标', '完成试点', '复盘指标', '规模复制'];
  if (scenario === 'healthcare') return ['Interview', 'Configure access', 'Run pilot', 'Review compliance'];
  if (scenario === 'government') return ['Align policy', 'Pilot platform', 'Replicate in parks', 'Review KPIs'];
  if (scenario === 'event') return ['T-30 warm-up', 'T-7 rehearsal', 'Live execution', 'Conversion recap'];
  if (scenario === 'brand') return ['Diagnose', 'Shape claim', 'Test visuals', 'Launch touchpoints'];
  return scenario === 'training' ? ['Understand', 'Watch demo', 'Practice', 'Improve'] : ['Align goal', 'Pilot', 'Review metrics', 'Scale'];
}

export function comparisonBullets(scenario: DeckScenario, zh: boolean): string[] {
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

export function scenarioEvidenceBullets(scenario: DeckScenario, type: SlideType, zh: boolean): string[] {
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

export function caseBullets(scenario: DeckScenario, zh: boolean): string[] {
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

export function sectionSubtitle(intent: string, zh: boolean): string {
  if (zh) {
    if (/pain|problem|market|机会|问题|痛点/.test(intent)) return '先定义为什么现在必须行动';
    if (/model|metrics|revenue|指标|收益|商业/.test(intent)) return '用可量化逻辑支撑判断';
    return '把信息组织成听众可以快速理解的结构';
  }
  if (/pain|problem|market|opportunity/i.test(intent)) return 'Define why action is needed now';
  if (/model|metric|revenue/i.test(intent)) return 'Support judgement with measurable logic';
  return 'Organize the message for quick audience understanding';
}

export function themeLabel(id: DeckThemeId, zh: boolean): string {
  const map: Record<DeckThemeId, string> = zh
    ? { 'tech-orange-dark': '科技橙黑', 'minimal-orange': '极简白橙', 'investor-dark': '投资人深色', 'education-fresh': '教育清爽', 'enterprise-stable': '政企稳重', 'launch-show': '发布会视觉风' }
    : { 'tech-orange-dark': 'Tech orange dark', 'minimal-orange': 'Minimal orange', 'investor-dark': 'Investor dark', 'education-fresh': 'Education fresh', 'enterprise-stable': 'Enterprise stable', 'launch-show': 'Launch show' };
  return map[id];
}
