import JSZip from 'jszip';

export type DocumentLanguage = 'zh-CN' | 'en-US';

export type DocumentType =
  | 'consulting-report'
  | 'meeting-minutes'
  | 'project-proposal'
  | 'financial-analysis'
  | 'healthcare-explainer'
  | 'government-brief'
  | 'general-business';

export interface DocumentTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface DocumentSection {
  title: string;
  level: 1 | 2 | 3;
  paragraphs: string[];
  bullets?: string[];
  tables?: DocumentTable[];
}

export interface DocumentSpec {
  title: string;
  language: DocumentLanguage;
  documentType: DocumentType;
  audience: string;
  metadata: {
    organization: string;
    author: string;
    date: string;
    confidentiality?: string;
  };
  executiveSummary: string[];
  sections: DocumentSection[];
  references: string[];
  appendices: DocumentSection[];
  style: {
    bodyFont: string;
    headingFont: string;
    tableStyle: string;
  };
}

export interface DocumentAgentChecks {
  docxBytes: number;
  previewBytes: number;
  sectionCount: number;
  tableCount: number;
  headingCount: number;
  hasCover: boolean;
  hasToc: boolean;
  hasHeaderFooter: boolean;
  hasReferences: boolean;
  hasAppendix: boolean;
  chineseFontReady: boolean;
}

export interface DocumentAgentDelivery {
  spec: DocumentSpec;
  baseFileName: string;
  docxBuffer: Buffer;
  previewHtml: string;
  message: string;
  checks: DocumentAgentChecks;
}

export type DocumentSpecPlanner = (input: {
  systemPrompt: string;
  userPrompt: string;
}) => Promise<string | Partial<DocumentSpec> | null | undefined>;

const DOCUMENT_TYPES: DocumentType[] = [
  'consulting-report',
  'meeting-minutes',
  'project-proposal',
  'financial-analysis',
  'healthcare-explainer',
  'government-brief',
  'general-business',
];

export async function createDocumentAgentDelivery(input: {
  prompt: string;
  projectName?: string;
  planner?: DocumentSpecPlanner | null;
  now?: Date;
}): Promise<DocumentAgentDelivery> {
  const prompt = input.prompt.trim();
  if (!prompt) throw new Error('Document prompt is required');

  const requirements = collectRequirements(prompt, input.projectName, input.now ?? new Date());
  let spec: DocumentSpec | null = null;
  if (input.planner) {
    try {
      const planned = await input.planner(buildPlannerInput(prompt, requirements));
      spec = coercePlannedSpec(planned, requirements);
    } catch {
      spec = null;
    }
  }

  if (!spec) spec = createDeterministicDocumentSpec(requirements);
  validateDocumentSpec(spec);
  spec = repairDocumentSpec(spec, requirements);

  const docxBuffer = await renderDocx(spec);
  const previewHtml = renderPreviewHtml(spec);
  const checks = await checkDocumentDelivery(spec, docxBuffer, previewHtml);
  const baseFileName = slugify(spec.title, spec.language === 'zh-CN' ? 'taolong-ai-document' : 'taolong-ai-document');

  return {
    spec,
    baseFileName,
    docxBuffer,
    previewHtml,
    message: spec.language === 'zh-CN'
      ? `已生成《${spec.title}》Word 文档草稿，包含封面、目录、摘要、章节、表格、页眉页脚和附录。`
      : `Done. Generated the Word document draft "${spec.title}" with cover, TOC, summary, sections, tables, header/footer, and appendix.`,
    checks,
  };
}

export function validateDocumentSpec(spec: DocumentSpec): void {
  if (!spec.title?.trim()) throw new Error('DocumentSpec title is required');
  if (spec.language !== 'zh-CN' && spec.language !== 'en-US') throw new Error('DocumentSpec language is invalid');
  if (!DOCUMENT_TYPES.includes(spec.documentType)) throw new Error('DocumentSpec documentType is invalid');
  if (!spec.audience?.trim()) throw new Error('DocumentSpec audience is required');
  if (!spec.metadata?.organization?.trim()) throw new Error('DocumentSpec organization is required');
  if (!spec.metadata?.author?.trim()) throw new Error('DocumentSpec author is required');
  if (!spec.metadata?.date?.trim()) throw new Error('DocumentSpec date is required');
  if (!Array.isArray(spec.executiveSummary) || spec.executiveSummary.length < 2) {
    throw new Error('DocumentSpec executive summary needs at least two paragraphs');
  }
  if (!Array.isArray(spec.sections) || spec.sections.length < 3) {
    throw new Error('DocumentSpec sections need at least three sections');
  }
  for (const section of spec.sections) {
    if (!section.title?.trim()) throw new Error('DocumentSpec section title is required');
    if (![1, 2, 3].includes(section.level)) throw new Error('DocumentSpec section level is invalid');
    if (!Array.isArray(section.paragraphs) || section.paragraphs.length === 0) {
      throw new Error('DocumentSpec section paragraphs are required');
    }
    for (const table of section.tables ?? []) validateTable(table);
  }
  for (const appendix of spec.appendices ?? []) {
    if (!appendix.title?.trim()) throw new Error('DocumentSpec appendix title is required');
    for (const table of appendix.tables ?? []) validateTable(table);
  }
}

export function repairDocumentSpec(spec: DocumentSpec, requirements?: ReturnType<typeof collectRequirements>): DocumentSpec {
  const req = requirements ?? collectRequirements(spec.title, spec.metadata.organization, new Date(spec.metadata.date));
  const fallback = createDeterministicDocumentSpec(req);
  return {
    ...spec,
    title: trimText(spec.title, 72) || fallback.title,
    audience: trimText(spec.audience, 80) || fallback.audience,
    metadata: {
      organization: trimText(spec.metadata.organization, 80) || fallback.metadata.organization,
      author: trimText(spec.metadata.author, 60) || fallback.metadata.author,
      date: trimText(spec.metadata.date, 32) || fallback.metadata.date,
      confidentiality: trimText(spec.metadata.confidentiality ?? '', 40) || fallback.metadata.confidentiality,
    },
    executiveSummary: normalizeLines(spec.executiveSummary, fallback.executiveSummary, 2, 5, 180),
    sections: normalizeSections(spec.sections, fallback.sections),
    references: normalizeLines(spec.references, fallback.references, 1, 6, 160),
    appendices: normalizeSections(spec.appendices, fallback.appendices).slice(0, 2),
    style: {
      bodyFont: spec.style?.bodyFont || fallback.style.bodyFont,
      headingFont: spec.style?.headingFont || fallback.style.headingFont,
      tableStyle: spec.style?.tableStyle || fallback.style.tableStyle,
    },
  };
}

