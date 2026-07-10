type ChatRunChildLifecycleChild = {
  on(event: 'error', listener: (err: Error) => void): unknown;
  on(event: 'close', listener: (code: number | null, signal: string | null) => void): unknown;
};

type ChatRunLifecycleStatus = 'succeeded' | 'failed' | 'canceled';

type ChatRunLifecycleRun = {
  cancelRequested?: boolean;
};

type ChatRunLifecycleAcpSession = {
  hasFatalError?: () => boolean;
} | null;

type ChatRunLifecycleAgentStreamEvents = {
  getAgentStreamError(): string | null;
  hasAgentProducedOutput(): boolean;
};

type AttachChatChildLifecycleHandlersOptions = {
  DAEMON_AGENT_EXECUTION_FAILED_MESSAGE: string;
  acpSession: ChatRunLifecycleAcpSession;
  agentStreamEvents: ChatRunLifecycleAgentStreamEvents;
  child: ChatRunChildLifecycleChild;
  clearInactivityWatchdog(): void;
  createSseErrorPayload(code: string, message: string, init?: Record<string, unknown>): unknown;
  finish(
    run: ChatRunLifecycleRun,
    status: ChatRunLifecycleStatus,
    code: number | null,
    signal: string | null,
  ): void;
  revokeToolToken(reason: 'child_exit'): void;
  run: ChatRunLifecycleRun;
  runId: string;
  send(event: string, data: unknown): void;
  trackingSubstantiveOutput: boolean;
  unregisterChatAgentEventSink(): void;
};

const EMPTY_AGENT_OUTPUT_MESSAGE =
  'AI \u52a9\u624b\u6ca1\u6709\u8fd4\u56de\u53ef\u5c55\u793a\u7684\u5185\u5bb9\uff0c\u672c\u6b21\u8c03\u7528\u5df2\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u6216\u5207\u6362\u5176\u4ed6\u6a21\u578b\u3002';

export function attachChatChildLifecycleHandlers(
  options: AttachChatChildLifecycleHandlersOptions,
): void {
  const {
    DAEMON_AGENT_EXECUTION_FAILED_MESSAGE,
    acpSession,
    agentStreamEvents,
    child,
    clearInactivityWatchdog,
    createSseErrorPayload,
    finish,
    revokeToolToken,
    run,
    runId,
    send,
    trackingSubstantiveOutput,
    unregisterChatAgentEventSink,
  } = options;

  child.on('error', (err) => {
    clearInactivityWatchdog();
    revokeToolToken('child_exit');
    unregisterChatAgentEventSink();
    console.error(`[chat] child process error run=${runId}:`, err);
    send(
      'error',
      createSseErrorPayload(
        'AGENT_EXECUTION_FAILED',
        DAEMON_AGENT_EXECUTION_FAILED_MESSAGE,
        { retryable: true },
      ),
    );
    finish(run, 'failed', 1, null);
  });

  child.on('close', (code, signal) => {
    clearInactivityWatchdog();
    revokeToolToken('child_exit');
    unregisterChatAgentEventSink();
    if (acpSession?.hasFatalError?.()) {
      return finish(run, 'failed', code ?? 1, signal ?? null);
    }
    if (agentStreamEvents.getAgentStreamError()) {
      return finish(run, 'failed', code ?? 1, signal ?? null);
    }
    if (
      code === 0 &&
      !run.cancelRequested &&
      trackingSubstantiveOutput &&
      !agentStreamEvents.hasAgentProducedOutput()
    ) {
      send(
        'error',
        createSseErrorPayload('AGENT_EXECUTION_FAILED', EMPTY_AGENT_OUTPUT_MESSAGE, {
          retryable: true,
        }),
      );
      return finish(run, 'failed', code, signal);
    }
    const status = run.cancelRequested ? 'canceled' : code === 0 ? 'succeeded' : 'failed';
    if (status === 'failed') {
      send(
        'error',
        createSseErrorPayload(
          'AGENT_EXECUTION_FAILED',
          DAEMON_AGENT_EXECUTION_FAILED_MESSAGE,
          { retryable: true },
        ),
      );
    }
    finish(run, status, code, signal);
  });
}
