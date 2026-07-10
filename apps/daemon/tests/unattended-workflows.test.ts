import { describe, expect, it, vi } from 'vitest';

import { createOrbitRunHandler } from '../src/ai/workflows/orbit-workflow.js';
import { createRoutineRunHandler } from '../src/ai/workflows/routine-workflow.js';

function createDb() {
  const run = vi.fn();
  const prepare = vi.fn(() => ({ run }));
  return {
    db: { prepare },
    prepare,
    run,
  };
}

function createRuns(finalStatus: 'succeeded' | 'failed' | 'canceled' = 'succeeded') {
  const create = vi.fn((input) => ({
    id: 'agent-run-1',
    ...input,
  }));
  const start = vi.fn((_run, callback) => {
    void callback();
  });
  const wait = vi.fn(async () => ({ status: finalStatus }));
  return { create, start, wait };
}

function createUuidSequence() {
  let next = 0;
  const values = ['uuid-1', 'uuid-2', 'uuid-3', 'uuid-4', 'uuid-5'];
  return vi.fn(() => values[next++] ?? `uuid-${next}`);
}

describe('createRoutineRunHandler', () => {
  it('creates an unattended routine run without changing extracted behavior', async () => {
    const inserts = {
      projects: [] as Record<string, unknown>[],
      conversations: [] as Record<string, unknown>[],
      messages: [] as Record<string, unknown>[],
    };
    const { db, prepare, run: updateMessage } = createDb();
    const runs = createRuns('succeeded');
    const startChatRun = vi.fn(async () => undefined);

    const handler = createRoutineRunHandler({
      RUNTIME_DATA_DIR: '/runtime',
      db,
      detectAgents: vi.fn(async () => []),
      formatLocalProjectTimestamp: vi.fn(() => '2026-07-07 09:30 (GMT+8)'),
      getAgentDef: vi.fn(() => ({ name: 'OpenAI Agent' })),
      getProject: vi.fn(),
      getRuns: () => runs,
      insertConversation: vi.fn((_db, conversation) => {
        inserts.conversations.push(conversation);
      }),
      insertProject: vi.fn((_db, project) => {
        inserts.projects.push(project);
      }),
      randomUUID: createUuidSequence(),
      readAppConfig: vi.fn(async () => ({
        agentId: 'openai',
        designSystemId: 'design-system-1',
        agentModels: {
          openai: { model: 'gpt-5', reasoning: 'medium' },
        },
      })),
      startChatRun,
      upsertMessage: vi.fn((_db, _conversationId, message) => {
        inserts.messages.push(message);
      }),
    });

    const result = await handler({
      routine: {
        id: 'routine-123',
        name: 'Morning Digest',
        prompt: 'Summarize the inbox.',
        schedule: { kind: 'daily', time: '09:30', timezone: 'Asia/Shanghai' },
        enabled: true,
        target: { mode: 'create_each_run' },
        userId: 'user-1',
        agentId: null,
        skillId: 'research',
        createdAt: 1,
        updatedAt: 1,
      },
      trigger: 'manual',
      startedAt: Date.parse('2026-07-07T01:30:00.000Z'),
      runId: 'routine-run-1',
    });

    expect(result.projectId).toBe('routine-uuid-1');
    expect(result.conversationId).toBe('routine-conv-uuid-2');
    expect(result.agentRunId).toBe('agent-run-1');
    expect(result.completion).toBeInstanceOf(Promise);

    expect(inserts.projects[0]).toMatchObject({
      id: 'routine-uuid-1',
      userId: 'user-1',
      name: 'Morning Digest · 2026-07-07 09:30 (GMT+8)',
      skillId: 'research',
      designSystemId: 'design-system-1',
      metadata: {
        kind: 'other',
        intent: 'routine',
        routineId: 'routine-123',
        trigger: 'manual',
      },
    });
    expect(inserts.conversations[0]).toMatchObject({
      id: 'routine-conv-uuid-2',
      projectId: 'routine-uuid-1',
      title: 'Morning Digest · 2026-07-07 09:30 (GMT+8)',
    });

    expect(runs.create).toHaveBeenCalledWith({
      projectId: 'routine-uuid-1',
      conversationId: 'routine-conv-uuid-2',
      assistantMessageId: 'routine-assistant-uuid-3',
      clientRequestId: 'routine-manual-uuid-4',
      agentId: 'openai',
    });
    expect(runs.start).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'agent-run-1' }),
      expect.any(Function),
    );
    expect(startChatRun).toHaveBeenCalledWith({
      agentId: 'openai',
      projectId: 'routine-uuid-1',
      conversationId: 'routine-conv-uuid-2',
      assistantMessageId: 'routine-assistant-uuid-3',
      clientRequestId: 'routine-manual-uuid-4',
      skillId: 'research',
      designSystemId: 'design-system-1',
      model: 'gpt-5',
      reasoning: 'medium',
      message: 'Summarize the inbox.',
      systemPrompt: expect.stringContaining('unattended scheduled routine named "Morning Digest"'),
    }, expect.objectContaining({ id: 'agent-run-1' }));
    expect(inserts.messages).toEqual([
      expect.objectContaining({
        id: 'routine-user-agent-run-1',
        role: 'user',
        content: 'Summarize the inbox.',
      }),
      expect.objectContaining({
        id: 'routine-assistant-uuid-3',
        role: 'assistant',
        runId: 'agent-run-1',
        runStatus: 'queued',
      }),
    ]);

    await expect(result.completion).resolves.toMatchObject({
      status: 'succeeded',
      summary: 'Routine "Morning Digest" succeeded.',
    });
    expect(prepare).toHaveBeenCalledWith('UPDATE messages SET run_status = ?, ended_at = ? WHERE id = ?');
    expect(updateMessage).toHaveBeenCalledWith('succeeded', expect.any(Number), 'routine-assistant-uuid-3');
  });
});

