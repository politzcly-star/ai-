import { createR11Ledger, getR11LedgerCopySafetyIssues, hasSafeR11Ledger, R11_BLUEPRINT_IDS, type R11BlueprintId, type R11Ledger } from './clean-geometric-r11.js';
import { getR10LedgerCopySafetyIssues, type R10Ledger } from './clean-geometric-r10.js';
import { createExecutiveEditorialV4Spec, isExecutiveEditorialV4 } from './executive-editorial-v4.js';
import { assertPlannerAudienceContent } from './planner-content-contract.js';
import type { CustomerVisualSystemId, EvidenceUnit, SlideSpec, SlideSpecSlide } from './types.js';

export const PRODUCTION_PAGE_ROLES = R11_BLUEPRINT_IDS;
const EXECUTIVE_V4_PAGE_ROLES: readonly R11BlueprintId[] = [
  'cover', 'opener', 'conclusion', 'data', 'comparison',
  'capability-matrix', 'process', 'roadmap', 'synthesis', 'closing',
];

const ROLE_COPY: Readonly<Record<R11BlueprintId, Readonly<{ title: string; section: string; labels: readonly string[] }>>> = {
  cover: { title: '业务主题与行动', section: '十页决策简报', labels: ['主题', '判断', '行动'] },
  opener: { title: '先明确共同问题', section: '开场 / 对齐讨论焦点', labels: ['输入', '焦点', '判断'] },
  conclusion: { title: '先看结论，再看依据', section: '结论 / 形成共同判断', labels: ['结论', '依据', '行动'] },
  data: { title: '用数据确认优先级', section: '数据 / 观察变化与方向', labels: ['观察', '变化', '优先级'] },
  process: { title: '让流程留下判断依据', section: '流程 / 从输入走向结果', labels: ['输入', '判断', '输出'] },
  comparison: { title: '把两种选择放在一起', section: '对比 / 看清关键差异', labels: ['当前方式', '推荐方式', '决策结论'] },
  roadmap: { title: '分阶段推进关键行动', section: '路线图 / 从验证走向复用', labels: ['验证', '扩展', '复盘'] },
  'capability-matrix': { title: '能力组合决定交付结果', section: '能力矩阵 / 看清支撑关系', labels: ['能力', '场景', '结果'] },
  synthesis: { title: '把证据收束为行动', section: '综合页 / 连接场景与结果', labels: ['场景', '证据', '行动'] },
  closing: { title: '从一个真实场景开始', section: '结尾 / 明确下一步行动', labels: ['下一步', '负责人', '复盘'] },
};
const ROLE_COPY_EN: typeof ROLE_COPY = {
  cover: { title: 'Business thesis and action', section: 'Decision brief', labels: ['Thesis', 'Decision', 'Action'] },
  opener: { title: 'Start with one shared question', section: 'Opening / focus', labels: ['Input', 'Focus', 'Decision'] },
  conclusion: { title: 'Lead with the conclusion', section: 'Conclusion', labels: ['Conclusion', 'Evidence', 'Action'] },
  data: { title: 'Use evidence to set priority', section: 'Data', labels: ['Observe', 'Change', 'Priority'] },
  process: { title: 'Make the decision path visible', section: 'Process', labels: ['Input', 'Decision', 'Output'] },
  comparison: { title: 'Put both choices side by side', section: 'Comparison', labels: ['CURRENT', 'TARGET', 'DECISION'] },
  roadmap: { title: 'Move through explicit stages', section: 'Roadmap', labels: ['Validate', 'Expand', 'Review'] },
  'capability-matrix': { title: 'Capabilities shape the outcome', section: 'Matrix', labels: ['Capability', 'Scenario', 'Outcome'] },
  synthesis: { title: 'Turn evidence into action', section: 'Synthesis', labels: ['Case', 'Evidence', 'Action'] },
  closing: { title: 'Start with one real use case', section: 'Closing', labels: ['Next', 'Owner', 'Review'] },
};

const isChineseSlide = (slide: SlideSpecSlide): boolean => /[\u3400-\u9fff]/.test(slide.title);
const roleCopy = (id: R11BlueprintId, slide: SlideSpecSlide) => (isChineseSlide(slide) ? ROLE_COPY : ROLE_COPY_EN)[id];

const unsafe = /\b(?:debug|placeholder|todo|tbd|dummy|lorem\s+ipsum|to\s+be\s+filled)\b|待补充|待填写/i;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
function selectSemanticUnit(candidates: readonly (string | undefined)[], reference: string, context: string): string {
  const max = Math.max(1, [...reference].length);
  const selected = candidates.find((value): value is string => typeof value === 'string' && value.trim().length > 0 && [...value.trim()].length <= max);
  if (!selected) throw new Error(`${context} has no complete semantic unit that fits the approved geometry.`);
  return selected.trim();
}

