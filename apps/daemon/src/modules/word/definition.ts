export const WORD_DOCUMENT_ARTIFACT_NAME = 'document.docx';
export const WORD_PREVIEW_ARTIFACT_NAME = 'document.html';

export const WORD_STYLE_IDS = ['business-brief', 'formal-report'] as const;
export type WordStyleId = typeof WORD_STYLE_IDS[number];

export interface WordRequest {
  projectId: string;
  projectName: string;
  requirement: string;
  styleId?: WordStyleId;
}

export interface ReportPlanTable {
  headers: string[];
  rows: string[][];
}

export interface ReportPlanMetadata {
  date?: string;
  version?: string;
  status?: string;
}

export type ReportPlanBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'numberedSteps'; items: string[] }
  | { type: 'callout'; title: string; text: string }
  | { type: 'table'; table: ReportPlanTable };

export interface ReportPlanSection {
  heading: string;
  blocks: ReportPlanBlock[];
}

/** Structured content only. Rendering markup is deliberately not part of this contract. */
export interface ReportPlan {
  styleId: WordStyleId;
  title: string;
  subtitle: string;
  documentType: string;
  audience: string;
  purpose: string;
  metadata?: ReportPlanMetadata;
  executiveSummary: string;
  sections: ReportPlanSection[];
  conclusion: string;
  nextActions: string[];
}

export interface WordTextProvider {
  generateText(input: {
    systemPrompt: string;
    userPrompt: string;
    maxTokens?: number;
    temperature?: number;
    timeoutMs?: number;
  }): Promise<string>;
}

export interface ReportPlanComposer {
  compose(input: WordRequest): Promise<ReportPlan>;
}

export interface WordArtifact {
  name: string;
  content: Buffer | string;
}

export interface WordArtifacts {
  document: WordArtifact;
  preview: WordArtifact;
}
