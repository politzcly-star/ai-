import { WORD_STYLE_IDS, type ReportPlan, type ReportPlanBlock, type ReportPlanComposer, type ReportPlanMetadata, type ReportPlanSection, type ReportPlanTable, type WordRequest, type WordStyleId, type WordTextProvider } from './definition.js';

export class ReportPlanValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReportPlanValidationError';
  }
}

export class WordComposerUnavailableError extends Error {
  readonly code = 'WORD_TEXT_PROVIDER_UNAVAILABLE';

  constructor() {
    super('Word text generation is unavailable because no approved text provider is configured.');
    this.name = 'WordComposerUnavailableError';
  }
}

export class WordComposerFailureError extends Error {
  readonly code = 'WORD_TEXT_PROVIDER_FAILED';

  constructor(message: string) {
    super(message);
    this.name = 'WordComposerFailureError';
  }
}

export function createWordReportPlanComposer(provider: WordTextProvider | null): ReportPlanComposer {
  return {
    async compose(input) {
      if (!provider) throw new WordComposerUnavailableError();
      let response: string;
      try {
        response = await provider.generateText({
          systemPrompt: 'You are a Chinese business-report editor. Return only valid JSON matching the requested ReportPlan schema. Do not include HTML, CSS, OOXML, sources, citations, or invented quantitative facts.',
          userPrompt: reportPlanPrompt(input),
          maxTokens: 2200,
          temperature: 0.2,
          timeoutMs: 90_000,
        });
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : 'The approved text provider failed.';
        throw new WordComposerFailureError(`Word text generation failed: ${message}`);
      }
      try {
        return validateReportPlan(JSON.parse(response), input.styleId ?? 'business-brief');
      } catch (cause) {
        if (cause instanceof ReportPlanValidationError) throw cause;
        throw new WordComposerFailureError('Word text provider returned invalid JSON.');
      }
    },
  };
}

export function validateReportPlan(value: unknown, expectedStyle?: WordStyleId): ReportPlan {
  if (!isRecord(value)) throw new ReportPlanValidationError('ReportPlan must be a JSON object.');
  const styleId = stringField(value, 'styleId');
  if (!WORD_STYLE_IDS.includes(styleId as WordStyleId)) throw new ReportPlanValidationError('ReportPlan styleId is not supported.');
  if (expectedStyle && styleId !== expectedStyle) throw new ReportPlanValidationError('ReportPlan styleId does not match the selected Word style.');
  const sections = arrayField(value, 'sections').map((section, index) => validateSection(section, index));
  if (sections.length < 3) throw new ReportPlanValidationError('ReportPlan needs at least three meaningful sections.');
  const nextActions = stringArray(arrayField(value, 'nextActions'), 'nextActions');
  if (nextActions.length === 0) throw new ReportPlanValidationError('ReportPlan needs at least one next action.');
  const title = stringField(value, 'title');
  const subtitle = stringField(value, 'subtitle');
  const documentType = stringField(value, 'documentType');
  const audience = stringField(value, 'audience');
  const purpose = stringField(value, 'purpose');
  const executiveSummary = stringField(value, 'executiveSummary');
  if (!hasChinese(title)) throw new ReportPlanValidationError('ReportPlan title must contain Chinese text.');
  if (!hasChinese(executiveSummary)) throw new ReportPlanValidationError('ReportPlan executiveSummary must contain Chinese text.');
  return {
    styleId: styleId as WordStyleId,
    title,
    subtitle,
    documentType,
    audience,
    purpose,
    ...(value.metadata === undefined ? {} : { metadata: validateMetadata(value.metadata) }),
    executiveSummary,
    sections,
    conclusion: stringField(value, 'conclusion'),
    nextActions,
  };
}

function validateSection(value: unknown, index: number): ReportPlanSection {
  if (!isRecord(value)) throw new ReportPlanValidationError(`sections[${index}] must be an object.`);
  const blocks = arrayField(value, 'blocks').map((block, blockIndex) => validateBlock(block, `sections[${index}].blocks[${blockIndex}]`));
  if (blocks.length === 0) throw new ReportPlanValidationError(`sections[${index}] needs at least one block.`);
  return { heading: stringField(value, 'heading'), blocks };
}

function validateBlock(value: unknown, field: string): ReportPlanBlock {
  if (!isRecord(value)) throw new ReportPlanValidationError(`${field} must be an object.`);
  const type = stringField(value, 'type');
  switch (type) {
    case 'paragraph':
      return { type, text: stringField(value, 'text') };
    case 'bullets':
    case 'numberedSteps': {
      const items = stringArray(arrayField(value, 'items'), `${field}.items`);
      if (items.length === 0) throw new ReportPlanValidationError(`${field}.items must not be empty.`);
      return { type, items };
    }
    case 'callout':
      return { type, title: stringField(value, 'title'), text: stringField(value, 'text') };
    case 'table':
      return { type, table: validateTable(value.table, `${field}.table`) };
    default:
      throw new ReportPlanValidationError(`${field}.type is not supported.`);
  }
}

