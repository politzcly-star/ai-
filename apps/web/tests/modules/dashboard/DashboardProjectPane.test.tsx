// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DashboardProjectPane } from '../../../src/modules/dashboard/DashboardProjectPane';

describe('DashboardProjectPane', () => {
  it('shows the correct Chinese Beta and simulated-data limitation copy', () => {
    render(<DashboardProjectPane
      project={{ id: 'dashboard-1', name: '测试', skillId: null, designSystemId: null, createdAt: 0, updatedAt: 0, metadata: { kind: 'dashboard' } }}
      onProjectChange={vi.fn()}
      onOpenArtifact={vi.fn()}
    />);
    expect(screen.getByText('仪表盘 Beta')).toBeTruthy();
    expect(screen.getByText(/模拟数据/)).toBeTruthy();
  });
});
