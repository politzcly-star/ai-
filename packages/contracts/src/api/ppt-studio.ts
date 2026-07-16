/** Public, owner-scoped PPT Studio DTOs. Audit payloads never cross this boundary. */
export type PptCustomerVisualSystemId = 'clean-geometric' | 'executive-editorial';

export interface PptDesignRunGenerateInput {
  agentId: 'ppt';
  action: 'generate';
  prompt: string;
  ticketId?: string;
  visualSystemId?: PptCustomerVisualSystemId;
}

export type PptDesignRunStatus =
  | 'created' | 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted';

export interface PptDesignRunOutput {
  artifactId: string;
  revisionId: string;
}

export interface PptDesignRunResponse {
  runId: string;
  status: PptDesignRunStatus;
  ticketId: string;
  traceId: string;
  output?: PptDesignRunOutput;
  error?: { code: 'PROVIDER_TIMEOUT' | 'PROVIDER_RATE_LIMITED' | 'INVALID_MODEL_OUTPUT' | 'RENDER_FAILED' | 'CANCELLED' };
}

export interface PptWorkflowEvent {
  runId: string;
  sequence: number;
  timestamp: string;
  stage: string;
  kind: 'started' | 'completed' | 'failed' | 'cancelled' | 'interrupted';
}

export interface PptRevisionSummary {
  id: string;
  versionNumber: number;
  createdAt: number;
  files: { pptx: string; preview: string };
  slideIds: string[];
}

export interface PptArtifactSummary {
  id: string;
  currentRevision: PptRevisionSummary;
}
