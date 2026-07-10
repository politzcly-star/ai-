import { describe, expect, it } from 'vitest';

import {
  findActiveDaemonRunByClientRequest,
  type DaemonRunDedupeRun,
} from '../src/ai/chat/daemon-run-dedupe.js';

function createRuns(candidates: DaemonRunDedupeRun[]) {
  const listCalls: unknown[] = [];
  return {
    listCalls,
    registry: {
      list: (filters = {}) => {
        listCalls.push(filters);
        return candidates;
      },
      isTerminal: (status: string) => ['succeeded', 'failed', 'canceled'].includes(status),
    },
  };
}

describe('findActiveDaemonRunByClientRequest', () => {
  it('returns null for missing or blank clientRequestId', () => {
    const runs = createRuns([{
      id: 'run_1',
      status: 'running',
      userId: 'usr_1',
      clientRequestId: 'client_1',
    }]);

    expect(findActiveDaemonRunByClientRequest(runs.registry, 'usr_1', {})).toBeNull();
    expect(findActiveDaemonRunByClientRequest(
      runs.registry,
      'usr_1',
      { clientRequestId: '   ' },
    )).toBeNull();
    expect(findActiveDaemonRunByClientRequest(
      runs.registry,
      'usr_1',
      { clientRequestId: 123 },
    )).toBeNull();
    expect(runs.listCalls).toEqual([]);
  });

  it('returns null when the matching clientRequestId belongs to another user', () => {
    const runs = createRuns([{
      id: 'run_other_user',
      status: 'running',
      userId: 'usr_2',
      clientRequestId: 'client_1',
    }]);

    expect(findActiveDaemonRunByClientRequest(
      runs.registry,
      'usr_1',
      { clientRequestId: 'client_1' },
    )).toBeNull();
  });

  it('applies project and conversation filters when they are strings', () => {
    const scopedRun = {
      id: 'run_scoped',
      status: 'running',
      userId: 'usr_1',
      clientRequestId: 'client_1',
      projectId: 'proj_b',
      conversationId: 'conv_b',
    };
    const runs = createRuns([
      {
        id: 'run_wrong_project',
        status: 'running',
        userId: 'usr_1',
        clientRequestId: 'client_1',
        projectId: 'proj_a',
        conversationId: 'conv_b',
      },
      {
        id: 'run_wrong_conversation',
        status: 'running',
        userId: 'usr_1',
        clientRequestId: 'client_1',
        projectId: 'proj_b',
        conversationId: 'conv_a',
      },
      scopedRun,
    ]);

    expect(findActiveDaemonRunByClientRequest(runs.registry, 'usr_1', {
      clientRequestId: 'client_1',
      projectId: 'proj_b',
      conversationId: 'conv_b',
    })).toBe(scopedRun);
  });

  it('ignores project and conversation filters when they are not strings', () => {
    const firstRun = {
      id: 'run_first',
      status: 'running',
      userId: 'usr_1',
      clientRequestId: 'client_1',
      projectId: 'proj_a',
      conversationId: 'conv_a',
    };
    const runs = createRuns([firstRun]);

    expect(findActiveDaemonRunByClientRequest(runs.registry, 'usr_1', {
      clientRequestId: 'client_1',
      projectId: 123,
      conversationId: false,
    })).toBe(firstRun);
  });

  it('ignores terminal runs', () => {
    const activeRun = {
      id: 'run_active',
      status: 'queued',
      userId: 'usr_1',
      clientRequestId: 'client_1',
    };
    const runs = createRuns([
      {
        id: 'run_terminal',
        status: 'succeeded',
        userId: 'usr_1',
        clientRequestId: 'client_1',
      },
      activeRun,
    ]);

    expect(findActiveDaemonRunByClientRequest(
      runs.registry,
      'usr_1',
      { clientRequestId: 'client_1' },
    )).toBe(activeRun);
  });

  it('returns the first matching active run', () => {
    const firstRun = {
      id: 'run_first',
      status: 'running',
      userId: 'usr_1',
      clientRequestId: 'client_1',
    };
    const secondRun = {
      id: 'run_second',
      status: 'running',
      userId: 'usr_1',
      clientRequestId: 'client_1',
    };
    const runs = createRuns([firstRun, secondRun]);

    expect(findActiveDaemonRunByClientRequest(
      runs.registry,
      'usr_1',
      { clientRequestId: ' client_1 ' },
    )).toBe(firstRun);
    expect(runs.listCalls).toEqual([{}]);
  });
});
