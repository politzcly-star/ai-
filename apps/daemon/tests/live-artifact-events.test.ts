import { afterEach, describe, expect, it } from 'vitest';
import {
  activeChatAgentEventSinks,
  activeProjectEventSinks,
  emitLiveArtifactEvent,
  emitLiveArtifactRefreshEvent,
} from '../src/ai/chat/live-artifact-events.js';

describe('live artifact event bridge', () => {
  afterEach(() => {
    activeChatAgentEventSinks.clear();
    activeProjectEventSinks.clear();
  });

  it('returns false when a live artifact event has no artifact id', () => {
    expect(
      emitLiveArtifactEvent(
        { projectId: 'project-1' },
        'created',
        { title: 'Untitled' },
      ),
    ).toBe(false);
  });

  it('emits live artifact payloads to project sinks', () => {
    const projectEvents: unknown[] = [];
    activeProjectEventSinks.set('project-1', new Set([
      (payload) => {
        projectEvents.push(payload);
      },
    ]));

    expect(
      emitLiveArtifactEvent(
        { projectId: 'project-1' },
        'updated',
        {
          id: 'artifact-1',
          projectId: 'project-1',
          title: 'Preview',
          refreshStatus: 'ready',
        },
      ),
    ).toBe(true);

    expect(projectEvents).toEqual([
      {
        type: 'live_artifact',
        action: 'updated',
        projectId: 'project-1',
        artifactId: 'artifact-1',
        title: 'Preview',
        refreshStatus: 'ready',
      },
    ]);
  });

  it('emits live artifact payloads to chat sinks when grant.runId exists', () => {
    const chatEvents: unknown[] = [];
    activeChatAgentEventSinks.set('run-1', (payload) => {
      chatEvents.push(payload);
      return true;
    });

    expect(
      emitLiveArtifactEvent(
        { projectId: 'project-1', runId: 'run-1' },
        'created',
        { id: 'artifact-1', title: 'Preview' },
      ),
    ).toBe(true);

    expect(chatEvents).toEqual([
      {
        type: 'live_artifact',
        action: 'created',
        projectId: 'project-1',
        artifactId: 'artifact-1',
        title: 'Preview',
        refreshStatus: undefined,
      },
    ]);
  });

  it('returns false when a refresh event has no artifact id', () => {
    expect(
      emitLiveArtifactRefreshEvent(
        { projectId: 'project-1' },
        { phase: 'started', refreshId: 'refresh-1' },
      ),
    ).toBe(false);
  });

  it('emits refresh payloads to project and chat sinks and preserves refresh fields', () => {
    const projectEvents: unknown[] = [];
    const chatEvents: unknown[] = [];
    activeProjectEventSinks.set('project-1', new Set([
      (payload) => {
        projectEvents.push(payload);
      },
    ]));
    activeChatAgentEventSinks.set('run-1', (payload) => {
      chatEvents.push(payload);
      return true;
    });

    expect(
      emitLiveArtifactRefreshEvent(
        { projectId: 'project-1', runId: 'run-1' },
        {
          phase: 'succeeded',
          artifactId: 'artifact-1',
          refreshId: 'refresh-1',
          title: 'Preview',
          refreshedSourceCount: 2,
        },
      ),
    ).toBe(true);

    const expectedPayload = {
      type: 'live_artifact_refresh',
      projectId: 'project-1',
      phase: 'succeeded',
      artifactId: 'artifact-1',
      refreshId: 'refresh-1',
      title: 'Preview',
      refreshedSourceCount: 2,
    };
    expect(projectEvents).toEqual([expectedPayload]);
    expect(chatEvents).toEqual([expectedPayload]);
  });
});
