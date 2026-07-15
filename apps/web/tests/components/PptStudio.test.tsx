// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
import { cancelPptDesignRun, getPptDesignRun, listPptArtifacts, listPptRevisions, startPptDesignRun, streamPptDesignRun } from '../../src/api/ppt-studio';

const artifacts = [{ id: 'ppt_1', currentRevision: { id: 'rev_1', versionNumber: 1, createdAt: 1, files: { pptx: 'deck.pptx', preview: 'deck-preview.html' }, slideIds: ['slide-1', 'slide-2'] } }];

function renderStudio() {
  render(createElement(PptStudio, { projectId: 'project_1', onDeckChanged: vi.fn() }));
}

function startFromFirstTextarea() {
  fireEvent.change(document.querySelector('textarea')!, { target: { value: 'Deck brief' } });
  fireEvent.click(document.querySelector('.ppt-studio-actions button')!);
}

describe('PptStudio', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.mocked(authFetch).mockResolvedValue(new Response('<main>preview</main>', { status: 200 }));
    vi.mocked(listPptArtifacts).mockResolvedValue(artifacts);
    vi.mocked(listPptRevisions).mockResolvedValue([artifacts[0]!.currentRevision]);
  });

  it('renders a completed Design Run from server-issued artifact state', async () => {
    vi.mocked(startPptDesignRun).mockResolvedValue({ runId: 'dr_1', status: 'created', ticketId: 'ticket_1', traceId: 'tr_1' });
    vi.mocked(streamPptDesignRun).mockImplementation(async (_id, onEvent) => onEvent({ runId: 'dr_1', sequence: 1, timestamp: '2026-01-01T00:00:00.000Z', stage: 'completed', kind: 'completed' }));
    vi.mocked(getPptDesignRun).mockResolvedValue({ runId: 'dr_1', status: 'completed', ticketId: 'ticket_1', traceId: 'tr_1', output: { artifactId: 'ppt_1', revisionId: 'rev_1' } });
    renderStudio();
    expect((screen.getByRole('radio', { name: /Clean Geometric/ }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /Executive Editorial/ }));
    startFromFirstTextarea();
    await waitFor(() => expect(listPptRevisions).toHaveBeenCalledWith('project_1', 'ppt_1'));
    expect(screen.getByRole('button', { name: /slide-1/ })).toBeTruthy();
    expect(startPptDesignRun).toHaveBeenCalledWith('project_1', 'Deck brief', expect.stringMatching(/^studio_/), 'executive-editorial');
  });

  it('keeps intermediate SSE stages running and allows cancellation while starting', async () => {
    let emit: ((event: { runId: string; sequence: number; timestamp: string; stage: string; kind: 'started' }) => void) | null = null;
    vi.mocked(startPptDesignRun).mockResolvedValue({ runId: 'dr_running', status: 'created', ticketId: 'ticket_1', traceId: 'tr_1' });
    vi.mocked(streamPptDesignRun).mockImplementation(async (_id, onEvent) => {
      emit = onEvent;
      await new Promise(() => undefined);
    });
    vi.mocked(cancelPptDesignRun).mockResolvedValue({ runId: 'dr_running', status: 'running', ticketId: 'ticket_1', traceId: 'tr_1' });
    renderStudio();
    startFromFirstTextarea();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel PPT design run' })).toBeTruthy());
    const currentEmit = emit as ((event: { runId: string; sequence: number; timestamp: string; stage: string; kind: 'started' }) => void) | null;
    currentEmit?.({ runId: 'dr_running', sequence: 1, timestamp: '2026-01-01T00:00:00.000Z', stage: 'brief_analyzed', kind: 'started' });
    await waitFor(() => expect(document.querySelector('.ppt-studio-status')?.className).toContain('is-running'));
    fireEvent.click(document.querySelector('.ppt-studio-actions .ppt-studio-quiet')!);
    await waitFor(() => expect(cancelPptDesignRun).toHaveBeenCalledWith('dr_running'));
  });

  it('does not invent failure when stream recovery finds a running run', async () => {
    vi.mocked(startPptDesignRun).mockResolvedValue({ runId: 'dr_recover', status: 'created', ticketId: 'ticket_1', traceId: 'tr_1' });
    vi.mocked(streamPptDesignRun).mockRejectedValue(new Error('stream disconnected'));
    vi.mocked(getPptDesignRun).mockResolvedValue({ runId: 'dr_recover', status: 'running', ticketId: 'ticket_1', traceId: 'tr_1' });
    renderStudio();
    startFromFirstTextarea();
    await waitFor(() => expect(getPptDesignRun).toHaveBeenCalledWith('dr_recover'));
    expect(document.querySelector('.ppt-studio-status')?.className).toContain('is-running');
    expect(screen.getByText('stream disconnected')).toBeTruthy();
  });
});