function selectUniqueSemanticUnit(candidates: readonly (string | undefined)[], reference: string, used: Set<string>, context: string): string {
  const max = Math.max(1, [...reference].length);
  const selected = candidates.find((value): value is string => {
    if (typeof value !== 'string' || value.trim().length < 1) return false;
    const candidate = value.trim();
    return [...candidate].length <= max && !used.has(candidate);
  });
  if (!selected) throw new Error(`${context} has no unique complete semantic unit that fits the approved geometry.`);
  const value = selected.trim();
  used.add(value);
  return value;
}

function distinctCompleteUnits(values: readonly (string | undefined)[]): string[] {
  return [...new Set(values
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .map((value) => value.trim()))];
}

function rotateUnits(values: readonly string[], offset: number): string[] {
  if (values.length === 0) return [];
  const start = offset % values.length;
  return [...values.slice(start), ...values.slice(0, start)];
}

function semanticFragments(values: readonly (string | undefined)[]): string[] {
  return [...new Set(values.flatMap((value) => {
    if (typeof value !== 'string') return [];
    const trimmed = value.trim();
    if (!trimmed) return [];
    const domain = trimmed.match(/内容质量|预览一致|负责人确认|主题规划|原生图表|质量评测|用户目标|视觉系统|验收交付|交付闭环|需求澄清|结构规划|文件验收|十页叙事|双视觉|可编辑\s*PPTX|手工拆解|模型规划|草稿输出|PPTX\s*交付|个人规则|评测复用|周报信号|月报归因|预算纠偏|责任闭环/gi) ?? [];
    const stageMatch = trimmed.match(/^(?:试点|覆盖|开放|验证|扩展|复盘|Pilot|Scale|Open|Validate|Expand|Review)/i);
    const stage = stageMatch ? [stageMatch[0]] : [];
    const parts = trimmed.split(/[｜|:：/·—,，;；、与]|(?:替代|优于|走向)/).map(part => part.trim()).filter(Boolean)
      .filter(part => !/^(?:示例假设|正式评估|正式汇报|需用户提供|illustrative assumption|replace before use)$/i.test(part));
    return [...domain, trimmed, ...parts, ...stage];
  }))];
}

function topicalFieldCandidates(seeds: readonly string[], unitIndex: number, field: 'claim' | 'evidence' | 'action'): string[] {
  const rotated = rotateUnits(seeds, unitIndex);
  if (field === 'claim') return [
    ...rotated,
    ...rotated.flatMap(seed => /[\u3400-\u9fff]/.test(seed) ? [`选${seed}`, `用${seed}`, `做${seed}`] : [`Choose ${seed}`, `Use ${seed}`]),
  ];
  if (field === 'evidence') return [
    ...rotated.map(seed => /[\u3400-\u9fff]/.test(seed) ? `${seed}可核验` : `Verify ${seed}`),
    ...rotated.map(seed => /[\u3400-\u9fff]/.test(seed) ? `${seed}有记录` : `${seed} recorded`),
    ...rotated.flatMap(seed => /[\u3400-\u9fff]/.test(seed) ? [`查${seed}`, `验${seed}`] : [`${seed} validated`]),
  ];
  return [
    ...rotated.map(seed => /[\u3400-\u9fff]/.test(seed) ? `推进${seed}` : `Advance ${seed}`),
    ...rotated.map(seed => /[\u3400-\u9fff]/.test(seed) ? `验证${seed}` : `Validate ${seed}`),
    ...rotated.map(seed => /[\u3400-\u9fff]/.test(seed) ? `复盘${seed}` : `Review ${seed}`),
    ...rotated.flatMap(seed => /[\u3400-\u9fff]/.test(seed) ? [`锁定${seed}`, `做${seed}`, `用${seed}`, `验${seed}`] : [`Use ${seed}`]),
  ];
}

function selectCleanSemanticUnit(id: R11BlueprintId, ledger: R11Ledger, item: any, candidates: readonly (string | undefined)[], context: string): string {
  const values = [...new Set(candidates.filter((value): value is string => typeof value === 'string' && value.trim().length > 0).map(value => value.trim()))];
  for (const value of values) {
    const candidateLedger = { ...ledger, items: ledger.items.map(candidate => candidate.id === item.id ? { ...candidate, text: value } : candidate) } as R11Ledger;
    const issues = id === 'opener' || id === 'comparison' || id === 'capability-matrix'
      ? getR10LedgerCopySafetyIssues(candidateLedger as R10Ledger)
      : getR11LedgerCopySafetyIssues(candidateLedger);
    if (!issues.some(issue => issue.startsWith(`${item.slot}:`))) return value;
  }
  throw new Error(`${context} has no complete semantic unit that fits the approved geometry.`);
}

