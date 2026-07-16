import { FORBIDDEN_AUDIENCE_RESIDUE, PPT_PLANNER_CONTENT_CONTRACT_VERSION } from './planner-content-contract.js';

export const PPT_PROMPT_PACK_IDS = [
  'ppt-general-zh@1',
  'ppt-business-report-zh@1',
  'ppt-marketing-proposal-zh@1',
  'ppt-project-solution-zh@1',
] as const;

export type PptPromptPackId = typeof PPT_PROMPT_PACK_IDS[number];

export interface PptPromptPack {
  id: PptPromptPackId;
  language: 'zh-CN';
}

const PPT_PROMPT_PACKS: Record<PptPromptPackId, PptPromptPack> = {
  'ppt-general-zh@1': { id: 'ppt-general-zh@1', language: 'zh-CN' },
  'ppt-business-report-zh@1': { id: 'ppt-business-report-zh@1', language: 'zh-CN' },
  'ppt-marketing-proposal-zh@1': { id: 'ppt-marketing-proposal-zh@1', language: 'zh-CN' },
  'ppt-project-solution-zh@1': { id: 'ppt-project-solution-zh@1', language: 'zh-CN' },
};

const BUSINESS_REPORT_SCENARIOS = new Set(['annual', 'finance']);
const MARKETING_PROPOSAL_SCENARIOS = new Set(['launch', 'event', 'brand', 'franchise']);
const PROJECT_SOLUTION_SCENARIOS = new Set(['product', 'healthcare', 'government']);

export function getPptPromptPack(id: PptPromptPackId): PptPromptPack {
  return { ...PPT_PROMPT_PACKS[id] };
}

export function selectPptPromptPack(input: { language: string; scenario: string }): PptPromptPack {
  if (input.language !== 'zh-CN') return getPptPromptPack('ppt-general-zh@1');
  if (BUSINESS_REPORT_SCENARIOS.has(input.scenario)) return getPptPromptPack('ppt-business-report-zh@1');
  if (MARKETING_PROPOSAL_SCENARIOS.has(input.scenario)) return getPptPromptPack('ppt-marketing-proposal-zh@1');
  if (PROJECT_SOLUTION_SCENARIOS.has(input.scenario)) return getPptPromptPack('ppt-project-solution-zh@1');
  return getPptPromptPack('ppt-general-zh@1');
}

export interface PptPlannerPromptInput {
  prompt: string;
  language: string;
  responseLanguage: string;
  scenario: string;
  slideCount: number;
  theme: unknown;
  scenarioPersona: {
    zhLabel: string;
    enLabel: string;
    zhFrame: string;
    enFrame: string;
    requiredTypes: string[];
  };
  templatePack: {
    id: string;
    name: string;
    rhythm: string;
    proofPattern: string;
    preferredTypes: string[];
  };
  schema: unknown;
}