function collectRequirements(prompt: string, projectName = 'Taolong AI', now: Date) {
  const language = detectLanguage(prompt);
  const documentType = classifyDocumentType(prompt);
  const labels = labelSet(language);
  const title = titleFor(documentType, prompt, language, projectName);
  return {
    prompt,
    projectName: projectName?.trim() || labels.defaultOrganization,
    date: now.toISOString().slice(0, 10),
    language,
    documentType,
    labels,
    title,
  };
}

function buildPlannerInput(prompt: string, requirements: ReturnType<typeof collectRequirements>) {
  const zh = requirements.language === 'zh-CN';
  return {
    systemPrompt: zh
      ? '你是商务 Word 文档规划器。只返回严格 JSON DocumentSpec，不要输出 Markdown 或解释。'
      : 'You are a business Word document planner. Return strict JSON DocumentSpec only, with no Markdown or explanation.',
    userPrompt: JSON.stringify({
      task: zh ? '生成 Word DocumentSpec' : 'Create a Word DocumentSpec',
      prompt,
      documentType: requirements.documentType,
      language: requirements.language,
      requiredStructure: [
        'cover',
        'table of contents',
        'executive summary',
        'hierarchical sections',
        'captioned tables',
        'header/footer',
        'references',
        'appendix',
      ],
    }),
  };
}

function coercePlannedSpec(
  planned: string | Partial<DocumentSpec> | null | undefined,
  requirements: ReturnType<typeof collectRequirements>,
): DocumentSpec | null {
  if (!planned) return null;
  const raw = typeof planned === 'string' ? parseJsonObject(planned) : planned;
  if (!raw || typeof raw !== 'object') return null;
  const rawSpec = raw as Partial<DocumentSpec>;
  const fallback = createDeterministicDocumentSpec(requirements);
  const spec: DocumentSpec = {
    ...fallback,
    ...rawSpec,
    language: rawSpec.language === 'zh-CN' || rawSpec.language === 'en-US' ? rawSpec.language : requirements.language,
    documentType: DOCUMENT_TYPES.includes(rawSpec.documentType as DocumentType) ? rawSpec.documentType as DocumentType : requirements.documentType,
    metadata: {
      ...fallback.metadata,
      ...(isObject(rawSpec.metadata) ? rawSpec.metadata : {}),
    },
    style: {
      ...fallback.style,
      ...(isObject(rawSpec.style) ? rawSpec.style : {}),
    },
    executiveSummary: Array.isArray(rawSpec.executiveSummary) ? rawSpec.executiveSummary.map(String) : fallback.executiveSummary,
    sections: Array.isArray(rawSpec.sections) ? rawSpec.sections as DocumentSection[] : fallback.sections,
    references: Array.isArray(rawSpec.references) ? rawSpec.references.map(String) : fallback.references,
    appendices: Array.isArray(rawSpec.appendices) ? rawSpec.appendices as DocumentSection[] : fallback.appendices,
  };
  return spec;
}

function createDeterministicDocumentSpec(requirements: ReturnType<typeof collectRequirements>): DocumentSpec {
  const { labels, language, documentType } = requirements;
  const builders: Record<DocumentType, () => DocumentSpec> = {
    'consulting-report': () => baseSpec(requirements, [
      section(labels.marketInsight, [
        labels.marketInsightBody,
        labels.marketEvidenceBody,
      ]),
      section(labels.strategy, [
        labels.strategyBody,
        labels.executionBody,
      ], undefined, [strategyTable(labels)]),
      section(labels.roadmap, [
        labels.roadmapBody,
      ], undefined, [roadmapTable(labels)]),
      section(labels.risks, [
        labels.riskBody,
      ], labels.riskBullets),
    ], labels.consultingSummary),
    'meeting-minutes': () => baseSpec(requirements, [
      section(labels.meetingInfo, [labels.meetingInfoBody], undefined, [meetingInfoTable(labels)]),
      section(labels.decisions, [labels.decisionsBody], labels.decisionBullets),
      section(labels.actionItems, [labels.actionItemsBody], undefined, [actionTable(labels)]),
      section(labels.nextSteps, [labels.nextStepsBody]),
    ], labels.meetingSummary),
    'project-proposal': () => baseSpec(requirements, [
      section(labels.background, [labels.backgroundBody, labels.goalBody]),
      section(labels.scope, [labels.scopeBody], labels.scopeBullets),
      section(labels.plan, [labels.planBody], undefined, [roadmapTable(labels)]),
      section(labels.acceptance, [labels.acceptanceBody], labels.acceptanceBullets),
    ], labels.proposalSummary),
    'financial-analysis': () => baseSpec(requirements, [
      section(labels.financialOverview, [labels.financialOverviewBody], undefined, [financialTable(labels)]),
      section(labels.metricAnalysis, [labels.metricAnalysisBody], labels.metricBullets),
      section(labels.cashFlow, [labels.cashFlowBody]),
      section(labels.risks, [labels.financialRiskBody], labels.riskBullets),
    ], labels.financialSummary),
    'healthcare-explainer': () => baseSpec(requirements, [
      section(labels.serviceAudience, [labels.serviceAudienceBody]),
      section(labels.serviceFlow, [labels.serviceFlowBody], labels.serviceFlowBullets),
      section(labels.notices, [labels.noticeBody], labels.noticeBullets),
      section(labels.faq, [labels.faqBody], labels.faqBullets),
    ], labels.healthcareSummary),
    'government-brief': () => baseSpec(requirements, [
      section(labels.conditions, [labels.conditionsBody], labels.conditionsBullets),
      section(labels.materials, [labels.materialsBody], undefined, [materialsTable(labels)]),
      section(labels.process, [labels.processBody], labels.processBullets),
      section(labels.contact, [labels.contactBody]),
    ], labels.governmentSummary),
    'general-business': () => baseSpec(requirements, [
      section(labels.background, [labels.backgroundBody]),
      section(labels.strategy, [labels.strategyBody], labels.scopeBullets),
      section(labels.plan, [labels.planBody], undefined, [roadmapTable(labels)]),
      section(labels.risks, [labels.riskBody], labels.riskBullets),
    ], labels.generalSummary),
  };
  const spec = builders[documentType]();
  return {
    ...spec,
    style: {
      bodyFont: language === 'zh-CN' ? 'Microsoft YaHei' : 'Aptos',
      headingFont: language === 'zh-CN' ? 'Microsoft YaHei' : 'Aptos Display',
      tableStyle: 'TaolongBusinessTable',
    },
  };
}

