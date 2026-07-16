import { describe, expect, it } from 'vitest';

import {
  PPT_PROMPT_PACK_IDS,
  buildPptPlannerPrompt,
  getPptPromptPack,
  selectPptPromptPack,
} from '../src/ai/ppt/prompt-packs.js';
import { FORBIDDEN_AUDIENCE_RESIDUE, PPT_PLANNER_CONTENT_CONTRACT_VERSION } from '../src/ai/ppt/planner-content-contract.js';
import { createPptAgentDelivery } from '../src/ppt-agent.js';

function buildInput(overrides: Partial<Parameters<typeof buildPptPlannerPrompt>[0]> = {}) {
  return {
    prompt: '为管理层制作一份季度经营复盘 PPT，10 页。',
    language: 'zh-CN',
    responseLanguage: 'zh-CN',
    scenario: 'annual',
    slideCount: 10,
    theme: { id: 'enterprise-stable' },
    scenarioPersona: {
      zhLabel: '年度总结',
      enLabel: 'Annual review',
      zhFrame: '结果复盘 / 问题归因 / 下一年动作',
      enFrame: 'results / lessons / next-year actions',
      requiredTypes: ['big-number', 'chart', 'matrix', 'timeline'],
    },
    templatePack: {
      id: 'operations-review',
      name: '经营复盘模板',
      rhythm: '目标对齐 -> 结果拆解 -> 行动闭环',
      proofPattern: '用指标、差距、原因和责任人形成管理闭环',
      preferredTypes: ['big-number', 'chart', 'matrix', 'timeline', 'process'],
    },
    schema: { type: 'object' },
    ...overrides,
  };
}

