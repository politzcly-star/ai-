import type { OrbitRunHandler, OrbitTemplateResolver } from '../../orbit.js';

type AgentRunStatus = 'succeeded' | 'failed' | 'canceled';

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

interface WorkflowRun {
  id: string;
  projectId: string;
  conversationId: string;
  assistantMessageId: string;
  clientRequestId: string;
  agentId: string;
}

interface WorkflowRunFinalStatus {
  status: AgentRunStatus;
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
  wait(run: WorkflowRun): Promise<WorkflowRunFinalStatus>;
}

interface WorkflowLiveArtifact {
  id?: string;
  title?: string;
  createdByRunId?: string;
}

interface WorkflowSkill {
  id?: string;
  name?: string;
  examplePrompt?: string;
  dir?: string;
  body?: string;
  scenario?: string;
  designSystemRequired?: boolean;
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

export interface OrbitRunHandlerDeps {
  PROJECTS_DIR: string;
  RUNTIME_DATA_DIR: string;
  db: WorkflowDb;
  design: { runs: WorkflowRunRegistry };
  detectAgents: (env: unknown) => Promise<WorkflowAgent[]>;
  ensureProject: (projectsRoot: string, projectId: string) => Promise<string>;
  formatLocalProjectTimestamp: (iso: string) => string;
  getAgentDef: (agentId: string) => { name?: string } | null | undefined;
  insertConversation: (db: unknown, conversation: Record<string, unknown>) => void;
  insertProject: (db: unknown, project: Record<string, unknown>) => void;
  listLiveArtifacts: (input: { projectsRoot: string; projectId: string }) => Promise<WorkflowLiveArtifact[]>;
  path: { basename(input: string): string };
  randomUUID: () => string;
  readAppConfig: (dataDir: string) => Promise<WorkflowAppConfig>;
  renderOrbitTemplateSystemPrompt: (template: WorkflowSkill | null) => string;
  stageActiveSkill: (
    cwd: string,
    skillName: string,
    skillDir: string,
    onWarning: (message: string) => void,
  ) => Promise<{ staged: boolean; reason?: string | null }>;
  startChatRun: (input: ChatRunInput, run: WorkflowRun) => Promise<unknown>;
  upsertMessage: (db: unknown, conversationId: string, message: Record<string, unknown>) => void;
  consoleWarn: (...args: unknown[]) => void;
}

export interface OrbitTemplateResolverDeps {
  findSkillById: (skills: WorkflowSkill[], skillId: string) => WorkflowSkill | null | undefined;
  listAllSkills: () => Promise<WorkflowSkill[]>;
}

export function createOrbitRunHandler(deps: OrbitRunHandlerDeps): OrbitRunHandler {
  const {
    PROJECTS_DIR,
    RUNTIME_DATA_DIR,
    db,
    design,
    detectAgents,
    ensureProject,
    formatLocalProjectTimestamp,
    getAgentDef,
    insertConversation,
    insertProject,
    listLiveArtifacts,
    path,
    randomUUID,
    readAppConfig,
    renderOrbitTemplateSystemPrompt,
    stageActiveSkill,
    startChatRun,
    upsertMessage,
    consoleWarn,
  } = deps;

  return async ({
    trigger,
    startedAt,
    prompt,
    systemPrompt,
    template,
  }) => {
    // Each Orbit run gets its own project so the conversation, messages, and
    // live artifact are isolated. The handler does the synchronous prep here
    // (insert project/conversation/run rows, kick off the chat run) and
    // returns immediately with the new project id; the daemon endpoint
    // resolves the HTTP request with that id so the client can navigate to
    // the new project before the agent has finished. Anything that depends
    // on the agent's final status (live artifact discovery, lastRun summary
    // metadata) lives inside the `completion` promise.
    const appConfig = await readAppConfig(RUNTIME_DATA_DIR);
    let agentId = typeof appConfig.agentId === 'string' && appConfig.agentId
      ? appConfig.agentId
      : null;
    if (!agentId) {
      const agents = await detectAgents(appConfig.agentCliEnv ?? {}).catch(() => []);
      agentId = agents.find((agent) => agent.available)?.id ?? null;
    }
    if (!agentId) throw new Error('No available agent is configured for Orbit. Choose an agent in Settings first.');

    const now = Date.now();
    const projectId = `orbit-${randomUUID()}`;
    const conversationId = `orbit-conv-${randomUUID()}`;
    const assistantMessageId = `orbit-assistant-${randomUUID()}`;
    const projectName = `Orbit · ${formatLocalProjectTimestamp(startedAt)}`;

    const orbitDesignSystemId = template?.designSystemRequired === false
      ? null
      : appConfig.designSystemId ?? null;

    insertProject(db, {
      id: projectId,
      name: projectName,
      skillId: 'live-artifact',
      designSystemId: orbitDesignSystemId,
      pendingPrompt: null,
      metadata: { kind: 'orbit', trigger },
      createdAt: now,
      updatedAt: now,
    });
    insertConversation(db, {
      id: conversationId,
      projectId,
      title: projectName,
      createdAt: now,
      updatedAt: now,
    });

    const run = design.runs.create({
      projectId,
      conversationId,
      assistantMessageId,
      clientRequestId: `orbit-${trigger}-${randomUUID()}`,
      agentId,
    });
    upsertMessage(db, conversationId, {
      id: `orbit-user-${run.id}`,
      role: 'user',
      content: prompt,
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

    if (template?.dir) {
      const cwd = await ensureProject(PROJECTS_DIR, projectId);
      const result = await stageActiveSkill(
        cwd,
        path.basename(template.dir),
        template.dir,
        (msg) => consoleWarn(msg),
      );
      if (!result.staged) {
        consoleWarn(
          `[od] orbit template skill-stage skipped: ${result.reason ?? 'unknown reason'}; falling back to prompt-embedded instructions`,
        );
      }
    }

    const modelPrefs = appConfig.agentModels?.[agentId] ?? {};
    design.runs.start(run, () => startChatRun({
      agentId,
      projectId,
      conversationId: run.conversationId,
      assistantMessageId: run.assistantMessageId,
      clientRequestId: run.clientRequestId,
      skillId: 'live-artifact',
      designSystemId: orbitDesignSystemId,
      model: modelPrefs.model ?? null,
      reasoning: modelPrefs.reasoning ?? null,
      message: prompt,
      systemPrompt: [
        renderOrbitTemplateSystemPrompt(template),
        systemPrompt,
        'You are Orbit, an autonomous activity-summary agent inside Open Design.',
        'You must discover connectors and connector tools yourself through the OD CLI; the daemon has not chosen tools for you.',
        'You must create and register a Live Artifact as the final deliverable. Do not merely describe what you would do.',
        'Do not ask follow-up questions, do not emit <question-form>, and do not wait for user input. This run is unattended; pick reasonable defaults and complete the artifact.',
        'Keep connector credentials and OD_TOOL_TOKEN private; never print or persist secrets.',
      ].join('\n'),
    }, run));

    const completion = (async () => {
      const finalStatus = await design.runs.wait(run);
      db.prepare(
        `UPDATE messages SET run_status = ?, ended_at = ? WHERE id = ?`,
      ).run(finalStatus.status, Date.now(), assistantMessageId);
      const artifacts = await listLiveArtifacts({ projectsRoot: PROJECTS_DIR, projectId });
      const artifact = artifacts.find((candidate) => candidate.createdByRunId === run.id);
      const status = finalStatus.status === 'succeeded' && !artifact ? 'failed' : finalStatus.status;
      return {
        agentRunId: run.id,
        status,
        ...(artifact?.id ? { artifactId: artifact.id, artifactProjectId: projectId } : {}),
        summary: artifact?.id
          ? `Agent ${finalStatus.status} and registered live artifact ${artifact.title}.`
          : `Agent ${finalStatus.status} but did not register a live artifact for this Orbit run.`,
      };
    })();

    return { projectId, agentRunId: run.id, completion };
  };
}

export function createOrbitTemplateResolver(
  deps: OrbitTemplateResolverDeps,
): OrbitTemplateResolver {
  const { findSkillById, listAllSkills } = deps;

  return async (skillId) => {
    const skills = await listAllSkills();
    const skill = findSkillById(skills, skillId);
    if (!skill || skill.scenario !== 'orbit') return null;
    return {
      id: skill.id,
      name: skill.name,
      examplePrompt: skill.examplePrompt,
      dir: skill.dir,
      body: skill.body,
      designSystemRequired: skill.designSystemRequired !== false,
    };
  };
}
