import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('../../src/api/auth', () => ({ authFetch: vi.fn() }));

import { authFetch } from '../../src/api/auth';
import { PptStudioApiError, startPptDesignRun, streamPptDesignRun } from '../../src/api/ppt-studio';

const mockedAuthFetch = vi.mocked(authFetch);

describe('PPT Studio API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('starts an owner-scoped Design Run with an explicit ticket', async () => {
    mockedAuthFetch.mockImplementation(async () => new Response(JSON.stringify({ runId: 'dr_1', status: 'created', ticketId: 'studio_1', traceId: 'tr_1' }), { status: 202 }));
    await expect(startPptDesignRun('project / 1', 'Deck brief', 'studio_1')).resolves.toMatchObject({ runId: 'dr_1', ticketId: 'studio_1' });
    expect(mockedAuthFetch).toHaveBeenCalledWith('/api/projects/project%20%2F%201/design-runs', expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(String(vi.mocked(mockedAuthFetch).mock.calls[0]![1]!.body))).toMatchObject({ visualSystemId: 'clean-geometric' });

    await startPptDesignRun('project / 1', 'Editorial brief', 'studio_2', 'executive-editorial');
    expect(JSON.parse(String(vi.mocked(mockedAuthFetch).mock.calls[1]![1]!.body))).toMatchObject({ visualSystemId: 'executive-editorial' });
  });

  it('parses only safe workflow SSE payloads', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('event: workflow\ndata: {"runId":"dr_1","sequence":1,"timestamp":"2026-01-01T00:00:00.000Z","stage":"created","kind":"started"}\n\n'));
        controller.enqueue(new TextEncoder().encode('event: workflow\ndata: not-json\n\n'));
        controller.close();
      },
    });
    mockedAuthFetch.mockResolvedValue(new Response(stream, { status: 200 }));
    const events: unknown[] = [];
    await streamPptDesignRun('dr_1', (event) => events.push(event));
    expect(events).toEqual([expect.objectContaining({ runId: 'dr_1', stage: 'created' })]);
  });

  it('preserves a server error message without inventing a completion result', async () => {
    mockedAuthFetch.mockResolvedValue(new Response(JSON.stringify({ error: { message: 'PPT model configuration is incomplete.' } }), { status: 503 }));
    await expect(startPptDesignRun('project', 'Deck brief', 'studio_1')).rejects.toEqual(expect.objectContaining<PptStudioApiError>({ status: 503, message: 'PPT model configuration is incomplete.' }));
  });
});