function structuralLabel(id: R11BlueprintId, slot: string, slide: SlideSpecSlide, existing: string): string {
  const zh = isChineseSlide(slide);
  const copy = roleCopy(id, slide);
  const text = contentParts(slide).join(' ');
  if (/index|marker/.test(slot)) return existing;
  if (/disclaimer|unit|legend/.test(slot)) return existing;
  if (slot === 'comparison-axis') return zh ? '决策标准' : 'CRITERIA';
  if (slot === 'option-a-head') return copy.labels[0]!;
  if (slot === 'option-b-head') return copy.labels[1]!;
  if (id === 'opener' && slot === 'signal-kicker') return zh ? '三项决策输入' : 'INPUTS';
  if (id === 'data' && slot === 'trend-kicker') return slide.evidenceUnits?.[0]?.claim ?? (zh ? '数据判断' : 'DATA SIGNAL');
  if (id === 'synthesis' && slot === 'case-kicker') {
    if (zh && /周报|月报|预算/.test(text)) return '周报入口';
    if (zh && /内容|PPTX|视觉|交付/.test(text)) return '目标输入';
    return zh ? '信号入口' : 'INPUT';
  }
  if (id === 'synthesis' && slot === 'outcome-kicker') {
    if (zh && /周报|月报|预算/.test(text)) return '预算动作';
    if (zh && /内容|PPTX|视觉|交付/.test(text)) return '质量交付';
    return zh ? '行动结果' : 'OUTCOME';
  }
  if (slot.includes('kicker')) return zh ? '业务简报' : 'BRIEF';
  if (slot.includes('field-copy')) return zh ? '主题\n→\n行动' : 'GO\n→\nDO';
  if (slot.includes('field-note')) return zh ? '十页决策叙事' : 'TEN-PAGE DECK';
  if (slot === 'row-one') return zh ? '执行方式' : 'METHOD';
  if (slot === 'row-two') return zh ? '质量控制' : 'QUALITY';
  if (slot === 'row-three') return zh ? '复盘机制' : 'REVIEW';
  return existing;
}

function ordinalForSlot(slot: string): number | undefined {
  if (/(?:^|-)one(?:-|$)/.test(slot)) return 0;
  if (/(?:^|-)two(?:-|$)/.test(slot)) return 1;
  if (/(?:^|-)three(?:-|$)/.test(slot)) return 2;
  return undefined;
}

