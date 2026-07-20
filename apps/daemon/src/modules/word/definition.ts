export const WORD_DOCUMENT_ARTIFACT_NAME = 'document.docx';
export const WORD_PREVIEW_ARTIFACT_NAME = 'document.html';

export interface WordRequest {
  projectId: string;
  projectName: string;
  requirement: string;
}

export interface WordArtifact {
  name: string;
  content: Buffer | string;
}

export interface WordArtifacts {
  document: WordArtifact;
  preview: WordArtifact;
}
