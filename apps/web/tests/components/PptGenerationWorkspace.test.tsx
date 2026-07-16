// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PptGenerationWorkspace } from '../../src/components/PptGenerationWorkspace';

describe('PPT generation workspace', () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('shows honest elapsed, liveness, stage and non-content skeletons without a percentage', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-16T00:02:05.000Z'));
    const view = render(<PptGenerationWorkspace state={{
      ticketId: 'ticket_1', run: { runId: 'dr_1', ticketId: 'ticket_1', traceId: 'tr_1', status: 'running' },
      status: 'running', events: [{ runId: 'dr_1', sequence: 2, timestamp: '2026-07-16T00:01:00.000Z', stage: 'brief_analyzed', kind: 'completed' }],
      startedAt: Date.parse('2026-07-16T00:00:00.000Z'), lastHeartbeatAt: Date.parse('2026-07-16T00:02:00.000Z'),
    }} />);
    expect(screen.getByText('02:05')).toBeTruthy();
    expect(screen.getByText('服务连接正常')).toBeTruthy();
    expect(screen.getByText('正在解析简报')).toBeTruthy();
    expect(screen.getByText(/3–8 分钟/)).toBeTruthy();
    expect(view.container.querySelectorAll('.ppt-generation-workspace__slide')).toHaveLength(6);
    expect(view.container.textContent).not.toMatch(/\d+%/);
  });

  it('keeps a sanitized terminal failure code visible', () => {
    render(<PptGenerationWorkspace state={{ ticketId: 'ticket_2', run: null, status: 'failed', events: [], startedAt: Date.now(), lastHeartbeatAt: null, errorCode: 'PROVIDER_TIMEOUT' }} />);
    expect(screen.getByText('本次生成未完成')).toBeTruthy();
    expect(screen.getByText('PROVIDER_TIMEOUT')).toBeTruthy();
  });
});