function slotCandidates(id: R11BlueprintId, slot: string, slide: SlideSpecSlide, parts: readonly string[]): readonly (string | undefined)[] {
  const copy = roleCopy(id, slide);
  const bullets = slide.bullets ?? [];
  const units = slide.evidenceUnits ?? [];
  const ordinal = ordinalForSlot(slot);
  const strategy = slide.contentStrategy;
  const topicText = contentParts(slide).join(' ');
  const unitClaims = units.map(unit => unit.claim).filter(Boolean).join(isChineseSlide(slide) ? '、' : ', ');
  if (id === 'opener' && slot === 'decision-claim') return [units[0]?.action, strategy?.takeaway, strategy?.message, slide.title];
  if (id === 'roadmap' && ordinal !== undefined && /milestone-(?:one|two|three)-title/.test(slot)) return [units[ordinal]?.claim, bullets[ordinal]];
  if (id === 'roadmap' && ordinal !== undefined && /milestone-(?:one|two|three)-copy/.test(slot)) return [units[ordinal]?.evidence, units[ordinal]?.action, bullets[ordinal]];
  if (id === 'roadmap' && slot === 'terminal-copy') return [units[2]?.action, strategy?.takeaway, strategy?.message];
  if (id === 'conclusion' && slot === 'conclusion-claim') {
    const text = contentParts(slide).join(' ');
    const topicClaim = isChineseSlide(slide)
      ? (/收入|毛利|预算/.test(text) ? '经营判断暂缓' : /内容|PPTX|交付/.test(text) ? '先过内容质量门' : undefined)
      : (/content|PPTX|delivery/i.test(text) ? 'PASS THE CONTENT GATE' : undefined);
    return [topicClaim, unitClaims, units[0]?.claim, strategy?.takeaway, slide.title];
  }
  if (id === 'capability-matrix' && slot === 'interpretation-head') return [unitClaims, units[0]?.claim, slide.title, strategy?.takeaway];
  if (id === 'capability-matrix' && slot === 'interpretation-copy') return [units[1]?.evidence, units[0]?.evidence, strategy?.evidence];
  if (id === 'capability-matrix' && slot === 'interpretation-action') return [units[2]?.action, units[1]?.action, strategy?.message];
  if (id === 'data' && slot === 'trend-title') return [units[0]?.action, units[0]?.claim, slide.title, ...bullets];
  if (id === 'process' && ordinal !== undefined && /step-(?:one|two|three)-title/.test(slot)) return [units[ordinal]?.claim, bullets[ordinal], copy.labels[ordinal]];
  if (id === 'process' && ordinal !== undefined && /step-(?:one|two|three)-copy/.test(slot)) return [units[ordinal]?.evidence, bullets[ordinal], strategy?.evidence];
  if (id === 'process' && ordinal !== undefined && /step-(?:one|two|three)-output/.test(slot)) return [units[ordinal]?.action, bullets[ordinal], copy.labels[ordinal]];
  if (id === 'process' && slot === 'process-takeaway') return [units[3]?.action, units[3]?.evidence, strategy?.takeaway, slide.title];
  if (id === 'synthesis' && slot === 'case-title') return [units[0]?.claim, bullets[0], slide.title];
  if (id === 'synthesis' && slot === 'case-copy') return [units[0]?.evidence, bullets[0], strategy?.evidence];
  if (id === 'synthesis' && slot === 'measure-note') return [units[0]?.action, bullets[1], strategy?.evidence];
  if (id === 'synthesis' && slot === 'outcome-title') return [units[1]?.claim, bullets[1], slide.title];
  if (id === 'synthesis' && slot === 'outcome-action') return [units[1] ? `${units[1].evidence} · ${units[1].action}` : undefined, units[1]?.action, bullets.at(-1)];
  if (slot === 'decision-claim' || slot === 'conclusion-claim' || slot === 'trend-title' || slot === 'process-takeaway' || slot === 'takeaway-copy' || slot === 'outcome-title' || slot === 'interpretation-head') {
    return [strategy?.takeaway, strategy?.message, slide.title, ...bullets, copy.title];
  }
  if (slot === 'decision-copy' || slot === 'conclusion-note' || slot === 'case-copy' || slot === 'interpretation-copy') {
    return [strategy?.evidence, slide.subtitle, bullets[0], slide.visualIntent, ...parts, copy.section];
  }
  if (slot === 'decision-action' || slot === 'outcome-action' || slot === 'interpretation-action') {
    return [strategy?.message, strategy?.takeaway, bullets.at(-1), slide.visualIntent, ...parts, copy.labels[2]];
  }
  if (ordinal !== undefined && /reason-(?:one|two|three)-title|step-(?:one|two|three)-title|milestone-(?:one|two|three)-title/.test(slot)) {
    const compact = isChineseSlide(slide)
      ? copy.labels[ordinal]
      : id === 'conclusion' ? `WHY${ordinal + 1}` : id === 'process' ? `S${ordinal + 1}` : `P${ordinal + 1}`;
    return [compact, bullets[ordinal], copy.labels[ordinal], ...copy.labels];
  }
  if (ordinal !== undefined && /reason-(?:one|two|three)-copy|step-(?:one|two|three)-copy|milestone-(?:one|two|three)-copy/.test(slot)) {
    return [bullets[ordinal], parts[ordinal + 2], strategy?.evidence, strategy?.message, ...parts];
  }
  if (ordinal !== undefined && /step-(?:one|two|three)-output/.test(slot)) {
    return [copy.labels[ordinal], strategy?.takeaway, strategy?.message, bullets[ordinal], ...parts];
  }
  if (/signal-label/.test(slot)) {
    const signalIndex = slot.includes('behavior') ? 0 : slot.includes('transaction') ? 1 : 2;
    const topicLabels = isChineseSlide(slide)
      ? /周报|月报|预算/.test(topicText)
        ? ['周报偏差', '月报归因', '预算纠偏']
        : /内容|PPTX|视觉|交付/.test(topicText)
          ? ['十页叙事', '双视觉', 'PPTX交付']
          : undefined
      : undefined;
    return [topicLabels?.[signalIndex], bullets[signalIndex], copy.labels[signalIndex], ...copy.labels];
  }
  if (ordinal !== undefined && /option-a-row/.test(slot)) {
    const fallback = isChineseSlide(slide) ? ['当前做法', '重复投入', '难以复盘'] : ['CURRENT', 'REPEATED', 'OPAQUE'];
    return [bullets[ordinal * 2], bullets[ordinal], parts[ordinal + 2], fallback[ordinal], ...parts];
  }
  if (ordinal !== undefined && /option-b-row/.test(slot)) {
    const fallback = isChineseSlide(slide) ? ['目标做法', '直接复用', '可以复盘'] : ['TARGET', 'REUSABLE', 'REVIEWABLE'];
    return [bullets[ordinal * 2 + 1], bullets[ordinal + 3], fallback[ordinal], strategy?.takeaway, strategy?.message, ...parts];
  }
  if (slot === 'case-title') return [bullets[0], strategy?.decisionQuestion, slide.title, strategy?.message, ...parts];
  if (slot === 'measure-note') return [strategy?.evidence, slide.subtitle, bullets[1], ...parts];
  return parts;
}

function contentParts(slide: SlideSpecSlide): string[] {
  const parts = [
    slide.title, slide.subtitle, slide.contentStrategy?.decisionQuestion,
    slide.contentStrategy?.message, slide.contentStrategy?.evidence, slide.contentStrategy?.takeaway,
    ...(slide.bullets ?? []), slide.visualIntent,
    ...(slide.evidenceUnits ?? []).flatMap((unit) => [unit.claim, unit.evidence, unit.action]),
  ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0).map((value) => value.trim());
  return [...new Set(parts)];
}

function roleAwareParts(id: R11BlueprintId, slide: SlideSpecSlide): string[] {
  const copy = roleCopy(id, slide);
  const structuralCount = slide.bullets?.length ?? slide.metrics?.length ?? slide.chart?.labels.length ?? 0;
  return [...contentParts(slide), ...copy.labels, copy.title, copy.section, ...(structuralCount > 0 ? [isChineseSlide(slide) ? `${structuralCount}项` : `${structuralCount} ITEMS`] : [])];
}