function baseSpec(
  requirements: ReturnType<typeof collectRequirements>,
  sections: DocumentSection[],
  executiveSummary: string[],
): DocumentSpec {
  const labels = requirements.labels;
  return {
    title: requirements.title,
    language: requirements.language,
    documentType: requirements.documentType,
    audience: labels.defaultAudience,
    metadata: {
      organization: requirements.projectName,
      author: labels.defaultAuthor,
      date: requirements.date,
      confidentiality: labels.confidentiality,
    },
    executiveSummary,
    sections,
    references: labels.references,
    appendices: [
      section(labels.appendixData, [labels.appendixDataBody], undefined, [assumptionTable(labels)]),
      section(labels.appendixTerms, [labels.appendixTermsBody], labels.appendixBullets),
    ],
    style: {
      bodyFont: 'Aptos',
      headingFont: 'Aptos Display',
      tableStyle: 'TaolongBusinessTable',
    },
  };
}

function section(
  title: string,
  paragraphs: string[],
  bullets?: string[],
  tables?: DocumentTable[],
): DocumentSection {
  return {
    title,
    level: 1,
    paragraphs,
    ...(bullets?.length ? { bullets } : {}),
    ...(tables?.length ? { tables } : {}),
  };
}

async function renderDocx(spec: DocumentSpec): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml());
  zip.folder('_rels')?.file('.rels', rootRelsXml());
  zip.folder('docProps')?.file('core.xml', coreXml(spec));
  zip.folder('docProps')?.file('app.xml', appXml());
  const word = zip.folder('word');
  word?.file('document.xml', documentXml(spec));
  word?.file('styles.xml', stylesXml(spec));
  word?.file('numbering.xml', numberingXml());
  word?.file('settings.xml', settingsXml());
  word?.file('header1.xml', headerXml(spec));
  word?.file('footer1.xml', footerXml(spec));
  word?.folder('_rels')?.file('document.xml.rels', documentRelsXml());
  return await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  }) as Buffer;
}

function documentXml(spec: DocumentSpec): string {
  const labels = labelSet(spec.language);
  const parts: string[] = [
    paragraph(spec.title, 'Title'),
    paragraph(spec.metadata.organization, 'Subtitle'),
    paragraph(`${labels.author}: ${spec.metadata.author}    ${labels.date}: ${spec.metadata.date}`, 'Meta'),
    paragraph(`${labels.audience}: ${spec.audience}    ${labels.confidentialityLabel}: ${spec.metadata.confidentiality ?? labels.confidentiality}`, 'Meta'),
    pageBreak(),
    paragraph(labels.toc, 'TOCHeading'),
    ...tocParagraphs(spec, labels),
    pageBreak(),
    paragraph(labels.executiveSummary, 'Heading1'),
    ...spec.executiveSummary.map((line) => paragraph(line, 'BodyText')),
  ];

  for (const item of spec.sections) {
    parts.push(...sectionXml(item));
  }
  if (spec.references.length > 0) {
    parts.push(paragraph(labels.referencesTitle, 'Heading1'));
    spec.references.forEach((ref, index) => parts.push(paragraph(`[${index + 1}] ${ref}`, 'BodyText')));
  }
  if (spec.appendices.length > 0) {
    parts.push(paragraph(labels.appendix, 'Heading1'));
    for (const appendix of spec.appendices) parts.push(...sectionXml({ ...appendix, level: 2 }));
  }

  parts.push(sectionProperties());
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${parts.join('\n')}
  </w:body>
</w:document>`;
}

function sectionXml(sectionSpec: DocumentSection): string[] {
  const style = sectionSpec.level === 1 ? 'Heading1' : sectionSpec.level === 2 ? 'Heading2' : 'Heading3';
  const parts: string[] = [paragraph(sectionSpec.title, style)];
  sectionSpec.paragraphs.forEach((line) => parts.push(paragraph(line, 'BodyText')));
  for (const bullet of sectionSpec.bullets ?? []) parts.push(numberedParagraph(bullet));
  for (const table of sectionSpec.tables ?? []) {
    parts.push(paragraph(table.caption, 'Caption'));
    parts.push(tableXml(table));
  }
  return parts;
}

function tocParagraphs(spec: DocumentSpec, labels: ReturnType<typeof labelSet>): string[] {
  const entries = [
    labels.executiveSummary,
    ...spec.sections.map((item) => item.title),
    labels.referencesTitle,
    labels.appendix,
  ];
  return entries.map((entry, index) => tocParagraph(entry, Math.min(index + 3, 30)));
}

function paragraph(text: string, style = 'BodyText'): string {
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${run(text)}</w:p>`;
}

function numberedParagraph(text: string): string {
  return `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>${run(text)}</w:p>`;
}

function tocParagraph(title: string, page: number): string {
  return `<w:p><w:pPr><w:pStyle w:val="TOC1"/><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9026"/></w:tabs></w:pPr>${run(title)}<w:r><w:tab/></w:r>${run(String(page))}</w:p>`;
}

function pageBreak(): string {
  return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
}

