import {
  clampSlideCount,
  classifyIntent,
  detectLanguageAndOutputPolicy,
  detectScenario,
  parseSlideCount,
} from './ai/ppt/intent.js';
import {
  SCENARIO_PERSONAS,
  TEMPLATE_PACKS,
  templatePackFor,
} from './ai/ppt/catalog.js';
import {
  SLIDE_SPEC_SCHEMA,
  SLIDE_TYPES,
  isDarkTheme,
  isHex,
  isScenario,
  isTheme,
  validateSlideSpec,
} from './ai/ppt/schema.js';
import { renderPreview } from './ai/ppt/preview.js';
import { cleanText, slugify } from './ai/ppt/text-utils.js';
import { renderPptx } from './ai/ppt/pptx-renderer.js';
import {
  createDeterministicSlideSpec,
  fitSlideCount,
  repairSlideSpec,
} from './ai/ppt/blueprint-repair.js';
import { chooseTheme, deriveTitle } from './ai/ppt/theme-title.js';
import {
  normalizeSlide,
  normalizeTemplatePack,
} from './ai/ppt/normalize.js';
import {
  parseJsonObject,
  slideSpecMatchesLanguage,
  slideSpecMatchesPromptAnchors,
} from './ai/ppt/model-output.js';
import { visualCheck } from './ai/ppt/delivery-check.js';
import { finalResponse } from './ai/ppt/response-message.js';
import { normalizeTheme } from './ai/ppt/theme-normalize.js';
import type {
  ChartSpec,
  DeckScenario,
  MetricSpec,
  PptAgentDelivery,
  PptLanguage,
  SlideContentStrategy,
  SlideSpec,
  SlideSpecSlide,
  SlideType,
  TemplatePackSpec,
} from './ai/ppt/types.js';


export { classifyIntent, detectLanguageAndOutputPolicy };
export {
  SLIDE_SPEC_SCHEMA,
  SLIDE_TYPES,
  isDarkTheme,
  isHex,
  isScenario,
  isTheme,
  validateSlideSpec,
};
export type {
  ChartSpec,
  DeckCompositionProfile,
  DeckScenario,
  DeckThemeId,
  MetricSpec,
  PptAgentDelivery,
  PptLanguage,
  SlideContentStrategy,
  SlideSpec,
  SlideSpecSlide,
  SlideType,
  TemplatePackId,
  TemplatePackSpec,
} from './ai/ppt/types.js';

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
}) => Promise<string | Partial<SlideSpec> | null | undefined>;

export async function createPptAgentDelivery(input: {
  prompt: string;
  projectName?: string | null;
  planner?: SlideSpecPlanner | null;
}): Promise<PptAgentDelivery> {
  const intent = classifyIntent(input.prompt);
  if (!intent.isPpt) {
    throw new Error('This request is not a PPT generation task.');
  }

  const policy = detectLanguageAndOutputPolicy(input.prompt);
  const requirements = collectRequirements(input.prompt, policy, input.projectName);
  let modelEnhanced = false;
  let spec: SlideSpec | null = null;

  if (input.planner) {
    const promptBundle = buildPlannerPrompt(requirements);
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
    });
    if (planned) {
      const modelSpec = coerceModelSlideSpec(planned, requirements);
      if (modelSpec) {
        spec = modelSpec;
        modelEnhanced = true;
      }
    }
  }

  if (!spec) {
    spec = createDeterministicSlideSpec(requirements);
  }

  validateSlideSpec(spec);
  spec = repairSlideSpec(spec, requirements);
  const pptxBuffer = await renderPptx(spec);
  const previewHtml = renderPreview(spec);
  const checks = await visualCheck(spec, pptxBuffer, previewHtml);
  const baseFileName = slugify(spec.title, policy.pptLanguage === 'zh-CN' ? 'taolong-ai-ppt' : 'taolong-ai-deck');
  return {
    spec,
    pptxBuffer,
    previewHtml,
    baseFileName,
    responseLanguage: policy.responseLanguage,
    message: finalResponse(spec, policy, checks, modelEnhanced),
    modelEnhanced,
    checks,
  };
}

function collectRequirements(
  prompt: string,
  policy: ReturnType<typeof detectLanguageAndOutputPolicy>,
  projectName?: string | null,
) {
  const count = clampSlideCount(parseSlideCount(prompt) ?? 10);
  const scenario = detectScenario(prompt);
  const theme = chooseTheme(prompt, scenario, policy.pptLanguage);
  const title = deriveTitle(prompt, policy.pptLanguage, projectName, scenario);
  const templatePack = templatePackFor(scenario, policy.pptLanguage);
  return { prompt, policy, count, title, scenario, theme, templatePack };
}