function synthesisAxisLabels(slide: SlideSpecSlide): string[] | undefined {
  const text = contentParts(slide).join(' ');
  if (isChineseSlide(slide)) {
    if (/周报/.test(text) && /月报/.test(text) && /预算/.test(text)) return ['周报信号', '月报归因', '预算动作'];
    if (/内容规划|视觉系统|PPTX|交付验收/.test(text)) return ['用户目标', '视觉绑定', '交付验收'];
    const bullets = slide.bullets?.slice(0, 3) ?? [];
    return bullets.length === 3 && bullets.every(value => [...value].length <= 8) ? bullets : undefined;
  }
  if (/weekly/i.test(text) && /monthly/i.test(text) && /budget/i.test(text)) return ['WEEKLY', 'MONTHLY', 'BUDGET'];
  if (/content planning|visual system|PPTX|acceptance/i.test(text)) return ['GOAL', 'VISUAL', 'ACCEPTANCE'];
  const bullets = slide.bullets?.slice(0, 3) ?? [];
  return bullets.length === 3 && bullets.every(value => value.length <= 12) ? bullets : undefined;
}

function distinctAudienceBullets(slide: SlideSpecSlide): string[] {
  return distinctCompleteUnits(slide.bullets ?? []);
}

function assertRoleContent(id: R11BlueprintId, slide: SlideSpecSlide, index: number): void {
  const bullets = distinctAudienceBullets(slide);
  const fail = (requirement: string): never => {
    throw new Error(`Slide ${index + 1} (${id}) ${requirement}; structural visual labels cannot replace audience evidence.`);
  };
  if (id === 'cover') {
    if (!slide.subtitle?.trim()) fail('requires a title and subtitle');
    return;
  }
  if (id === 'comparison') {
    if (bullets.length < 6) fail(`requires 6 independent comparison units; received ${bullets.length}`);
    return;
  }
  if (id === 'data') {
    const chart = slide.chart;
    const metricUnits = distinctCompleteUnits((slide.metrics ?? []).map((metric) => `${metric.label}: ${metric.value}`));
    const evidenceUnitCount = new Set([...bullets, ...metricUnits]).size;
    const hasValidChart = Boolean(
      chart
      && chart.labels.length >= 2
      && chart.labels.length === chart.values.length
      && chart.values.every((value) => Number.isFinite(value)),
    );
    if (!hasValidChart && evidenceUnitCount < 3) fail(`requires a valid chart with at least 2 points or 3 independent evidence units; received ${evidenceUnitCount}`);
    return;
  }
  if (id === 'closing') {
    const nextSteps = distinctCompleteUnits([
      ...(slide.bullets ?? []),
      slide.contentStrategy?.takeaway,
      slide.contentStrategy?.message,
      slide.subtitle,
    ]).filter((value) => value !== slide.title.trim());
    if (nextSteps.length < 1) fail('requires at least 1 explicit next-step unit in addition to the title');
    return;
  }
  if (['opener', 'conclusion', 'process', 'roadmap', 'capability-matrix', 'synthesis'].includes(id) && bullets.length < 3) {
    fail(`requires 3 independent audience evidence units; received ${bullets.length}`);
  }
}

export function assertProductionSource(spec: SlideSpec): void {
  if (spec.slides.length !== 10) throw new Error('Approved visual systems require exactly 10 slides.');
  if (!spec.title.trim() || unsafe.test(JSON.stringify(spec))) throw new Error('PPT content contains missing or unsafe placeholder copy.');
  assertPlannerAudienceContent(spec);
  const roles = spec.designCompiler?.brief.version === 'v4' ? EXECUTIVE_V4_PAGE_ROLES : PRODUCTION_PAGE_ROLES;
  for (const [index, slide] of spec.slides.entries()) {
    if (!slide.title.trim() || contentParts(slide).length < 1) throw new Error(`Slide ${index + 1} is missing required production content.`);
    const values = slide.chart?.values ?? [];
    if (!values.every((value) => Number.isFinite(value))) throw new Error(`Slide ${index + 1} contains non-finite chart data.`);
    assertRoleContent(roles[index]!, slide, index);
  }
}

