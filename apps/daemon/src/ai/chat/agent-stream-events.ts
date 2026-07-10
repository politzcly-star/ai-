const SUBSTANTIVE_AGENT_EVENT_TYPES = new Set([
  'text_delta',
  'thinking_delta',
  'tool_use',
  'tool_result',
  'artifact',
]);

interface AgentStreamEventForwarderInput {
  clearInactivityWatchdog(): void;
  createSseErrorPayload(
    code: string,
    message: string,
    init?: Record<string, unknown>,
  ): unknown;
  noteAgentActivity(): void;
  send(event: string, data: unknown): void;
}

type AgentStreamEvent = {
  type?: string;
  message?: unknown;
  raw?: unknown;
  [key: string]: unknown;
};

export function createAgentStreamEventForwarder({
  clearInactivityWatchdog,
  createSseErrorPayload,
  noteAgentActivity,
  send,
}: AgentStreamEventForwarderInput) {
  let agentStreamError: string | null = null;
  let agentProducedOutput = false;

  return {
    sendAgentEvent(ev: AgentStreamEvent | null | undefined): void {
      if (ev?.type === 'error') {
        if (agentStreamError) return;
        agentStreamError = String(ev.message || 'Agent stream error');
        clearInactivityWatchdog();
        send(
          'error',
          createSseErrorPayload('AGENT_EXECUTION_FAILED', agentStreamError, {
            details: ev.raw ? { raw: ev.raw } : undefined,
            retryable: false,
          }),
        );
        return;
      }
      noteAgentActivity();
      if (ev?.type && SUBSTANTIVE_AGENT_EVENT_TYPES.has(ev.type)) {
        agentProducedOutput = true;
      }
      send('agent', ev);
    },
    getAgentStreamError(): string | null {
      return agentStreamError;
    },
    hasAgentProducedOutput(): boolean {
      return agentProducedOutput;
    },
  };
}
