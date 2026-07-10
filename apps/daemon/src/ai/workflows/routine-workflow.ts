import type { Routine, RoutineRunHandler, RoutineRunStatus } from '../../routines.js';

interface WorkflowAgent {
  id?: string | null;
  available?: boolean;
}

interface WorkflowAppConfig {
  agentId?: string | null;
  agentCliEnv?: unknown;
  designSystemId?: string | null;
  agentModels?: Record<string, { model?: string | null; reasoning?: string | null }>;
}

interface WorkflowDb {
  prepare(sql: string): { run(...args: unknown[]): unknown };
}

interface WorkflowProject {
  id: string;
  name: string;
}

interface WorkflowRun {
  id: string;
  projectId: string;
  conversationId: string;
  assistantMessageId: string;
  clientRequestId: string;
  agentId: string;
}

interface WorkflowRunRegistry {
  create(input: {
    projectId: string;
    conversationId: string;
    assistantMessageId: string;
    clientRequestId: string;
    agentId: string;
  }): WorkflowRun;
  start(run: WorkflowRun, starter: (run: WorkflowRun) => Promise<unknown>): WorkflowRun;
  wait(run: WorkflowRun): Promise<{ status: RoutineRunStatus }>;
}

interface ChatRunInput {
  agentId: string;
  projectId: string;
  conversationId: string;
  assistantMessageId: string;
  clientRequestId: string;
  skillId: string | null;
  designSystemId: string | null;
  model: string | null;
  reasoning: string | null;
  message: string;
  systemPrompt: string;
}

type RoutineWithOwner = Routine & { userId?: string | null };

export interface RoutineRunHandlerDeps {
  RUNTIME_DATA_DIR: string;
  db: WorkflowDb;
  detectAgents: (env?: unknown) => Promise<WorkflowAgent[]>;
  formatLocalProjectTimestamp: (iso: string) => string;
  getAgentDef: (agentId: string) => { name?: string } | null | undefined;
  getProject: (db: unknown, projectId: string, userId?: string | null) => WorkflowProject | null | undefined;
  getRuns: () => WorkflowRunRegistry;
  insertConversation: (db: unknown, conversation: Record<string, unknown>) => void;
  insertProject: (db: unknown, project: Record<string, unknown>) => void;
  randomUUID: () => string;
  readAppConfig: (dataDir: string) => Promise<WorkflowAppConfig>;
  startChatRun: (input: ChatRunInput, run: WorkflowRun) => Promise<unknown>;
  upsertMessage: (db: unknown, conversationId: string, message: Record<string, unknown>) => void;
}

export function createRoutineRunHandler(deps: RoutineRunHandlerDeps): RoutineRunHandler {
  const {
    RUNTIME_DATA_DIR,
    db,
    detectAgents,
    formatLocalProjectTimestamp,
    getAgentDef,
    getProject,
    getRuns,
    insertConversation,
    insertProject,
    randomUUID,
    readAppConfig,
    startChatRun,
    upsertMessage,
  } = deps;

  return async ({ routine, trigger, startedAt }) => {
    const routineWithOwner = routine as RoutineWithOwner;
    const appConfig = await readAppConfig(RUNTIME_DATA_DIR);
    let agentId = routine.agentId
      || (typeof appConfig.agentId === 'string' && appConfig.agentId ? appConfig.agentId : null);
    if (!agentId) {
      const agents = await detectAgents(appConfig.agentCliEnv ?? {}).catch(() => []);
      agentId = agents.find((agent) => agent.available)?.id ?? null;
    }
    if (!agentId) {
      throw new Error('No available agent is configured. Choose an agent in Settings first.');
    }

    const now = startedAt;
    const stamp = formatLocalProjectTimestamp(new Date(now).toISOString());

    let projectId;
    let projectName;
    if (routine.target.mode === 'reuse') {
      // Verify project exists and belongs to the routine owner
      const proj = getProject(db, routine.target.projectId, routineWithOwner.userId);
      if (!proj) throw new Error(`Routine target project ${routine.target.projectId} not found`);
      projectId = proj.id;
      projectName = proj.name;
    } else {
      projectId = `routine-${randomUUID()}`;
      projectName = `${routine.name} · ${stamp}`;
      insertProject(db, {
        id: projectId,
        userId: routineWithOwner.userId,
        name: projectName,
        skillId: routine.skillId ?? null,
        designSystemId: appConfig.designSystemId ?? null,
        pendingPrompt: null,
        metadata: { kind: 'other', intent: 'routine', routineId: routine.id, trigger },
        createdAt: now,
        updatedAt: now,
      });
    }

    const conversationId = `routine-conv-${randomUUID()}`;
    const conversationTitle = routine.target.mode === 'reuse'
      ? `${routine.name} · ${stamp}`
      : projectName;
    insertConversation(db, {
      id: conversationId,
      projectId,
      title: conversationTitle,
      createdAt: now,
      updatedAt: now,
    });

    const assistantMessageId = `routine-assistant-${randomUUID()}`;
    const runs = getRuns();
    const run = runs.create({
      projectId,
      conversationId,
      assistantMessageId,
      clientRequestId: `routine-${trigger}-${randomUUID()}`,
      agentId,
    });
    upsertMessage(db, conversationId, {
      id: `routine-user-${run.id}`,
      role: 'user',
      content: routine.prompt,
    });
    upsertMessage(db, conversationId, {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      agentId,
      agentName: getAgentDef(agentId)?.name ?? agentId,
      runId: run.id,
      runStatus: 'queued',
      startedAt: now,
    });

    const modelPrefs = appConfig.agentModels?.[agentId] ?? {};
    runs.start(run, () => startChatRun({
      agentId,
      projectId,
      conversationId: run.conversationId,
      assistantMessageId: run.assistantMessageId,
      clientRequestId: run.clientRequestId,
      skillId: routine.skillId ?? null,
      designSystemId: appConfig.designSystemId ?? null,
      model: modelPrefs.model ?? null,
      reasoning: modelPrefs.reasoning ?? null,
      message: routine.prompt,
      systemPrompt: [
        `You are running an unattended scheduled routine named "${routine.name}".`,
        'Do not ask follow-up questions, do not emit <question-form>, and do not wait for user input. Pick reasonable defaults and finish the task.',
      ].join('\n'),
    }, run));

    const completion = (async () => {
      const finalStatus = await runs.wait(run);
      db.prepare(`UPDATE messages SET run_status = ?, ended_at = ? WHERE id = ?`)
        .run(finalStatus.status, Date.now(), assistantMessageId);
      return {
        status: finalStatus.status,
        summary: `Routine "${routine.name}" ${finalStatus.status}.`,
      };
    })();

    return { projectId, conversationId, agentRunId: run.id, completion };
  };
}