function bindExecutiveEditorial(source: SlideSpec): SlideSpec {
  const target = createExecutiveEditorialV4Spec();
  // V4's accepted geometry has comparison/capability/process/roadmap in a
  // different order from the canonical production role contract. Bind by
  // semantic role on first compilation; revisions already carry V4 order.
  const sourceOrder = source.designCompiler?.brief.version === 'v4'
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
    : [0, 1, 2, 3, 5, 7, 4, 6, 8, 9];
  const roleBoundSlides = sourceOrder.map(index => source.slides[index]!);
  target.title = source.title;
  target.language = source.language;
  target.scenario = source.scenario;
  target.templatePack = source.templatePack;
  target.visualSystemId = 'executive-editorial';
  target.slides = roleBoundSlides.map((slide, index) => {
    const reference = target.slides[index]!;
    return {
      ...clone(slide),
      title: selectSemanticUnit([slide.title, slide.contentStrategy?.takeaway, slide.contentStrategy?.message, ...(slide.bullets ?? [])], reference.title, `Slide ${index + 1} title`),
      subtitle: selectSemanticUnit([slide.subtitle, slide.contentStrategy?.evidence, slide.visualIntent, ...(slide.bullets ?? [])], reference.subtitle ?? reference.title, `Slide ${index + 1} subtitle`),
      contentStrategy: slide.contentStrategy ? {
        ...clone(slide.contentStrategy),
        role: source.language === 'zh-CN' ? `第${index + 1}页主题` : `Slide ${index + 1} topic`,
      } : undefined,
    };
  });
  const plan = target.designCompiler!;
  plan.contentBrief = { source: 'deterministic-illustrative-fixture', topic: source.title, audience: 'business decision makers', decision: source.slides[2]!.title };
  plan.argumentMap = { claim: roleBoundSlides[2]!.title, evidence: roleBoundSlides.slice(3, 6).map((slide) => slide.title), action: roleBoundSlides[9]!.title };
  plan.narrative.premise = roleBoundSlides[0]!.title;
  plan.pages.forEach((page, index) => {
    const slide = roleBoundSlides[index]!;
    const parts = contentParts(slide);
    const existing = page.evidenceUnits ?? [];
    const unitSeeds = distinctCompleteUnits(slide.bullets ?? []);
    const plannedUnits = slide.evidenceUnits;
    if (plannedUnits && plannedUnits.length !== existing.length) {
      throw new Error(`Executive page ${index + 1} requires exactly ${existing.length} structured evidence units; received ${plannedUnits.length}.`);
    }
    if (!plannedUnits && existing.length > unitSeeds.length) {
      throw new Error(`Executive page ${index + 1} requires ${existing.length} independent content units; received ${unitSeeds.length}.`);
    }
    const supportPool = distinctCompleteUnits([
      slide.contentStrategy?.evidence,
      slide.subtitle,
      slide.visualIntent,
      slide.contentStrategy?.message,
      slide.contentStrategy?.takeaway,
      slide.contentStrategy?.decisionQuestion,
      ...parts,
    ]);
    const rawTopicValues = index === 4 && unitSeeds.length >= 6
      ? [unitSeeds[0], unitSeeds[1], slide.title, ...unitSeeds.slice(2)]
      : [
          ...(slide.bullets ?? []),
          ...(slide.chart?.labels ?? []),
          ...(slide.metrics ?? []).flatMap(metric => [metric.label, metric.note]),
          slide.title,
          slide.subtitle,
        ];
    const topicSeeds = semanticFragments(rawTopicValues);
    const used = new Set<string>();
    const units: EvidenceUnit[] = existing.map((unit, unitIndex) => {
      const planned = plannedUnits?.[unitIndex];
      if (planned) {
        return {
          ...unit,
          id: planned.id,
          visual: unit.visual,
          claim: selectUniqueSemanticUnit([planned.claim], unit.claim, used, `Executive page ${index + 1} claim`),
          evidence: selectUniqueSemanticUnit([planned.evidence], unit.evidence, used, `Executive page ${index + 1} evidence`),
          action: selectUniqueSemanticUnit([planned.action], unit.action, used, `Executive page ${index + 1} action`),
        };
      }
      const seed = unitSeeds[unitIndex]!;
      const rotatedSeeds = rotateUnits(unitSeeds, unitIndex);
      const rotatedSupport = rotateUnits(supportPool, unitIndex);
      return {
        ...unit,
        claim: selectUniqueSemanticUnit([
          ...topicalFieldCandidates(topicSeeds, unitIndex, 'claim'),
          seed,
          ...rotatedSeeds,
          ...rotatedSupport,
        ], unit.claim, used, `Executive page ${index + 1} claim`),
        evidence: selectUniqueSemanticUnit([
          ...topicalFieldCandidates(topicSeeds, unitIndex + 1, 'evidence'),
          ...rotatedSupport.map(value => `${seed} · ${value}`),
          ...rotateUnits(unitSeeds, unitIndex + 1).map(value => `${seed} · ${value}`),
          ...rotatedSupport,
        ], unit.evidence, used, `Executive page ${index + 1} evidence`),
        action: selectUniqueSemanticUnit([
          ...topicalFieldCandidates(topicSeeds, unitIndex + 2, 'action'),
          ...rotateUnits(unitSeeds, unitIndex + 1).map(value => `→ ${value}`),
          ...rotatedSupport,
        ], unit.action, used, `Executive page ${index + 1} action`),
      };
    });
    const boundCopy = units.flatMap(unit => [unit.claim, unit.evidence, unit.action]);
    if (new Set(boundCopy).size !== boundCopy.length) {
      throw new Error(`Executive page ${index + 1} contains duplicate complete content units.`);
    }
    page.takeaway = slide.title;
    page.visualStory = slide.visualIntent ?? slide.subtitle ?? slide.title;
    page.evidenceUnits = units;
    page.pageDesignBrief = {
      ...page.pageDesignBrief!, centralClaim: slide.title,
      audienceDecision: `是否采纳：${slide.title}`,
      informationUnits: units.map((unit) => unit.claim),
    };
  });
  if (!isExecutiveEditorialV4(target)) throw new Error('Executive Editorial content exceeds its safe geometry contract.');
  return target;
}

