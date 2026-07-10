export type ChatRunTimeoutEnv = NodeJS.ProcessEnv | Record<string, string | undefined>;

export const DEFAULT_CHAT_RUN_INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000;
export const MAX_CHAT_RUN_INACTIVITY_TIMEOUT_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_CHAT_RUN_SHUTDOWN_GRACE_MS = 3_000;

export function resolveChatRunInactivityTimeoutMs(env: ChatRunTimeoutEnv = process.env): number {
  const raw = Number(env.OD_CHAT_RUN_INACTIVITY_TIMEOUT_MS);
  // This watchdog observes child stdout/stderr/SSE activity, not real CPU or
  // filesystem progress. Keep the default long enough for agents that spend
  // several minutes silently writing large artifacts.
  if (!Number.isFinite(raw)) return DEFAULT_CHAT_RUN_INACTIVITY_TIMEOUT_MS;
  // Node clamps delays larger than a signed 32-bit integer down to 1ms, which
  // makes an oversized override fail almost immediately while reporting a huge
  // timeout. Keep explicit overrides bounded to a practical, timer-safe value.
  return Math.min(MAX_CHAT_RUN_INACTIVITY_TIMEOUT_MS, Math.max(0, Math.floor(raw)));
}

export function resolveChatRunShutdownGraceMs(env: ChatRunTimeoutEnv = process.env): number {
  const raw = Number(env.OD_CHAT_RUN_SHUTDOWN_GRACE_MS);
  if (!Number.isFinite(raw)) return DEFAULT_CHAT_RUN_SHUTDOWN_GRACE_MS;
  return Math.max(0, Math.floor(raw));
}

type ChatRunWatchdogChild = {
  killed?: boolean;
  kill(signal: string): unknown;
};

type ChatRunWatchdogAcpSession = {
  abort?: () => unknown;
};

type ChatRunInactivityWatchdogOptions = {
  inactivityTimeoutMs: number;
  inactivityKillGraceMs?: number;
  isCanceled(): boolean;
  isTerminal(): boolean;
  getChild(): ChatRunWatchdogChild | null | undefined;
  getAcpSession(): ChatRunWatchdogAcpSession | null | undefined;
  send(event: 'error', data: unknown): void;
  createSseErrorPayload(
    code: 'AGENT_EXECUTION_FAILED',
    message: string,
    options: { retryable: boolean },
  ): unknown;
  finishFailed(): void;
};

export function createChatRunInactivityWatchdog(options: ChatRunInactivityWatchdogOptions) {
  const inactivityKillGraceMs =
    options.inactivityKillGraceMs ?? DEFAULT_CHAT_RUN_SHUTDOWN_GRACE_MS;
  let inactivityTimer: NodeJS.Timeout | null = null;

  const clearInactivityWatchdog = () => {
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
  };

  const scheduleForcedChildShutdown = () => {
    if (!options.getChild()) return;
    setTimeout(() => {
      const child = options.getChild();
      if (child && !child.killed) child.kill('SIGTERM');
    }, inactivityKillGraceMs).unref?.();
    setTimeout(() => {
      const child = options.getChild();
      if (child && !child.killed) child.kill('SIGKILL');
    }, inactivityKillGraceMs * 2).unref?.();
  };

  const failForInactivity = () => {
    if (options.isCanceled() || options.isTerminal()) return;
    const message = `Agent stalled without emitting any new output for ${Math.round(options.inactivityTimeoutMs / 1000)}s. The model or CLI likely hung while generating. Retry the turn or pick a different model.`;
    clearInactivityWatchdog();
    options.send(
      'error',
      options.createSseErrorPayload('AGENT_EXECUTION_FAILED', message, {
        retryable: true,
      }),
    );
    options.finishFailed();
    const acpSession = options.getAcpSession();
    if (acpSession?.abort) {
      acpSession.abort();
    }
    const child = options.getChild();
    if (child && !child.killed) child.kill('SIGTERM');
    scheduleForcedChildShutdown();
  };

  const noteAgentActivity = () => {
    if (options.inactivityTimeoutMs <= 0) return;
    clearInactivityWatchdog();
    inactivityTimer = setTimeout(failForInactivity, options.inactivityTimeoutMs);
    inactivityTimer.unref?.();
  };

  return {
    clearInactivityWatchdog,
    noteAgentActivity,
  };
}