function validateTable(value: unknown, field: string): ReportPlanTable {
  if (!isRecord(value)) throw new ReportPlanValidationError(`${field} must be an object.`);
  const headers = stringArray(arrayField(value, 'headers'), `${field}.headers`);
  const rows = arrayField(value, 'rows').map((row, rowIndex) => {
    if (!Array.isArray(row)) throw new ReportPlanValidationError(`${field}.rows[${rowIndex}] must be an array.`);
    return stringArray(row, `${field}.rows[${rowIndex}]`);
  });
  if (headers.length === 0 || rows.length === 0 || rows.some((row) => row.length !== headers.length)) {
    throw new ReportPlanValidationError(`${field} must have a rectangular non-empty grid.`);
  }
  return { headers, rows };
}

function validateMetadata(value: unknown): ReportPlanMetadata {
  if (!isRecord(value)) throw new ReportPlanValidationError('metadata must be an object.');
  const allowed = ['date', 'version', 'status'] as const;
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key as typeof allowed[number])) throw new ReportPlanValidationError(`metadata.${key} is not supported.`);
  }
  const metadata: ReportPlanMetadata = {};
  for (const key of allowed) {
    if (value[key] !== undefined) metadata[key] = restrictedString(value[key], `metadata.${key}`);
  }
  return metadata;
}

function reportPlanPrompt(input: WordRequest): string {
  return `Create a Chinese ReportPlan for this requirement:\n${input.requirement}\n\nSelected style: ${input.styleId ?? 'business-brief'}. Return one JSON object only with this exact structure: {"styleId":"${input.styleId ?? 'business-brief'}","title":"...","subtitle":"...","documentType":"...","audience":"...","purpose":"...","metadata":{"date":"...","version":"...","status":"..."},"executiveSummary":"...","sections":[{"heading":"...","blocks":[{"type":"paragraph","text":"..."},{"type":"bullets","items":["..."]},{"type":"numberedSteps","items":["..."]},{"type":"callout","title":"...","text":"..."},{"type":"table","table":{"headers":["..."],"rows":[["..."]]} }]}],"conclusion":"...","nextActions":["..."]}. Include at least three meaningful sections, a conclusion, and practical next actions. Use only information in the requirement; do not invent numbers, sources, dates, or citations. Every text value must be plain text; metadata may only use date, version, and status with values no longer than 80 characters.`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function arrayField(value: Record<string, unknown>, field: string): unknown[] {
  const candidate = value[field];
  if (!Array.isArray(candidate)) throw new ReportPlanValidationError(`${field} must be an array.`);
  return candidate;
}

function stringArray(values: unknown[], field: string): string[] {
  return values.map((value, index) => stringValue(value, `${field}[${index}]`));
}

function stringField(value: Record<string, unknown>, field: string): string {
  return stringValue(value[field], field);
}

function stringValue(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new ReportPlanValidationError(`${field} must be a non-empty string.`);
  const trimmed = value.trim();
  if (/<\/?\s*(?:[a-z][^>]*|w:[^>]*|\?xml|!doctype)/i.test(trimmed)
    || /(?:<\/?(?:html|style|script)\b|<w:|\b(?:body|html|[.#][a-z][\w-]*)\s*\{)/i.test(trimmed)) {
    throw new ReportPlanValidationError(`${field} must contain structured text, not HTML, CSS, or OOXML.`);
  }
  if (/\b(?:https?:\/\/|www\.)|(?:数据)?来源\s*[:：]|(?:引用|参考文献)\s*[:：]|据.{0,40}(?:报告|白皮书|研究|统计|调研|数据)[^。；]{0,10}显示/i.test(trimmed)) {
    throw new ReportPlanValidationError(`${field} must not introduce sources or citations that are absent from the requirement.`);
  }
  if (/(?:预计|预测|估计|约|近|提升|增长|下降|减少|节省|占比|同比|环比)\s*\d+(?:\.\d+)?\s*(?:%|％|倍|万|亿|人|家|个|项|元|天|小时|周|月|年)/i.test(trimmed)) {
    throw new ReportPlanValidationError(`${field} must not introduce unverified quantitative claims.`);
  }
  if (/\b1\.\s*0?1\b/.test(trimmed)) {
    throw new ReportPlanValidationError(`${field} must not contain double list numbering.`);
  }
  return trimmed;
}

function restrictedString(value: unknown, field: string): string {
  const text = stringValue(value, field);
  if (text.length > 80) throw new ReportPlanValidationError(`${field} must be at most 80 characters.`);
  return text;
}

function hasChinese(value: string): boolean {
  return /[\u3400-\u9FFF]/.test(value);
}