function run(text: string): string {
  return `<w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
}

function tableXml(table: DocumentTable): string {
  const rows = [table.headers, ...table.rows].map((row, rowIndex) =>
    `<w:tr>${row.map((cell) => tableCell(cell, rowIndex === 0)).join('')}</w:tr>`,
  ).join('');
  const grid = table.headers.map(() => '<w:gridCol w:w="2200"/>').join('');
  return `<w:tbl>
    <w:tblPr><w:tblStyle w:val="TaolongBusinessTable"/><w:tblW w:w="0" w:type="auto"/><w:tblLook w:val="04A0" w:firstRow="1" w:noHBand="0" w:noVBand="1"/></w:tblPr>
    <w:tblGrid>${grid}</w:tblGrid>
    ${rows}
  </w:tbl>`;
}

function tableCell(text: string, header: boolean): string {
  const fill = header ? '<w:shd w:fill="E8F1FF"/>' : '';
  const bold = header ? '<w:rPr><w:b/></w:rPr>' : '';
  return `<w:tc><w:tcPr><w:tcW w:w="2200" w:type="dxa"/>${fill}</w:tcPr><w:p><w:r>${bold}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p></w:tc>`;
}

function sectionProperties(): string {
  return `<w:sectPr>
    <w:headerReference w:type="default" r:id="rIdHeader1"/>
    <w:footerReference w:type="default" r:id="rIdFooter1"/>
    <w:pgSz w:w="11906" w:h="16838"/>
    <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
  </w:sectPr>`;
}

function headerXml(spec: DocumentSpec): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:pPr><w:pStyle w:val="Header"/></w:pPr>${run(spec.title)}</w:p>
</w:hdr>`;
}

function footerXml(spec: DocumentSpec): string {
  const labels = labelSet(spec.language);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr>${run(spec.metadata.organization)}${run(`    ${labels.page} `)}<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>
</w:ftr>`;
}

function stylesXml(spec: DocumentSpec): string {
  const bodyFont = escapeXml(spec.style.bodyFont);
  const headingFont = escapeXml(spec.style.headingFont);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${bodyFont}" w:eastAsia="${bodyFont}" w:hAnsi="${bodyFont}"/><w:sz w:val="21"/></w:rPr></w:rPrDefault></w:docDefaults>
  ${style('Title', 'paragraph', 'Title', headingFont, 44, true)}
  ${style('Subtitle', 'paragraph', 'Subtitle', bodyFont, 24, false)}
  ${style('Meta', 'paragraph', 'Meta', bodyFont, 18, false)}
  ${style('Heading1', 'paragraph', 'Heading 1', headingFont, 30, true)}
  ${style('Heading2', 'paragraph', 'Heading 2', headingFont, 26, true)}
  ${style('Heading3', 'paragraph', 'Heading 3', headingFont, 23, true)}
  ${style('TOCHeading', 'paragraph', 'TOC Heading', headingFont, 28, true)}
  ${style('TOC1', 'paragraph', 'TOC 1', bodyFont, 21, false)}
  ${style('BodyText', 'paragraph', 'Body Text', bodyFont, 21, false)}
  ${style('Caption', 'paragraph', 'Caption', bodyFont, 18, true)}
  ${style('ListParagraph', 'paragraph', 'List Paragraph', bodyFont, 21, false)}
  ${style('Header', 'paragraph', 'Header', bodyFont, 18, false)}
  ${style('Footer', 'paragraph', 'Footer', bodyFont, 18, false)}
  <w:style w:type="table" w:styleId="TaolongBusinessTable"><w:name w:val="Taolong Business Table"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideV w:val="single" w:sz="4" w:color="CBD5E1"/></w:tblBorders></w:tblPr></w:style>
</w:styles>`;
}

function style(id: string, type: string, name: string, font: string, size: number, bold: boolean): string {
  return `<w:style w:type="${type}" w:styleId="${id}"><w:name w:val="${escapeXml(name)}"/><w:rPr><w:rFonts w:ascii="${font}" w:eastAsia="${font}" w:hAnsi="${font}"/>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/></w:rPr></w:style>`;
}

function numberingXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
</w:numbering>`;
}

function settingsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:updateFields w:val="true"/></w:settings>`;
}

function contentTypesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;
}

function rootRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;
}

function documentRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdHeader1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`;
}

function coreXml(spec: DocumentSpec): string {
  const created = `${spec.metadata.date}T00:00:00Z`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXml(spec.title)}</dc:title>
  <dc:creator>${escapeXml(spec.metadata.author)}</dc:creator>
  <cp:lastModifiedBy>${escapeXml(spec.metadata.author)}</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${created}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${created}</dcterms:modified>
</cp:coreProperties>`;
}

function appXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Taolong AI</Application></Properties>`;
}

function renderPreviewHtml(spec: DocumentSpec): string {
  const labels = labelSet(spec.language);
  return `<!doctype html>