export function buildPptPlannerPrompt(input: PptPlannerPromptInput): {
  systemPrompt: string;
  userPrompt: string;
} {
  const zh = input.language === 'zh-CN';
  const systemPrompt = zh
    ? [
        '你是淘龙 AI 平台的 PPT 策划师和信息设计师。',
        '你的任务不是写网页，也不是输出 Markdown，而是生成严格 JSON SlideSpec。',
        'PPT 要达到市面平均以上：结构完整、观点明确、类型差异明显、版式有变化、每页内容可直接放入 PowerPoint。',
        '每页按 message / evidence / takeaway 思路组织：标题给结论，bullets 给证据或动作，speakerNotes 给演讲提示。',
        '禁止占位词、泛化空话和模板痕迹；比较、流程、路线图和能力矩阵必须写出具体对象、动作、阶段、结果或使用场景。',
        '图表和指标必须说明业务含义；缺少事实时明确标注“示例假设”或“需用户提供”，不得伪造财务事实、客户、来源或结果。',
        '输出前在内部逐页检查具体性、重复项、事实边界和 JSON 合法性；只返回最终 JSON，不得输出检查过程或额外字段。',
        '不要输出代码块，不要输出解释，不要输出 JSON 以外内容。',
      ].join('\n')
    : [
        'You are Taolong AI presentation strategist and information designer.',
        'Return strict JSON SlideSpec only. Do not output Markdown, code fences, explanations, or tool logs.',
        'The deck must be market-average or better: clear story, specific claims, varied layouts, and PowerPoint-ready content.',
        'Use a message / evidence / takeaway structure: titles state the point, bullets provide evidence or actions, and speakerNotes help the presenter speak naturally.',
        'Before writing JSON, plan the storyline, slide role, and decision question for every page. Do not expose that reasoning; include only concise contentStrategy fields in JSON.',
        'Avoid placeholders, generic filler, and template traces. Charts and metrics must explain business meaning and can be marked as illustrative assumptions.',
        'Before returning, silently check page specificity, duplicates, fact boundaries, and JSON validity. Return final JSON only without self-check prose or extra fields.',
      ].join('\n');

  const userPrompt = JSON.stringify({
    task: zh ? '生成 PPT SlideSpec' : 'Create a PowerPoint SlideSpec',
    userPrompt: input.prompt,
    language: input.language,
    responseLanguage: input.responseLanguage,
    scenario: input.scenario,
    slideCount: input.slideCount,
    theme: input.theme,
    scenarioPersona: {
      label: zh ? input.scenarioPersona.zhLabel : input.scenarioPersona.enLabel,
      frame: zh ? input.scenarioPersona.zhFrame : input.scenarioPersona.enFrame,
      requiredTypes: input.scenarioPersona.requiredTypes,
    },
    templatePack: input.templatePack,
    contentStrategyContract: {
      version: PPT_PLANNER_CONTENT_CONTRACT_VERSION,
      instruction: 'Plan storyline, slideRole, and decisionQuestion first, but return strict JSON only. Do not expose chain-of-thought or planning prose.',
      perSlideFields: ['contentStrategy.role', 'contentStrategy.decisionQuestion', 'contentStrategy.message', 'contentStrategy.evidence', 'contentStrategy.takeaway', 'evidenceUnits[].claim', 'evidenceUnits[].evidence', 'evidenceUnits[].action'],
      roleSequence: ['cover', 'opener', 'conclusion', 'data', 'process', 'comparison', 'roadmap', 'capability-matrix', 'synthesis', 'closing'],
      evidenceUnitCounts: { cover: 1, opener: 1, conclusion: 3, data: 3, process: 4, comparison: 3, roadmap: 3, 'capability-matrix': 3, synthesis: 2, closing: 1 },
      qualityBar: 'Titles must be point-of-view statements; bullets must name concrete actions, objects, metrics, owners, or assumptions; speakerNotes must explain how the page advances the deck.',
      roleRequirements: {
        comparison: 'Name real alternatives and concrete comparison dimensions from the prompt.',
        process: 'Name distinct actions and their checkable outputs.',
        roadmap: 'Name distinct stages, outcomes, and exit criteria.',
        capabilityMatrix: 'Name actual capabilities and their usage contexts.',
        data: 'Identify user-supplied versus illustrative data and state the decision meaning.',
        evidenceUnits: 'Provide exactly the evidenceUnitCounts number of compact claim/evidence/action units for every page; every field must be topic-specific and independently meaningful. Do not provide visual or geometry fields.',
      },
      forbiddenAudienceResidue: [...FORBIDDEN_AUDIENCE_RESIDUE],
      factBoundary: 'Never invent audited financial facts, customers, sources, or results. Mark missing facts as assumptions or requested inputs.',
      finalSelfCheck: 'Silently verify every page advances one decision with topic-specific content, contains no duplicate semantic units or forbidden residue, and returns valid schema-only JSON.',
    },
    rules: zh
      ? [
          'slides 数量必须等于 slideCount。',
          '至少使用 6 种不同 type；融资/总结/培训/招商/发布会/产品介绍要有明显不同结构。',
          `本场景是“${input.scenarioPersona.zhLabel}”，叙事必须覆盖：${input.scenarioPersona.zhFrame}。`,
          `尽量包含这些页型：${input.scenarioPersona.requiredTypes.join(', ')}。`,
          '标题要像观点，不要只写“市场痛点”这种模块名。',
          '每页 bullets 2-4 条，每条短而具体。',
          '80% 以上页面要有 speakerNotes，帮助演示者讲清楚页面意图。',
          'chart 页必须包含 chart.title、labels、values，并在 bullets 或 speakerNotes 说明图表假设。',
          '必须包含封面、目录或结构页、结尾页。',
          'chart/metrics 可以用合理假设数据，但不要伪造真实财务事实。',
        ]
      : [
          'slides length must equal slideCount.',
          'Use at least 6 different slide types when possible.',
          `This scenario is "${input.scenarioPersona.enLabel}" and must cover: ${input.scenarioPersona.enFrame}.`,
          `Prefer these slide types: ${input.scenarioPersona.requiredTypes.join(', ')}.`,
          `Use the templatePack rhythm: ${input.templatePack.rhythm}.`,
          `Use the templatePack proof pattern: ${input.templatePack.proofPattern}.`,
          `Preferred template slide sequence: ${input.templatePack.preferredTypes.join(' -> ')}.`,
          'Titles should be point-of-view statements, not generic module names.',
          'Use 2-4 concise bullets per slide.',
          'At least 80% of slides should include speakerNotes for presenter guidance.',
          'Chart slides must include chart.title, labels, values, and a note about assumptions in bullets or speakerNotes.',
          'Include cover, agenda/structure, and closing.',
          'Charts/metrics may use reasonable illustrative assumptions, but do not fabricate audited facts.',
        ],
    schema: input.schema,
  });
  return { systemPrompt, userPrompt };
}