describe('PPT prompt packs', () => {
  it('resolves every stable versioned pack identity', () => {
    expect(PPT_PROMPT_PACK_IDS).toEqual([
      'ppt-general-zh@1',
      'ppt-business-report-zh@1',
      'ppt-marketing-proposal-zh@1',
      'ppt-project-solution-zh@1',
    ]);
    for (const id of PPT_PROMPT_PACK_IDS) expect(getPptPromptPack(id)).toEqual({ id, language: 'zh-CN' });
  });

  it.each([
    ['annual', 'ppt-business-report-zh@1'],
    ['launch', 'ppt-marketing-proposal-zh@1'],
    ['government', 'ppt-project-solution-zh@1'],
  ])('selects %s Chinese scenario as %s', (scenario, id) => {
    expect(selectPptPromptPack({ language: 'zh-CN', scenario }).id).toBe(id);
  });

  it('preserves planner payload fields for Chinese business-report input', () => {
    const input = buildInput();
    const prompt = buildPptPlannerPrompt(input);
    const payload = JSON.parse(prompt.userPrompt) as Record<string, unknown>;

    expect(prompt.systemPrompt).toBe([
      '你是淘龙 AI 平台的 PPT 策划师和信息设计师。',
      '你的任务不是写网页，也不是输出 Markdown，而是生成严格 JSON SlideSpec。',
      'PPT 要达到市面平均以上：结构完整、观点明确、类型差异明显、版式有变化、每页内容可直接放入 PowerPoint。',
      '每页按 message / evidence / takeaway 思路组织：标题给结论，bullets 给证据或动作，speakerNotes 给演讲提示。',
      '禁止占位词、泛化空话和模板痕迹；比较、流程、路线图和能力矩阵必须写出具体对象、动作、阶段、结果或使用场景。',
      '图表和指标必须说明业务含义；缺少事实时明确标注“示例假设”或“需用户提供”，不得伪造财务事实、客户、来源或结果。',
      '输出前在内部逐页检查具体性、重复项、事实边界和 JSON 合法性；只返回最终 JSON，不得输出检查过程或额外字段。',
      '不要输出代码块，不要输出解释，不要输出 JSON 以外内容。',
    ].join('\n'));
    expect(payload).toEqual({
      task: '生成 PPT SlideSpec',
      userPrompt: input.prompt,
      language: 'zh-CN',
      responseLanguage: 'zh-CN',
      scenario: 'annual',
      slideCount: 10,
      theme: input.theme,
      scenarioPersona: {
        label: input.scenarioPersona.zhLabel,
        frame: input.scenarioPersona.zhFrame,
        requiredTypes: input.scenarioPersona.requiredTypes,
      },
      templatePack: input.templatePack,
      contentStrategyContract: {
        version: PPT_PLANNER_CONTENT_CONTRACT_VERSION,
        instruction: 'Plan storyline, slideRole, and decisionQuestion first, but return strict JSON only. Do not expose chain-of-thought or planning prose.',
        perSlideFields: [
          'contentStrategy.role',
          'contentStrategy.decisionQuestion',
          'contentStrategy.message',
          'contentStrategy.evidence',
          'contentStrategy.takeaway',
          'evidenceUnits[].claim',
          'evidenceUnits[].evidence',
          'evidenceUnits[].action',
        ],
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
      rules: [
        'slides 数量必须等于 slideCount。',
        '至少使用 6 种不同 type；融资/总结/培训/招商/发布会/产品介绍要有明显不同结构。',
        '本场景是“年度总结”，叙事必须覆盖：结果复盘 / 问题归因 / 下一年动作。',
        '尽量包含这些页型：big-number, chart, matrix, timeline。',
        '标题要像观点，不要只写“市场痛点”这种模块名。',
        '每页 bullets 2-4 条，每条短而具体。',
        '80% 以上页面要有 speakerNotes，帮助演示者讲清楚页面意图。',
        'chart 页必须包含 chart.title、labels、values，并在 bullets 或 speakerNotes 说明图表假设。',
        '必须包含封面、目录或结构页、结尾页。',
        'chart/metrics 可以用合理假设数据，但不要伪造真实财务事实。',
      ],
      schema: input.schema,
    });
  });

  it('keeps marketing and project prompt payload fields intact', () => {
    const marketing = JSON.parse(buildPptPlannerPrompt(buildInput({
      scenario: 'launch',
      slideCount: 8,
      templatePack: { ...buildInput().templatePack, id: 'launch-stage' },
    })).userPrompt) as Record<string, unknown>;
    const project = JSON.parse(buildPptPlannerPrompt(buildInput({
      scenario: 'government',
      slideCount: 12,
      templatePack: { ...buildInput().templatePack, id: 'civic-program' },
    })).userPrompt) as Record<string, unknown>;

    expect(marketing).toMatchObject({ language: 'zh-CN', scenario: 'launch', slideCount: 8, templatePack: { id: 'launch-stage' } });
    expect(project).toMatchObject({ language: 'zh-CN', scenario: 'government', slideCount: 12, templatePack: { id: 'civic-program' } });
  });

  it('falls back to the general pack for English and unsupported scenarios without changing payload shape', () => {
    expect(selectPptPromptPack({ language: 'en-US', scenario: 'annual' }).id).toBe('ppt-general-zh@1');
    expect(selectPptPromptPack({ language: 'zh-CN', scenario: 'unsupported' }).id).toBe('ppt-general-zh@1');

    const payload = JSON.parse(buildPptPlannerPrompt(buildInput({ language: 'en-US', responseLanguage: 'en-US', scenario: 'unsupported' })).userPrompt) as Record<string, unknown>;
    expect(Object.keys(payload)).toEqual([
      'task',
      'userPrompt',
      'language',
      'responseLanguage',
      'scenario',
      'slideCount',
      'theme',
      'scenarioPersona',
      'templatePack',
      'contentStrategyContract',
      'rules',
      'schema',
    ]);
  });

  it('forwards the extracted prompt pack to the real delivery planner', async () => {
    let captured: { systemPrompt: string; userPrompt: string } | null = null;

    const delivery = await createPptAgentDelivery({
      prompt: '\u4e3a\u7ba1\u7406\u5c42\u751f\u6210 10 \u9875\u5e74\u5ea6\u7ecf\u8425\u590d\u76d8 PPT',
      planner: async ({ systemPrompt, userPrompt }) => {
        captured = { systemPrompt, userPrompt };
        return null;
      },
    });

    expect(delivery.spec.scenario).toBe('annual');
    expect(captured?.systemPrompt).toContain('\u6dd8\u9f99 AI \u5e73\u53f0\u7684 PPT \u7b56\u5212\u5e08');
    expect(JSON.parse(captured?.userPrompt ?? '{}')).toMatchObject({
      language: 'zh-CN',
      responseLanguage: 'zh-CN',
      scenario: 'annual',
      slideCount: 10,
      contentStrategyContract: {
        instruction: expect.stringContaining('Do not expose chain-of-thought'),
      },
    });
  });
});
