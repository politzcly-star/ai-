type CritiqueBranchInput = {
  agentId: unknown;
  artifactRoot: string;
  child: any;
  conversationId: unknown;
  createSseErrorPayload(code: string, message: string): unknown;
  critiqueCfg: unknown;
  critiqueRunRegistry: {
    register(input: {
      runId: string;
      projectId: string;
      abort: AbortController;
      startedAt: number;
    }): void;
    unregister(projectId: string, runId: string): void;
  };
  critiqueShouldRun: boolean;
  critiqueWarnedAdapters: Set<string>;
  db: unknown;
  def: { streamFormat?: string };
  design: { runs: { finish(run: unknown, status: string, code: number | null, signal: unknown): void } };
  noteAgentActivity(): void;
  path: { join(...paths: string[]): string };
  projectId: unknown;
  run: { id: string; cancelRequested?: boolean };
  runOrchestrator(input: Record<string, unknown>): Promise<{ status: string }>;
  send(event: string, data: unknown): void;
};

export async function maybeRunCritiqueBranch({
  agentId,
  artifactRoot,
  child,
  conversationId,
  createSseErrorPayload,
  critiqueCfg,
  critiqueRunRegistry,
  critiqueShouldRun,
  critiqueWarnedAdapters,
  db,
  def,
  design,
  noteAgentActivity,
  path,
  projectId,
  run,
  runOrchestrator,
  send,
}: CritiqueBranchInput): Promise<boolean> {
  if (!critiqueShouldRun) return false;
  const adapterStreamFormat = def.streamFormat ?? 'plain';
  if (adapterStreamFormat !== 'plain') {
    if (!critiqueWarnedAdapters.has(adapterStreamFormat)) {
      critiqueWarnedAdapters.add(adapterStreamFormat);
      console.warn(
        `[critique] adapter format=${adapterStreamFormat} is not plain-stream; skipping orchestrator and falling through to legacy generation`,
      );
    }
    return false;
  }

  const critiqueRunId = run.id;
  const critiqueProjectKey =
    typeof projectId === 'string' && projectId ? projectId : critiqueRunId;
  const critiqueArtifactDir = path.join(artifactRoot, critiqueProjectKey, critiqueRunId);
  const stdoutIterable = (async function* (): AsyncIterable<string> {
    for await (const chunk of child.stdout) yield String(chunk);
  })();
  const critiqueBus = { emit: (e: { event: string; data: unknown }) => send(e.event, e.data) };
  const critiqueAbort = new AbortController();
  critiqueRunRegistry.register({
    runId: critiqueRunId,
    projectId: critiqueProjectKey,
    abort: critiqueAbort,
    startedAt: Date.now(),
  });

  child.stderr.on('data', (chunk: unknown) => {
    noteAgentActivity();
    send('stderr', { chunk });
  });
  child.on('error', (err: Error) => {
    send('error', createSseErrorPayload('AGENT_EXECUTION_FAILED', err.message));
  });

  const childExitPromise = new Promise((resolve) => {
    child.once('close', (code: number | null, signal: NodeJS.Signals | null) => resolve({ code, signal }));
  });
  try {
    const orchestratorResult = await runOrchestrator({
      runId: critiqueRunId,
      projectId: typeof projectId === 'string' ? projectId : '',
      conversationId: typeof conversationId === 'string' ? conversationId : null,
      artifactId: critiqueRunId,
      artifactDir: critiqueArtifactDir,
      adapter: typeof agentId === 'string' ? agentId : 'unknown',
      cfg: critiqueCfg,
      db,
      bus: critiqueBus,
      stdout: stdoutIterable,
      child,
      childExitPromise,
      signal: critiqueAbort.signal,
    });
    const succeeded =
      orchestratorResult.status === 'shipped' ||
      orchestratorResult.status === 'below_threshold';
    if (run.cancelRequested) {
      design.runs.finish(run, 'canceled', 1, null);
    } else if (succeeded) {
      design.runs.finish(run, 'succeeded', 0, null);
    } else {
      design.runs.finish(run, 'failed', 1, null);
    }
  } catch (err) {
    send(
      'error',
      createSseErrorPayload(
        'AGENT_EXECUTION_FAILED',
        err instanceof Error ? err.message : String(err),
      ),
    );
    design.runs.finish(run, 'failed', 1, null);
  } finally {
    critiqueRunRegistry.unregister(critiqueProjectKey, critiqueRunId);
  }
  return true;
}
