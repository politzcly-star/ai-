import { beforeEach, describe, expect, it, vi } from 'vitest';

import { refreshLiveArtifact } from '../src/live-artifacts/refresh-service.js';
import { runLiveArtifactRefreshWorkflow } from '../src/ai/workflows/live-artifact-refresh-workflow.js';

vi.mock('../src/live-artifacts/refresh-service.js', () => ({
  refreshLiveArtifact: vi.fn(),
}));

const refreshLiveArtifactMock = vi.mocked(refreshLiveArtifact);

describe('live artifact refresh workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('emits started and succeeded refresh payloads', async () => {
    const result = {
      artifact: { id: 'artifact-1', title: 'Revenue Dashboard' },
      refresh: { id: 'refresh-1', status: 'succeeded' as const, refreshedSourceCount: 2 },
    };
    const emitLiveArtifactRefreshEvent = vi.fn();

    refreshLiveArtifactMock.mockImplementationOnce(async (options) => {
      await options.onStarted?.({
        refreshId: 'refresh-started',
        artifact: { id: 'artifact-1', title: 'Revenue Dashboard' } as any,
      });
      return result as any;
    });

    await expect(runLiveArtifactRefreshWorkflow({
      projectsRoot: '/repo/.od/projects',
      projectId: 'project-1',
      artifactId: 'artifact-1',
      eventScope: { projectId: 'project-1', runId: 'run-1' },
      emitLiveArtifactRefreshEvent,
    })).resolves.toBe(result);

    expect(refreshLiveArtifactMock).toHaveBeenCalledWith({
      projectsRoot: '/repo/.od/projects',
      projectId: 'project-1',
      artifactId: 'artifact-1',
      onStarted: expect.any(Function),
    });
    expect(emitLiveArtifactRefreshEvent).toHaveBeenCalledTimes(2);
    expect(emitLiveArtifactRefreshEvent).toHaveBeenNthCalledWith(
      1,
      { projectId: 'project-1', runId: 'run-1' },
      { phase: 'started', artifactId: 'artifact-1', refreshId: 'refresh-started' },
    );
    expect(emitLiveArtifactRefreshEvent).toHaveBeenNthCalledWith(
      2,
      { projectId: 'project-1', runId: 'run-1' },
      {
        phase: 'succeeded',
        artifactId: 'artifact-1',
        refreshId: 'refresh-1',
        title: 'Revenue Dashboard',
        refreshedSourceCount: 2,
      },
    );
  });

  it('emits failed payloads and rethrows the original Error', async () => {
    const failure = new Error('connector unavailable');
    const emitLiveArtifactRefreshEvent = vi.fn();
    refreshLiveArtifactMock.mockRejectedValueOnce(failure);

    await expect(runLiveArtifactRefreshWorkflow({
      projectsRoot: '/repo/.od/projects',
      projectId: 'project-1',
      artifactId: 'artifact-1',
      eventScope: { projectId: 'project-1' },
      emitLiveArtifactRefreshEvent,
    })).rejects.toBe(failure);

    expect(emitLiveArtifactRefreshEvent).toHaveBeenCalledTimes(1);
    expect(emitLiveArtifactRefreshEvent).toHaveBeenCalledWith(
      { projectId: 'project-1' },
      {
        phase: 'failed',
        artifactId: 'artifact-1',
        error: 'connector unavailable',
      },
    );
  });

  it('stringifies non-Error refresh failures before rethrowing', async () => {
    const emitLiveArtifactRefreshEvent = vi.fn();
    refreshLiveArtifactMock.mockRejectedValueOnce('refresh failed');

    await expect(runLiveArtifactRefreshWorkflow({
      projectsRoot: '/repo/.od/projects',
      projectId: 'project-1',
      artifactId: 'artifact-1',
      eventScope: { projectId: 'project-1' },
      emitLiveArtifactRefreshEvent,
    })).rejects.toBe('refresh failed');

    expect(emitLiveArtifactRefreshEvent).toHaveBeenCalledWith(
      { projectId: 'project-1' },
      {
        phase: 'failed',
        artifactId: 'artifact-1',
        error: 'refresh failed',
      },
    );
  });
});
