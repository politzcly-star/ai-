export type ChatRunMetadataBody = {
  agentId?: unknown;
  message?: unknown;
  currentPrompt?: unknown;
  projectId?: unknown;
  conversationId?: unknown;
  assistantMessageId?: unknown;
  clientRequestId?: unknown;
  model?: unknown;
  reasoning?: unknown;
  skillId?: unknown;
  designSystemId?: unknown;
};

export type ChatRunMetadataTarget = {
  agentId?: string;
  userPrompt?: string;
  projectId?: string;
  conversationId?: string;
  assistantMessageId?: string;
  clientRequestId?: string;
  model?: string;
  reasoning?: string;
  skillId?: string;
  designSystemId?: string;
};

export type TelemetryPromptFromRunRequest = (
  message: unknown,
  currentPrompt: unknown,
) => unknown;

export function applyChatRunMetadata(
  run: ChatRunMetadataTarget,
  chatBody: ChatRunMetadataBody | null | undefined,
  telemetryPromptFromRunRequest: TelemetryPromptFromRunRequest,
) {
  const {
    agentId,
    message,
    currentPrompt,
    projectId,
    conversationId,
    assistantMessageId,
    clientRequestId,
    model,
    reasoning,
    skillId,
    designSystemId,
  } = chatBody || {};

  if (typeof projectId === 'string' && projectId) run.projectId = projectId;
  if (typeof conversationId === 'string' && conversationId)
    run.conversationId = conversationId;
  if (typeof assistantMessageId === 'string' && assistantMessageId)
    run.assistantMessageId = assistantMessageId;
  if (typeof clientRequestId === 'string' && clientRequestId)
    run.clientRequestId = clientRequestId;
  if (typeof agentId === 'string' && agentId) run.agentId = agentId;
  // Stash the original user prompt + per-turn config so the
  // langfuse-bridge report path can include them without reaching back
  // into chatBody across the createChatRunService boundary. Each field
  // is optional and only set when the chat body actually carried it.
  const telemetryPrompt = telemetryPromptFromRunRequest(message, currentPrompt);
  if (typeof telemetryPrompt === 'string') run.userPrompt = telemetryPrompt;
  if (typeof model === 'string' && model) run.model = model;
  if (typeof reasoning === 'string' && reasoning) run.reasoning = reasoning;
  if (typeof skillId === 'string' && skillId) run.skillId = skillId;
  if (typeof designSystemId === 'string' && designSystemId)
    run.designSystemId = designSystemId;
}
