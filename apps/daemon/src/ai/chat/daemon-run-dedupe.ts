export type DaemonRunDedupeBody = {
  clientRequestId?: unknown;
  projectId?: unknown;
  conversationId?: unknown;
  [key: string]: unknown;
};

export type DaemonRunDedupeRun = {
  status: string;
  userId?: unknown;
  clientRequestId?: unknown;
  projectId?: unknown;
  conversationId?: unknown;
  [key: string]: unknown;
};

export type DaemonRunDedupeRegistry<TRun extends DaemonRunDedupeRun = DaemonRunDedupeRun> = {
  list: (filters?: Record<string, unknown>) => TRun[];
  isTerminal: (status: string) => boolean;
};

export function findActiveDaemonRunByClientRequest<TRun extends DaemonRunDedupeRun>(
  runs: DaemonRunDedupeRegistry<TRun>,
  userId: string,
  body: DaemonRunDedupeBody = {},
): TRun | null {
  const clientRequestId = typeof body.clientRequestId === 'string'
    ? body.clientRequestId.trim()
    : '';
  if (!clientRequestId) return null;
  const projectId = typeof body.projectId === 'string' ? body.projectId : null;
  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : null;
  return runs.list({}).find((candidate) => {
    if (candidate.userId !== userId) return false;
    if (candidate.clientRequestId !== clientRequestId) return false;
    if (projectId && candidate.projectId !== projectId) return false;
    if (conversationId && candidate.conversationId !== conversationId) return false;
    return !runs.isTerminal(candidate.status);
  }) ?? null;
}
