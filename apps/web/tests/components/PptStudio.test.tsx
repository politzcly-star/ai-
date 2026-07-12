// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/auth', () => ({ authFetch: vi.fn() }));
vi.mock('../../src/api/ppt-studio', () => ({
  startPptDesignRun: vi.fn(), getPptDesignRun: vi.fn(), streamPptDesignRun: vi.fn(),
  cancelPptDesignRun: vi.fn(), listPptArtifacts: vi.fn(), listPptRevisions: vi.fn(),
  revisePptSlide: vi.fn(), rollbackPptRevision: vi.fn(),
}));

import { PptStudio } from '../../src/components/PptStudio';
import { authFetch } from '../../src/api/auth';
import { getPptDesignRun, listPptArtifacts, listPptRevisions, startPptDesignRun, streamPptDesignRun } from '../../src/api/ppt-studio';

const artifacts = [{ id: 'ppt_1', currentRevision: { id: 'rev_1', versionNumber: 1, createdAt: 1, files: { pptx: 'deck.pptx', preview: 'deck-preview.html' }, slideIds: ['slide-1', 'slide-2'] } }];

describe('PptStudio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authFetch).mockResolvedValue(new Response('<main>preview</main>', { status: 200 }));
    vi.mocked(listPptArtifacts).mockResolvedValue(artifacts);
    vi.mocked(listPptRevisions).mockResolvedValue([artifacts[0]!.currentRevision]);
  });

  it('renders a completed Design Run from server-issued artifact state', async () => {
    vi.mocked(startPptDesignRun).mockResolvedValue({ runId: 'dr_1', status: 'created', ticketId: 'ticket_1', traceId: 'tr_1' });
    vi.mocked(streamPptDesignRun).mockImplementation(async (_id, onEvent) => onEvent({ runId: 'dr_1', sequence: 1, timestamp: '2026-01-01T00:00:00.000Z', stage: 'completed', kind: 'completed' }));
    vi.mocked(getPptDesignRun).mockResolvedValue({ runId: 'dr_1', status: 'completed', ticketId: 'ticket_1', traceId: 'tr_1', output: { artifactId: 'ppt_1', revisionId: 'rev_1' } });
    render(createElement(PptStudio, { projectId: 'project_1', onDeckChanged: vi.fn() }));
    fireEvent.change(screen.getByLabelText('演示主题'), { target: { value: '发布会演示' } });
    fireEvent.click(screen.getByRole('button', { name: '开始设计' }));
    await waitFor(() => expect(screen.getAllByText('已完成')).toHaveLength(2));
    expect(listPptRevisions).toHaveBeenCalledWith('project_1', 'ppt_1');
    expect(screen.getByRole('button', { name: /slide-1/ })).toBeTruthy();
  });
});