<html lang="${spec.language === 'zh-CN' ? 'zh-CN' : 'en'}">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(spec.title)} - Word Preview</title>
  <style>
    body { margin: 0; font-family: ${escapeCssFont(spec.style.bodyFont)}, Arial, sans-serif; color: #172033; background: #f6f8fb; }
    main { max-width: 860px; margin: 0 auto; padding: 40px 28px 72px; background: #fff; min-height: 100vh; }
    h1 { font-size: 32px; line-height: 1.25; margin: 0 0 12px; }
    h2 { font-size: 22px; margin: 32px 0 12px; border-bottom: 1px solid #dbe3ef; padding-bottom: 8px; }
    p, li { font-size: 15px; line-height: 1.8; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0 20px; font-size: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; vertical-align: top; }
    th { background: #e8f1ff; text-align: left; }
    .meta { color: #526070; }
    .toc li { display: flex; justify-content: space-between; border-bottom: 1px dotted #aeb8c6; }
    .caption { font-weight: 700; color: #334155; }
  </style>
</head>
<body>
  <main data-document-agent="mvp" data-document-type="${spec.documentType}" data-language="${spec.language}">
    <h1>${escapeHtml(spec.title)}</h1>
    <p class="meta">${escapeHtml(spec.metadata.organization)} · ${escapeHtml(spec.metadata.date)} · ${escapeHtml(spec.audience)}</p>
    <h2>${escapeHtml(labels.toc)}</h2>
    <ol class="toc">${tocParagraphs(spec, labels).map((_, index) => `<li><span>${escapeHtml(index === 0 ? labels.executiveSummary : (spec.sections[index - 1]?.title ?? labels.appendix))}</span><b>${index + 3}</b></li>`).join('')}</ol>
    <h2>${escapeHtml(labels.executiveSummary)}</h2>
    ${spec.executiveSummary.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}
    ${spec.sections.map((item) => sectionHtml(item)).join('')}
    <h2>${escapeHtml(labels.referencesTitle)}</h2>
    <ol>${spec.references.map((ref) => `<li>${escapeHtml(ref)}</li>`).join('')}</ol>
    <h2>${escapeHtml(labels.appendix)}</h2>
    ${spec.appendices.map((item) => sectionHtml(item)).join('')}
  </main>
</body>
</html>`;
}

function sectionHtml(sectionSpec: DocumentSection): string {
  return `<section>
    <h2>${escapeHtml(sectionSpec.title)}</h2>
    ${sectionSpec.paragraphs.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}
    ${sectionSpec.bullets?.length ? `<ol>${sectionSpec.bullets.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ol>` : ''}
    ${(sectionSpec.tables ?? []).map((table) => `<p class="caption">${escapeHtml(table.caption)}</p>${tableHtml(table)}`).join('')}
  </section>`;
}

function tableHtml(table: DocumentTable): string {
  return `<table><thead><tr>${table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${table.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

async function checkDocumentDelivery(
  spec: DocumentSpec,
  docxBuffer: Buffer,
  previewHtml: string,
): Promise<DocumentAgentChecks> {
  const zip = await JSZip.loadAsync(docxBuffer);
  const entries = Object.keys(zip.files);
  const required = [
    '[Content_Types].xml',
    '_rels/.rels',
    'word/document.xml',
    'word/styles.xml',
    'word/numbering.xml',
    'word/settings.xml',
    'word/header1.xml',
    'word/footer1.xml',
    'word/_rels/document.xml.rels',
  ];
  for (const entry of required) {
    if (!entries.includes(entry)) throw new Error(`generated DOCX is missing ${entry}`);
  }
  const documentXmlText = await zip.file('word/document.xml')?.async('text') ?? '';
  if (!documentXmlText.includes(escapeXml(spec.title))) throw new Error('generated DOCX is missing title text');
  const tableCount = spec.sections.reduce((sum, item) => sum + (item.tables?.length ?? 0), 0)
    + spec.appendices.reduce((sum, item) => sum + (item.tables?.length ?? 0), 0);
  return {
    docxBytes: docxBuffer.length,
    previewBytes: Buffer.byteLength(previewHtml, 'utf8'),
    sectionCount: spec.sections.length,
    tableCount,
    headingCount: spec.sections.length + spec.appendices.length + 3,
    hasCover: documentXmlText.includes('w:pStyle w:val="Title"'),
    hasToc: documentXmlText.includes('w:pStyle w:val="TOCHeading"'),
    hasHeaderFooter: entries.includes('word/header1.xml') && entries.includes('word/footer1.xml'),
    hasReferences: spec.references.length > 0,
    hasAppendix: spec.appendices.length > 0,
    chineseFontReady: spec.style.bodyFont.includes('YaHei') || spec.language === 'en-US',
  };
}

function validateTable(table: DocumentTable): void {
  if (!table.caption?.trim()) throw new Error('DocumentSpec table caption is required');
  if (!Array.isArray(table.headers) || table.headers.length < 2) throw new Error('DocumentSpec table needs at least two headers');
  if (!Array.isArray(table.rows) || table.rows.length === 0) throw new Error('DocumentSpec table needs rows');
  for (const row of table.rows) {
    if (row.length !== table.headers.length) throw new Error('DocumentSpec table row width mismatch');
  }
}

function detectLanguage(prompt: string): DocumentLanguage {
  if (/[\u3400-\u9fff]/.test(prompt)) return 'zh-CN';
  return 'en-US';
}

function classifyDocumentType(prompt: string): DocumentType {
  const lower = prompt.toLowerCase();
  if (/会议纪要|minutes|meeting notes/.test(lower)) return 'meeting-minutes';
  if (/项目方案|方案书|proposal|project plan/.test(lower)) return 'project-proposal';
  if (/财务|financial|cash flow|revenue|profit/.test(lower)) return 'financial-analysis';
  if (/医疗|健康|社区居民|慢病|healthcare|medical|patient/.test(lower)) return 'healthcare-explainer';
  if (/政务|办理|材料清单|government|public service/.test(lower)) return 'government-brief';
  if (/咨询|consulting|strategy report|market/.test(lower)) return 'consulting-report';
  return 'general-business';
}

function titleFor(type: DocumentType, prompt: string, language: DocumentLanguage, projectName: string): string {
  const labels = labelSet(language);
  const promptTitle = prompt.match(/[《"]([^《》"]{4,60})[》"]/u)?.[1];
  if (promptTitle) return promptTitle.trim();
  const suffix = labels.typeTitles[type];
  if (language === 'zh-CN') return `${projectName || '淘龙 AI'}${suffix}`;
  return `${projectName || 'Taolong AI'} ${suffix}`;
}

function labelSet(language: DocumentLanguage) {
  if (language === 'en-US') {
    return {
      language,
      defaultOrganization: 'Taolong AI',
      defaultAudience: 'Business decision makers',
      defaultAuthor: 'Taolong AI Document Agent',
      confidentiality: 'Internal draft',
      author: 'Author',
      date: 'Date',
      audience: 'Audience',
      confidentialityLabel: 'Confidentiality',
      page: 'Page',
      toc: 'Table of Contents',
      executiveSummary: 'Executive Summary',
      referencesTitle: 'References',
      appendix: 'Appendix',
      appendixData: 'Appendix A: Assumptions And Data',
      appendixDataBody: 'This appendix records the assumptions used by the draft so reviewers can replace estimates with verified evidence.',
      appendixTerms: 'Appendix B: Terms',
      appendixTermsBody: 'Terms are included to keep the document self-contained during review.',
      appendixBullets: ['Replace placeholders with verified source data', 'Confirm owners and dates before publication'],
      typeTitles: {
        'consulting-report': 'Consulting Report',
        'meeting-minutes': 'Meeting Minutes',
        'project-proposal': 'Project Proposal',
        'financial-analysis': 'Financial Analysis Report',
        'healthcare-explainer': 'Healthcare Service Guide',
        'government-brief': 'Government Service Brief',
        'general-business': 'Business Document',
      } as Record<DocumentType, string>,
      consultingSummary: ['This report frames the business context, decision points, recommended actions, and implementation sequence.', 'The draft is structured for executive review and follow-up refinement with verified data.'],
      meetingSummary: ['These minutes record decisions, owners, and next actions from the meeting.', 'The structure is optimized for fast follow-up and accountability.'],
      proposalSummary: ['This proposal defines the project background, scope, delivery plan, and acceptance criteria.', 'It is intended to align stakeholders before implementation.'],
      financialSummary: ['This analysis highlights revenue, margin, cash-flow, and risk signals.', 'Tables provide a starting structure for verified finance data.'],
      healthcareSummary: ['This guide explains service scope, process, cautions, and common questions in plain language.', 'It is structured for community-facing review and compliance refinement.'],
      governmentSummary: ['This brief explains conditions, required materials, process, timing, and contact paths.', 'It is structured for public-service clarity and operational consistency.'],
      generalSummary: ['This document organizes the brief into decisions, actions, risks, and acceptance points.', 'It can be refined into a formal deliverable after review.'],
      marketInsight: 'Market Insight',
      marketInsightBody: 'The market is moving from isolated tools toward outcome-oriented workflows that combine generation, editing, and delivery.',
      marketEvidenceBody: 'The key question is whether the platform can reduce production friction while preserving professional artifact quality.',
      strategy: 'Strategy Recommendations',
      strategyBody: 'Prioritize high-frequency business scenarios where document quality and turnaround time are both visible to decision makers.',
      executionBody: 'The route should pair automated generation with rendered acceptance checks and human review for high-risk deliverables.',
      roadmap: 'Implementation Roadmap',
      roadmapBody: 'The plan should progress from deterministic templates to model-assisted planning, then to production smoke and sample benchmarks.',
      risks: 'Risks And Controls',
      riskBody: 'Main risks are layout drift, unsupported fonts, weak source evidence, and ambiguous ownership.',
      riskBullets: ['Confirm source data before publication', 'Render DOCX to PDF before acceptance', 'Keep rollback and manual editing paths available'],
      meetingInfo: 'Meeting Information',
      meetingInfoBody: 'The meeting record captures context, attendees, topics, and follow-up cadence.',
      decisions: 'Decisions',
      decisionsBody: 'Decisions should be written as observable commitments rather than discussion summaries.',
      decisionBullets: ['Confirm the project objective', 'Align on priority deliverables', 'Track unresolved questions separately'],
      actionItems: 'Action Items',
      actionItemsBody: 'Action items should include owner, due date, and acceptance signal.',
      nextSteps: 'Next Steps',
      nextStepsBody: 'The next meeting should review completed actions and close open risks.',
      background: 'Background And Goals',
      backgroundBody: 'The project responds to a clear business need and should focus on measurable workflow outcomes.',
      goalBody: 'The goal is to improve delivery quality while reducing manual coordination cost.',
      scope: 'Scope',
      scopeBody: 'The scope defines what will be delivered, what remains excluded, and which dependencies must be resolved.',
      scopeBullets: ['Define MVP deliverables', 'Clarify non-goals', 'Confirm acceptance evidence'],
      plan: 'Plan And Timeline',
      planBody: 'Implementation should use staged gates so quality evidence is collected before expansion.',
      acceptance: 'Acceptance Criteria',
      acceptanceBody: 'Acceptance requires generated files, rendered output, and reviewable evidence.',
      acceptanceBullets: ['DOCX opens successfully', 'PDF rendering is clean', 'Tables and headings remain readable'],
      financialOverview: 'Financial Overview',
      financialOverviewBody: 'Financial review should separate revenue, cost, gross margin, and cash-flow signals.',
      metricAnalysis: 'Metric Analysis',
      metricAnalysisBody: 'Metrics should be read together so growth quality is not confused with topline movement.',
      metricBullets: ['Track revenue quality', 'Compare margin trend', 'Review cash-flow pressure'],
      cashFlow: 'Cash Flow',
      cashFlowBody: 'Cash-flow analysis should identify timing gaps and operational buffers.',
      financialRiskBody: 'Risks include delayed collection, cost variance, and one-off revenue concentration.',
      serviceAudience: 'Service Audience',
      serviceAudienceBody: 'The service is written for readers who need clear instructions without technical jargon.',
      serviceFlow: 'Service Flow',
      serviceFlowBody: 'The process should be easy to follow and should highlight when professional consultation is needed.',
      serviceFlowBullets: ['Register basic information', 'Receive initial assessment', 'Follow up through scheduled service points'],
      notices: 'Important Notices',
      noticeBody: 'Notices should be plain, specific, and separated from optional background material.',
      noticeBullets: ['Protect privacy', 'Do not replace professional diagnosis', 'Seek help when symptoms worsen'],
      faq: 'FAQ',
      faqBody: 'Common questions should be answered with short, actionable guidance.',
      faqBullets: ['Who can use the service?', 'What materials are needed?', 'How is privacy protected?'],
      conditions: 'Eligibility Conditions',
      conditionsBody: 'Conditions should be listed before the process so users can self-check quickly.',
      conditionsBullets: ['Confirm applicant identity', 'Confirm service scope', 'Prepare required materials'],
      materials: 'Required Materials',
      materialsBody: 'Materials should be concrete and grouped by whether they are mandatory or optional.',
      process: 'Process And Timing',
      processBody: 'The process should describe submission, review, feedback, and completion.',
      processBullets: ['Submit materials', 'Receive review result', 'Complete follow-up confirmation'],
      contact: 'Contact And Support',
      contactBody: 'Provide a clear consultation path and update channel.',
      references: ['Internal business brief or user-provided prompt', 'Generated draft pending human verification'],
    };
  }
  return {
    language,
    defaultOrganization: '淘龙 AI',
    defaultAudience: '业务负责人、项目经理与评审人员',
    defaultAuthor: '淘龙 AI 文档助手',
    confidentiality: '内部草稿',
    author: '作者',
    date: '日期',
    audience: '读者',
    confidentialityLabel: '密级',
    page: '第',
    toc: '目录',
    executiveSummary: '执行摘要',
    referencesTitle: '引用与依据',
    appendix: '附录',
    appendixData: '附录 A：假设与数据',
    appendixDataBody: '本附录记录草稿采用的关键假设，便于后续用真实数据替换。',
    appendixTerms: '附录 B：术语说明',
    appendixTermsBody: '术语说明用于降低跨部门评审时的理解成本。',
    appendixBullets: ['发布前替换为已核验的数据来源', '确认负责人、时间和验收口径'],
    typeTitles: {
      'consulting-report': '咨询报告',
      'meeting-minutes': '会议纪要',
      'project-proposal': '项目方案书',
      'financial-analysis': '财务分析报告',
      'healthcare-explainer': '服务说明文档',
      'government-brief': '政务事项办理说明',
      'general-business': '商务文档',
    } as Record<DocumentType, string>,
    consultingSummary: ['本报告围绕业务背景、关键判断、行动建议和推进节奏展开，适合管理层快速评审。', '文档采用封面、目录、摘要、章节、表格和附录结构，便于后续补充真实数据和案例。'],
    meetingSummary: ['本纪要沉淀会议结论、行动项、负责人和截止时间，避免会后信息散落。', '结构重点放在可执行事项和待确认问题，便于下一次例会直接复盘。'],
    proposalSummary: ['本方案书说明项目背景、目标、范围、计划、交付物和验收标准。', '文档目标是先统一相关方预期，再进入实施拆解和资源排期。'],
    financialSummary: ['本分析报告围绕收入、成本、毛利、现金流和风险提示展开。', '表格用于承载后续真实财务数据，当前草稿保留清晰的分析口径。'],
    healthcareSummary: ['本说明文档面向社区居民，用通俗语言解释服务对象、流程、注意事项和常见问题。', '文档强调隐私保护、风险提示和必要时寻求专业帮助。'],
    governmentSummary: ['本说明文档围绕办理条件、材料清单、流程、时限和咨询方式展开。', '结构目标是让申请人先自查条件，再准备材料并按流程办理。'],
    generalSummary: ['本文档将用户需求整理为背景、策略、计划、风险和验收要点。', '后续可在此基础上补充数据、责任人和正式发布格式。'],
    marketInsight: '市场洞察',
    marketInsightBody: '市场正在从单点工具转向结果导向的业务流程，用户更关心可交付文件的质量和速度。',
    marketEvidenceBody: '关键判断不只是生成速度，而是平台能否稳定输出可审阅、可下载、可复用的专业文档。',
    strategy: '策略建议',
    strategyBody: '优先选择高频商务场景，围绕报告、方案、纪要和说明文档建立稳定模板与验收标准。',
    executionBody: '路线应把自动生成、真实渲染检查和人工页面审阅组合起来，避免只看结构分数。',
    roadmap: '实施路线图',
    roadmapBody: '推进节奏建议从确定性模板开始，再接入模型规划，最后建立样本集和生产 smoke。',
    risks: '风险与控制',
    riskBody: '主要风险来自版式漂移、字体缺失、数据未经核验和责任边界不清。',
    riskBullets: ['发布前核验数据来源', '验收必须将 DOCX 转 PDF 后逐页检查', '保留人工编辑和回滚路径'],
    meetingInfo: '会议信息',
    meetingInfoBody: '会议信息用于记录会议背景、参会角色、议题范围和后续节奏。',
    decisions: '会议决议',
    decisionsBody: '决议应写成可观察的承诺，而不是泛泛的讨论摘要。',
    decisionBullets: ['确认项目目标和优先级', '明确近期交付物', '将待确认问题单独跟踪'],
    actionItems: '行动项',
    actionItemsBody: '行动项需要包含负责人、截止时间和验收信号。',
    nextSteps: '下一步',
    nextStepsBody: '下一次会议应直接复盘行动项完成情况，并关闭关键风险。',
    background: '背景与目标',
    backgroundBody: '项目回应明确的业务需求，重点应放在可衡量的流程改进和交付质量。',
    goalBody: '目标是在减少手工协调成本的同时，提高交付物的一致性和专业度。',
    scope: '范围说明',
    scopeBody: '范围应清楚说明本阶段交付、不做事项和依赖条件。',
    scopeBullets: ['定义 MVP 交付物', '明确非目标事项', '确认验收证据'],
    plan: '计划与排期',
    planBody: '实施应采用分阶段 gate，先收集质量证据，再扩展能力边界。',
    acceptance: '验收标准',
    acceptanceBody: '验收需要同时包含生成文件、渲染结果和可审阅证据。',
    acceptanceBullets: ['DOCX 可以正常打开', 'PDF 渲染页面干净', '表格与标题层级保持可读'],
    financialOverview: '财务概览',
    financialOverviewBody: '财务分析应拆分收入、成本、毛利和现金流信号，避免只看单一指标。',
    metricAnalysis: '指标分析',
    metricAnalysisBody: '指标需要联动判断，避免把短期收入波动误判为健康增长。',
    metricBullets: ['跟踪收入质量', '比较毛利趋势', '审视现金流压力'],
    cashFlow: '现金流分析',
    cashFlowBody: '现金流分析应识别回款周期、支出节奏和必要的运营缓冲。',
    financialRiskBody: '风险包括回款延迟、成本波动和一次性收入占比过高。',
    serviceAudience: '服务对象',
    serviceAudienceBody: '服务说明应面向普通读者，避免专业术语堆叠。',
    serviceFlow: '服务流程',
    serviceFlowBody: '流程需要易于跟随，并在需要专业咨询时明确提醒。',
    serviceFlowBullets: ['登记基础信息', '接受初步评估', '按计划完成后续服务'],
    notices: '注意事项',
    noticeBody: '注意事项应简短、明确，并与背景信息分开呈现。',
    noticeBullets: ['保护个人隐私', '不替代专业诊断', '症状加重时及时求助'],
    faq: '常见问题',
    faqBody: '常见问题应以短答案提供可执行指引。',
    faqBullets: ['谁可以使用服务？', '需要准备哪些材料？', '隐私如何保护？'],
    conditions: '办理条件',
    conditionsBody: '办理条件应放在流程之前，方便申请人先完成自查。',
    conditionsBullets: ['确认申请人身份', '确认事项适用范围', '准备必要材料'],
    materials: '材料清单',
    materialsBody: '材料清单应区分必需材料和可选补充材料。',
    process: '办理流程与时限',
    processBody: '流程应说明提交、审核、反馈和办结节点。',
    processBullets: ['提交材料', '接收审核结果', '完成后续确认'],
    contact: '咨询方式',
    contactBody: '提供清晰的咨询路径和信息更新渠道。',
    references: ['用户输入需求或内部业务简报', 'AI 生成草稿，发布前需人工核验'],
  };
}

function strategyTable(labels: ReturnType<typeof labelSet>): DocumentTable {
  return {
    caption: labels.language === 'en-US' ? 'Table 1 Strategy Priorities' : '表 1 策略优先级',
    headers: labels.language === 'en-US' ? ['Priority', 'Action', 'Evidence'] : ['优先级', '行动', '验收证据'],
    rows: labels.language === 'en-US'
      ? [['High', 'Stabilize document templates', 'DOCX and PDF render pass'], ['Medium', 'Add planner assist', 'Sample benchmark improves']]
      : [['高', '固化文档模板', 'DOCX 与 PDF 渲染通过'], ['中', '接入模型规划', '样本集基准改善']],
  };
}

function roadmapTable(labels: ReturnType<typeof labelSet>): DocumentTable {
  return {
    caption: labels.language === 'en-US' ? 'Table 2 Roadmap' : '表 2 实施路线图',
    headers: labels.language === 'en-US' ? ['Phase', 'Deliverable', 'Acceptance'] : ['阶段', '交付物', '验收方式'],
    rows: labels.language === 'en-US'
      ? [['MVP', 'DOCX generator', 'Structure tests pass'], ['Render', 'PDF and PNG review', 'Page screenshots pass'], ['Release', 'Public smoke', 'Download and inspect sample']]
      : [['MVP', 'DOCX 生成器', '结构测试通过'], ['渲染', 'PDF 与 PNG 检查', '页面截图通过'], ['发布', '公开 smoke', '下载并检查样本']],
  };
}

function meetingInfoTable(labels: ReturnType<typeof labelSet>): DocumentTable {
  return {
    caption: labels.language === 'en-US' ? 'Table 1 Meeting Metadata' : '表 1 会议元信息',
    headers: labels.language === 'en-US' ? ['Item', 'Content'] : ['项目', '内容'],
    rows: labels.language === 'en-US'
      ? [['Meeting goal', 'Align decisions and action items'], ['Cadence', 'Weekly review']]
      : [['会议目标', '同步决策与行动项'], ['会议节奏', '每周复盘']],
  };
}

function actionTable(labels: ReturnType<typeof labelSet>): DocumentTable {
  return {
    caption: labels.language === 'en-US' ? 'Table 2 Action Items' : '表 2 行动项',
    headers: labels.language === 'en-US' ? ['Action', 'Owner', 'Due'] : ['事项', '负责人', '截止时间'],
    rows: labels.language === 'en-US'
      ? [['Confirm scope', 'Project owner', 'This week'], ['Prepare evidence', 'Delivery owner', 'Next review']]
      : [['确认范围', '项目负责人', '本周内'], ['准备验收证据', '交付负责人', '下次评审']],
  };
}

function financialTable(labels: ReturnType<typeof labelSet>): DocumentTable {
  return {
    caption: labels.language === 'en-US' ? 'Table 1 Financial Snapshot' : '表 1 财务指标快照',
    headers: labels.language === 'en-US' ? ['Metric', 'Current', 'Comment'] : ['指标', '本期', '说明'],
    rows: labels.language === 'en-US'
      ? [['Revenue', 'To verify', 'Replace with finance data'], ['Gross margin', 'To verify', 'Track trend'], ['Cash flow', 'To verify', 'Review timing']]
      : [['收入', '待核验', '替换为财务数据'], ['毛利率', '待核验', '跟踪趋势'], ['现金流', '待核验', '审视周期']],
  };
}

function materialsTable(labels: ReturnType<typeof labelSet>): DocumentTable {
  return {
    caption: labels.language === 'en-US' ? 'Table 1 Required Materials' : '表 1 材料清单',
    headers: labels.language === 'en-US' ? ['Material', 'Required', 'Notes'] : ['材料', '是否必需', '说明'],
    rows: labels.language === 'en-US'
      ? [['Identity document', 'Yes', 'Use valid original or copy'], ['Application form', 'Yes', 'Fill required fields'], ['Supporting evidence', 'Optional', 'Provide when applicable']]
      : [['身份证明', '是', '提供有效原件或复印件'], ['申请表', '是', '填写必要字段'], ['补充证明', '否', '按事项需要提供']],
  };
}

function assumptionTable(labels: ReturnType<typeof labelSet>): DocumentTable {
  return {
    caption: labels.language === 'en-US' ? 'Appendix Table Assumptions' : '附录表 假设清单',
    headers: labels.language === 'en-US' ? ['Assumption', 'Owner', 'Status'] : ['假设', '负责人', '状态'],
    rows: labels.language === 'en-US'
      ? [['Prompt context is sufficient for draft', 'Reviewer', 'Pending verification'], ['Render tools are available for acceptance', 'Operator', 'Pending verification']]
      : [['用户需求足以生成初稿', '评审人', '待核验'], ['验收环境具备渲染工具', '操作人', '待核验']],
  };
}

function normalizeSections(input: DocumentSection[] | undefined, fallback: DocumentSection[]): DocumentSection[] {
  const source = Array.isArray(input) && input.length >= 3 ? input : fallback;
  return source.slice(0, 8).map((sectionSpec, index) => ({
    title: trimText(sectionSpec.title, 72) || fallback[index]?.title || `Section ${index + 1}`,
    level: [1, 2, 3].includes(sectionSpec.level) ? sectionSpec.level : 1,
    paragraphs: normalizeLines(sectionSpec.paragraphs, fallback[index]?.paragraphs ?? ['Content pending review.'], 1, 4, 220),
    bullets: sectionSpec.bullets ? normalizeLines(sectionSpec.bullets, [], 0, 6, 120) : undefined,
    tables: sectionSpec.tables?.filter(isValidTable).slice(0, 2),
  }));
}

function normalizeLines(input: unknown, fallback: string[], min: number, max: number, maxLength: number): string[] {
  const values = Array.isArray(input)
    ? input.map((item) => trimText(String(item), maxLength)).filter(Boolean)
    : [];
  const resolved = values.length >= min ? values : fallback;
  return resolved.slice(0, max).map((item) => trimText(item, maxLength)).filter(Boolean);
}

function isValidTable(table: DocumentTable): boolean {
  try {
    validateTable(table);
    return true;
  } catch {
    return false;
  }
}

function trimText(value: string, max: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, max).trim();
}

function parseJsonObject(value: string): unknown {
  const trimmed = value.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  return JSON.parse(trimmed);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function slugify(value: string, fallback: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return slug || fallback;
}

function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value: string): string {
  return escapeXml(value);
}

function escapeCssFont(value: string): string {
  return `"${value.replace(/"/g, '')}"`;
}