export function createProductionR11Ledger(id: R11BlueprintId, slide: SlideSpecSlide): R11Ledger {
  const ledger: any = clone(createR11Ledger(id));
  const parts = roleAwareParts(id, slide);
  const copy = roleCopy(id, slide);
  let cursor = 2;
  ledger.items = ledger.items.map((item) => {
    if (item.primitive !== 'text' && item.primitive !== 'annotation') return item;
    // Structural labels are part of the approved visual grammar, not audience
    // evidence. They stay stable just like axes and connector labels.
    if (/index|marker|kicker|field-copy|field-note|disclaimer|unit|axis|legend/.test(item.slot) || item.slot === 'option-a-head' || item.slot === 'option-b-head' || /^(?:row-one|row-two|row-three)$/.test(item.slot)) {
      return { ...item, text: structuralLabel(id, item.slot, slide, item.text ?? '') };
    }
    const candidates = item.slot === 'title' || item.slot === 'cover-title' || item.slot === 'closing-title'
      ? [slide.title, slide.contentStrategy?.takeaway, slide.contentStrategy?.message, ...(slide.bullets ?? []), copy.title, ...parts]
      : item.slot === 'subtitle' || item.slot === 'cover-subtitle' || item.slot === 'closing-subtitle'
        ? [slide.subtitle, slide.contentStrategy?.evidence, slide.visualIntent, ...(slide.bullets ?? []), copy.section, slide.title]
        : /metric|value|count/.test(item.slot)
          ? [...(slide.metrics ?? []).map((metric) => metric.value), ...(slide.chart?.values ?? []).map(String), isChineseSlide(slide) ? `${slide.evidenceUnits?.length ?? slide.bullets?.length ?? slide.metrics?.length ?? slide.chart?.labels.length ?? 0}项` : String(slide.evidenceUnits?.length ?? slide.bullets?.length ?? slide.metrics?.length ?? slide.chart?.labels.length ?? 0)]
          : [...slotCandidates(id, item.slot, slide, parts), ...parts.slice(cursor++), ...parts.slice(0, cursor)];
    try { return { ...item, text: selectCleanSemanticUnit(id, ledger, item, candidates, `Clean Geometric ${id}/${item.slot}`) }; }
    catch (error) {
      if (/reason-(?:one|two|three)-title|step-(?:one|two|three)-title|milestone-(?:one|two|three)-title/.test(item.slot)) {
        const labels = /[\u3400-\u9fff]/.test(slide.title) ? ['要点一', '要点二', '要点三'] : ['POINT 1', 'POINT 2', 'POINT 3'];
        const ordinal = item.slot.includes('one') ? 0 : item.slot.includes('two') ? 1 : 2;
        return { ...item, text: labels[ordinal] };
      }
      throw error;
    }
  });
  if ('charts' in ledger && ledger.charts) {
    const chartKey = Object.keys(ledger.charts)[0];
    if (chartKey) {
      const old = ledger.charts[chartKey]!;
      const zh = isChineseSlide(slide);
      const chart = slide.chart;
      if (chart && (chart.labels.length !== chart.values.length || chart.labels.length < 2)) throw new Error(`Chart content for ${id} is not rectangular.`);
      const structuralValues = [
        slide.bullets?.length ?? 0,
        slide.metrics?.length ?? 0,
        [slide.contentStrategy?.message, slide.contentStrategy?.evidence, slide.contentStrategy?.takeaway].filter(Boolean).length,
      ];
      const synthesisUnits = id === 'synthesis' ? slide.evidenceUnits ?? [] : [];
      const synthesisCategories = id === 'synthesis' ? synthesisAxisLabels(slide) : undefined;
      const categories = chart?.labels ?? synthesisCategories ?? (zh ? ['内容条目', '指标条目', '论证条目'] : ['CONTENT', 'METRICS', 'ARGUMENT']);
      const values = chart?.values ?? (synthesisCategories ? [1, 1, 1] : structuralValues);
      const seriesName = chart?.title ?? (synthesisCategories ? (zh ? '闭环节点' : 'Closed-loop nodes') : (zh ? '本页结构计数' : 'Slide structure count'));
      const disclaimer = chart
        ? (zh ? '来源：本页提供的数据；对外使用前请核验。' : 'Source: slide data; verify before use.')
        : synthesisCategories
          ? (zh ? '示意数据：周报、月报与预算动作进入同一责任闭环。' : 'Structure count: process nodes.')
          : (zh ? '结构计数：仅表示本页内容单元，不代表经营绩效。' : 'Structure count, not performance.');
      const max = Math.max(...values, 1);
      ledger.charts = {
        ...ledger.charts,
        [chartKey]: { ...old, categories, series: [{ name: seriesName, values }], min: Math.min(0, ...values), max, unit: chart ? seriesName : (zh ? '内容单元' : 'CONTENT UNITS'), disclaimer, accessibleName: `${seriesName}: ${categories.join(', ')}` },
      };
      const total = values.reduce((sum, value) => sum + value, 0);
      ledger.items = ledger.items.map((item) => {
        if (item.slot === 'data-disclaimer' || item.slot === 'synthesis-disclaimer') return { ...item, text: disclaimer };
        if (item.slot === 'trend-unit') return { ...item, text: chart ? (zh ? '示例' : 'SAMPLE') : (zh ? '内容单元' : 'UNITS') };
        if (item.slot === 'trend-metric') return { ...item, text: chart ? String(values[0] ?? Math.max(...values)) : (zh ? `${total}项` : String(total)) };
        if (item.slot === 'measure-note' && synthesisUnits[0]) return { ...item, text: synthesisUnits[0].action };
        if (item.slot === 'measure-note') return { ...item, text: chart ? seriesName : (zh ? `${total} 个内容单元` : `${total} CONTENT UNITS`) };
        return item;
      });
    }
  }
  if (ledger.matrix) {
    const labels = copy.labels;
    const bullets = slide.bullets ?? [];
    const units = slide.evidenceUnits ?? [];
    const zh = isChineseSlide(slide);
    const disclaimer = zh
      ? '示意数据：场景证据与管理动作，不代表经营绩效。'
      : 'Structure count; not performance.';
    const unitRows = units.slice(0, 3).map((unit) => [unit.claim, unit.evidence, unit.action]);
    ledger.matrix = {
      ...ledger.matrix,
      headers: unitRows.length === 3 ? (zh ? ['能力', '场景证据', '管理动作'] : ['CAPABILITY', 'EVIDENCE', 'ACTION']) : [labels[0], labels[1], labels[2]],
      rows: unitRows.length === 3 ? unitRows : [0, 1, 2].map((index) => [labels[index]!, bullets[index] ?? labels[(index + 1) % labels.length]!, labels[(index + 2) % labels.length]!]),
      disclaimer,
      accessibleName: zh ? `${id} 页面内容关系矩阵` : `${id} content relationship matrix`,
      source: 'production-content-structure',
    };
    ledger.items = ledger.items.map((item) => item.slot === 'matrix-disclaimer' ? { ...item, text: disclaimer } : item);
  }
  if (id === 'comparison') {
    const disclaimer = isChineseSlide(slide) ? '示意对比：用于说明取舍逻辑，不代表真实业务事实。' : 'Illustrative comparison; not fact.';
    ledger.items = ledger.items.map((item) => item.slot === 'comparison-disclaimer' ? { ...item, text: disclaimer } : item);
  }
  if (!hasSafeR11Ledger(ledger)) {
    const copyIssues = id === 'opener' || id === 'comparison' || id === 'capability-matrix'
      ? getR10LedgerCopySafetyIssues(ledger as R10Ledger)
      : getR11LedgerCopySafetyIssues(ledger);
    throw new Error(`Clean Geometric content exceeds safe geometry for ${id}${copyIssues.length ? ` (${copyIssues.join('; ')})` : ''}.`);
  }
  return ledger as R11Ledger;
}