function buildPlannerPrompt(requirements: ReturnType<typeof collectRequirements>) {
  const zh = requirements.policy.pptLanguage === 'zh-CN';
  const systemPrompt = zh
    ? [
        '你是淘龙 AI 平台的 PPT 策划师和信息设计师。',
        '你的任务不是写网页，也不是输出 Markdown，而是生成严格 JSON SlideSpec。',
        'PPT 要达到市面平均以上：结构完整、观点明确、类型差异明显、版式有变化、每页内容可直接放入 PowerPoint。',
        '每页按 message / evidence / takeaway 思路组织：标题给结论，bullets 给证据或动作，speakerNotes 给演讲提示。',
        '禁止占位词、泛化空话和模板痕迹；图表和指标必须说明业务含义，可以写“示例/假设/待替换”，不要伪造真实财务事实。',
        '不要输出代码块，不要输出解释，不要输出 JSON 以外内容。',
      ].join('\n')
    : [
        'You are Taolong AI presentation strategist and information designer.',
        'Return strict JSON SlideSpec only. Do not output Markdown, code fences, explanations, or tool logs.',
        'The deck must be market-average or better: clear story, specific claims, varied layouts, and PowerPoint-ready content.',
        'Use a message / evidence / takeaway structure: titles state the point, bullets provide evidence or actions, and speakerNotes help the presenter speak naturally.',
        'Before writing JSON, plan the storyline, slide role, and decision question for every page. Do not expose that reasoning; include only concise contentStrategy fields in JSON.',
        'Avoid placeholders, generic filler, and template traces. Charts and metrics must explain business meaning and can be marked as illustrative assumptions.',
      ].join('\n');

  const userPrompt = JSON.stringify({
    task: zh ? '生成 PPT SlideSpec' : 'Create a PowerPoint SlideSpec',
    userPrompt: requirements.prompt,
    language: requirements.policy.pptLanguage,
    responseLanguage: requirements.policy.responseLanguage,
    scenario: requirements.scenario,
    slideCount: requirements.count,
    theme: requirements.theme,
    scenarioPersona: {
      label: zh ? SCENARIO_PERSONAS[requirements.scenario].zhLabel : SCENARIO_PERSONAS[requirements.scenario].enLabel,
      frame: zh ? SCENARIO_PERSONAS[requirements.scenario].zhFrame : SCENARIO_PERSONAS[requirements.scenario].enFrame,
      requiredTypes: SCENARIO_PERSONAS[requirements.scenario].requiredTypes,
    },
    templatePack: requirements.templatePack,
    contentStrategyContract: {
      instruction: 'Plan storyline, slideRole, and decisionQuestion first, but return strict JSON only. Do not expose chain-of-thought or planning prose.',
      perSlideFields: ['contentStrategy.role', 'contentStrategy.decisionQuestion', 'contentStrategy.message', 'contentStrategy.evidence', 'contentStrategy.takeaway'],
      qualityBar: 'Titles must be point-of-view statements; bullets must name concrete actions, objects, metrics, owners, or assumptions; speakerNotes must explain how the page advances the deck.',
    },
    rules: zh
      ? [
          'slides 数量必须等于 slideCount。',
          '至少使用 6 种不同 type；融资/总结/培训/招商/发布会/产品介绍要有明显不同结构。',
          `本场景是“${SCENARIO_PERSONAS[requirements.scenario].zhLabel}”，叙事必须覆盖：${SCENARIO_PERSONAS[requirements.scenario].zhFrame}。`,
          `尽量包含这些页型：${SCENARIO_PERSONAS[requirements.scenario].requiredTypes.join(', ')}。`,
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
          `This scenario is "${SCENARIO_PERSONAS[requirements.scenario].enLabel}" and must cover: ${SCENARIO_PERSONAS[requirements.scenario].enFrame}.`,
          `Prefer these slide types: ${SCENARIO_PERSONAS[requirements.scenario].requiredTypes.join(', ')}.`,
          `Use the templatePack rhythm: ${requirements.templatePack.rhythm}.`,
          `Use the templatePack proof pattern: ${requirements.templatePack.proofPattern}.`,
          `Preferred template slide sequence: ${requirements.templatePack.preferredTypes.join(' -> ')}.`,
          'Titles should be point-of-view statements, not generic module names.',
          'Use 2-4 concise bullets per slide.',
          'At least 80% of slides should include speakerNotes for presenter guidance.',
          'Chart slides must include chart.title, labels, values, and a note about assumptions in bullets or speakerNotes.',
          'Include cover, agenda/structure, and closing.',
          'Charts/metrics may use reasonable illustrative assumptions, but do not fabricate audited facts.',
        ],
    schema: SLIDE_SPEC_SCHEMA,
  });
  return { systemPrompt, userPrompt };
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
  return slideSpecMatchesLanguage(merged, requestedLanguage) && slideSpecMatchesPromptAnchors(merged, requirements) ? merged : null;
}
