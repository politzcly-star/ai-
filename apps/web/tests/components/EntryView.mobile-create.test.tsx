// @vitest-environment jsdom

import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MobileCreateSheet, MobileCreateTrigger } from '../../src/components/EntryView';
import { NewProjectPanel } from '../../src/components/NewProjectPanel';
import { WORD_LABEL } from '../../src/modules/word/definition';
import type { DesignSystemSummary, SkillSummary } from '../../src/types';

const skills: SkillSummary[] = [];
const designSystems: DesignSystemSummary[] = [];

class ResizeObserverMock {
  observe() {}
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  globalThis.ResizeObserver = ResizeObserverMock as typeof ResizeObserver;
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(cleanup);

function MobileCreateHarness({ onCreate = vi.fn() }: { onCreate?: ReturnType<typeof vi.fn> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <MobileCreateTrigger onOpen={() => setOpen(true)} />
      {open ? (
        <MobileCreateSheet onClose={() => setOpen(false)}>
          <NewProjectPanel
            skills={skills}
            designSystems={designSystems}
            defaultDesignSystemId={null}
            templates={[]}
            promptTemplates={[]}
            onCreate={onCreate}
          />
        </MobileCreateSheet>
      ) : null}
    </>
  );
}

describe('mobile project creation entry', () => {
  it('opens the dashboard Beta form from the mobile new-project control and submits it', () => {
    const onCreate = vi.fn();
    render(<MobileCreateHarness onCreate={onCreate} />);

    fireEvent.click(screen.getByRole('button', { name: '新建' }));
    const dialog = screen.getByRole('dialog', { name: '新建项目' });
    const form = within(dialog);

    fireEvent.click(form.getByRole('tab', { name: '仪表盘 Beta' }));
    expect(form.getByTestId('dashboard-brief-field').textContent).toContain('模拟数据');
    fireEvent.change(form.getByTestId('new-project-name'), { target: { value: '移动端仪表盘' } });
    fireEvent.change(form.getByTestId('dashboard-brief'), { target: { value: '查看销售趋势和渠道占比' } });
    fireEvent.click(form.getByTestId('create-project'));

    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({
      name: '移动端仪表盘',
      metadata: { kind: 'dashboard', dashboardBrief: '查看销售趋势和渠道占比' },
    }));
  });

  it('opens the Word form from the mobile new-project control and submits it', () => {
    const onCreate = vi.fn();
    render(<MobileCreateHarness onCreate={onCreate} />);

    fireEvent.click(screen.getByRole('button', { name: '\u65b0\u5efa' }));
    const form = within(screen.getByRole('dialog', { name: '\u65b0\u5efa\u9879\u76ee' }));
    fireEvent.click(form.getByRole('tab', { name: WORD_LABEL }));
    expect(form.getByTestId('word-requirement-field')).toBeTruthy();
    fireEvent.change(form.getByTestId('new-project-name'), { target: { value: 'Mobile Word brief' } });
    fireEvent.change(form.getByTestId('word-requirement'), { target: { value: 'Explain the mobile release actions.' } });
    fireEvent.click(form.getByTestId('create-project'));

    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Mobile Word brief',
      metadata: { kind: 'word', wordRequirement: 'Explain the mobile release actions.', wordStyleId: 'business-brief' },
    }));
  });
});