function bindCleanGeometric(source: SlideSpec): SlideSpec {
  const target = clone(source);
  target.visualSystemId = 'clean-geometric';
  target.theme = { id: 'investor-dark', style: 'clean geometric', primaryColor: '0B5FFF', accentColor: '38BDF8', backgroundColor: 'FFFFFF', textColor: '10213E', fontFamily: 'Aptos' };
  target.designCompiler = {
    brief: { version: 'm5', audience: 'business decision makers', scenario: 'clean geometric ten page r11', language: source.language, visualGoal: 'ten typed clean geometric production blueprints', contentPolicy: 'illustrative-benchmark' },
    narrative: { premise: source.slides[0]!.title, rhythm: [] }, pages: [],
  };
  const internalRoleLabel = /^(?:choice frame|trend proof|capability map|commitment close)(?::[a-z-]+)?$/i;
  target.slides = target.slides.map((slide, index) => internalRoleLabel.test(slide.title.trim())
    ? { ...slide, title: roleCopy(R11_BLUEPRINT_IDS[index]!, slide).title }
    : slide);
  R11_BLUEPRINT_IDS.forEach((id, index) => createProductionR11Ledger(id, target.slides[index]!));
  return target;
}

export function compileProductionVisualSpec(source: SlideSpec, visualSystemId: CustomerVisualSystemId): SlideSpec {
  assertProductionSource(source);
  return visualSystemId === 'clean-geometric' ? bindCleanGeometric(source) : bindExecutiveEditorial(source);
}