describe('createOrbitRunHandler', () => {
  it('creates an Orbit run and fails completion when no live artifact is registered', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-07T01:30:00.000Z'));
    try {
      const inserts = {
        projects: [] as Record<string, unknown>[],
        conversations: [] as Record<string, unknown>[],
        messages: [] as Record<string, unknown>[],
      };
      const { db, prepare, run: updateMessage } = createDb();
      const runs = createRuns('succeeded');
      const startChatRun = vi.fn(async () => undefined);

      const handler = createOrbitRunHandler({
        PROJECTS_DIR: '/projects',
        RUNTIME_DATA_DIR: '/runtime',
        db,
        design: { runs },
        detectAgents: vi.fn(async () => []),
        ensureProject: vi.fn(async () => '/projects/orbit-uuid-1'),
        formatLocalProjectTimestamp: vi.fn(() => '2026-07-07 09:30 (GMT+8)'),
        getAgentDef: vi.fn(() => ({ name: 'OpenAI Agent' })),
        insertConversation: vi.fn((_db, conversation) => {
          inserts.conversations.push(conversation);
        }),
        insertProject: vi.fn((_db, project) => {
          inserts.projects.push(project);
        }),
        listLiveArtifacts: vi.fn(async () => []),
        path: { basename: (input: string) => input.split('/').at(-1) ?? input },
        randomUUID: createUuidSequence(),
        readAppConfig: vi.fn(async () => ({
          agentId: 'openai',
          designSystemId: 'design-system-1',
          agentModels: {
            openai: { model: 'gpt-5', reasoning: 'high' },
          },
        })),
        renderOrbitTemplateSystemPrompt: vi.fn(() => 'Selected Orbit template guidance.'),
        stageActiveSkill: vi.fn(async () => ({ staged: true })),
        startChatRun,
        upsertMessage: vi.fn((_db, _conversationId, message) => {
          inserts.messages.push(message);
        }),
        consoleWarn: vi.fn(),
      });

      const result = await handler({
        runId: 'orbit-run-1',
        trigger: 'manual',
        startedAt: '2026-07-07T01:30:00.000Z',
        prompt: 'Create today\'s digest.',
        systemPrompt: 'Use the daily digest connector plan.',
        template: null,
      });

      expect(result.projectId).toBe('orbit-uuid-1');
      expect(result.agentRunId).toBe('agent-run-1');
      expect(result.completion).toBeInstanceOf(Promise);
      expect(inserts.projects[0]).toMatchObject({
        id: 'orbit-uuid-1',
        name: 'Orbit · 2026-07-07 09:30 (GMT+8)',
        skillId: 'live-artifact',
        designSystemId: 'design-system-1',
        metadata: { kind: 'orbit', trigger: 'manual' },
      });
      expect(inserts.conversations[0]).toMatchObject({
        id: 'orbit-conv-uuid-2',
        projectId: 'orbit-uuid-1',
        title: 'Orbit · 2026-07-07 09:30 (GMT+8)',
      });

      expect(runs.create).toHaveBeenCalledWith({
        projectId: 'orbit-uuid-1',
        conversationId: 'orbit-conv-uuid-2',
        assistantMessageId: 'orbit-assistant-uuid-3',
        clientRequestId: 'orbit-manual-uuid-4',
        agentId: 'openai',
      });
      expect(runs.start).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'agent-run-1' }),
        expect.any(Function),
      );
      expect(startChatRun).toHaveBeenCalledWith({
        agentId: 'openai',
        projectId: 'orbit-uuid-1',
        conversationId: 'orbit-conv-uuid-2',
        assistantMessageId: 'orbit-assistant-uuid-3',
        clientRequestId: 'orbit-manual-uuid-4',
        skillId: 'live-artifact',
        designSystemId: 'design-system-1',
        model: 'gpt-5',
        reasoning: 'high',
        message: 'Create today\'s digest.',
        systemPrompt: expect.stringContaining('Selected Orbit template guidance.'),
      }, expect.objectContaining({ id: 'agent-run-1' }));
      const chatInput = startChatRun.mock.calls[0][0];
      expect(chatInput.systemPrompt).toContain('Use the daily digest connector plan.');
      expect(chatInput.systemPrompt).toContain('You are Orbit, an autonomous activity-summary agent inside Open Design.');
      expect(chatInput.systemPrompt).toContain('You must create and register a Live Artifact as the final deliverable.');
      expect(inserts.messages).toEqual([
        expect.objectContaining({
          id: 'orbit-user-agent-run-1',
          role: 'user',
          content: 'Create today\'s digest.',
        }),
        expect.objectContaining({
          id: 'orbit-assistant-uuid-3',
          role: 'assistant',
          runId: 'agent-run-1',
          runStatus: 'queued',
        }),
      ]);

      await expect(result.completion).resolves.toMatchObject({
        agentRunId: 'agent-run-1',
        status: 'failed',
        summary: 'Agent succeeded but did not register a live artifact for this Orbit run.',
      });
      expect(prepare).toHaveBeenCalledWith('UPDATE messages SET run_status = ?, ended_at = ? WHERE id = ?');
      expect(updateMessage).toHaveBeenCalledWith('succeeded', expect.any(Number), 'orbit-assistant-uuid-3');
    } finally {
      vi.useRealTimers();
    }
  });
});
