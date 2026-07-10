import type { AppVersionInfo } from '../../app-version.js';
import { reportRunCompletedFromDaemon } from '../../langfuse-bridge.js';

const TERMINAL_RUN_STATUSES = new Set(['succeeded', 'failed', 'canceled']);

export const RUN_COMPLETION_REPORT_TTL_MS = 30 * 60 * 1000;

export function shouldReportRunCompletedFromMessage(
  saved: Record<string, unknown> | null | undefined,
  body: Record<string, unknown> = {},
): boolean {
  return Boolean(
    saved &&
      saved.runId &&
      typeof saved.runStatus === 'string' &&
      TERMINAL_RUN_STATUSES.has(saved.runStatus) &&
      body?.telemetryFinalized === true,
  );
}

type RunRecord = Parameters<typeof reportRunCompletedFromDaemon>[0]['run'];

type RunLookup = {
  get: (runId: string) => RunRecord | null | undefined;
};

type TimeoutHandle = ReturnType<typeof setTimeout> & {
  unref?: () => void;
};

export interface ProjectConversationRunCompletionReporterOptions {
  db: unknown;
  dataDir: string;
  runs: RunLookup;
  getAppVersion: () => AppVersionInfo | null;
  ttlMs?: number;
  reportRunCompleted?: typeof reportRunCompletedFromDaemon;
  setTimeoutImpl?: (
    callback: () => void,
    ms: number,
  ) => TimeoutHandle;
  warn?: typeof console.warn;
}

export interface ProjectConversationRunCompletionReportInput {
  savedMessage: Record<string, unknown> | null | undefined;
  requestBody?: Record<string, unknown>;
}

export type ProjectConversationRunCompletionReporter = (
  input: ProjectConversationRunCompletionReportInput,
) => boolean;

export function createProjectConversationRunCompletionReporter({
  db,
  dataDir,
  runs,
  getAppVersion,
  ttlMs = RUN_COMPLETION_REPORT_TTL_MS,
  reportRunCompleted = reportRunCompletedFromDaemon,
  setTimeoutImpl = setTimeout,
  warn = console.warn,
}: ProjectConversationRunCompletionReporterOptions): ProjectConversationRunCompletionReporter {
  const reportedRuns = new Set<string>();

  const warnReportFailure = (err: unknown) => {
    warn('[langfuse-bridge] report failed:', String(err));
  };

  return ({ savedMessage, requestBody = {} }) => {
    if (!shouldReportRunCompletedFromMessage(savedMessage, requestBody)) {
      return false;
    }

    const runId = savedMessage!.runId as string;
    if (reportedRuns.has(runId)) {
      return false;
    }

    const run = runs.get(runId);
    if (!run) {
      return false;
    }

    reportedRuns.add(runId);
    const timer = setTimeoutImpl(() => {
      reportedRuns.delete(runId);
    }, ttlMs);
    timer.unref?.();

    try {
      const report = reportRunCompleted({
        db,
        dataDir,
        run,
        persistedRunStatus: savedMessage!.runStatus as string,
        persistedEndedAt:
          typeof savedMessage!.endedAt === 'number'
            ? (savedMessage!.endedAt as number)
            : undefined,
        appVersion: getAppVersion(),
      });
      void Promise.resolve(report).catch(warnReportFailure);
    } catch (err) {
      warnReportFailure(err);
    }

    return true;
  };
}
