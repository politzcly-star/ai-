// @vitest-environment jsdom

import { useState } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

  it('keeps the 390px creation sheet page-contained while tabs scroll internally', () => {
    render(<MobileCreateHarness />);

    fireEvent.click(screen.getByRole('button', { name: '\u65b0\u5efa' }));
    const dialog = screen.getByRole('dialog', { name: '\u65b0\u5efa\u9879\u76ee' });
    const form = within(dialog);
    const tabs = form.getAllByRole('tab');
    const shell = form.getByRole('tablist').closest('.newproj-tabs-shell');

    expect(tabs.map((tab) => tab.getAttribute('data-testid'))).toEqual([
      'new-project-tab-prototype',
      'new-project-tab-deck',
      'new-project-tab-template',
      'new-project-tab-image',
      'new-project-tab-dashboard',
      'new-project-tab-word',
      'new-project-tab-video',
    ]);
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Web',
      'PPT',
      'From template',
      'Image',
      '仪表盘 Beta',
      'Word 文档',
      'Video Beta',
    ]);
    expect(form.queryByRole('tab', { name: /Web \/ app prototype|GPT Image 2 image/i })).toBeNull();
    expect(form.queryByTestId('new-project-tab-audio')).toBeNull();
    expect(form.queryByTestId('new-project-tab-live-artifact')).toBeNull();
    expect(form.queryByTestId('new-project-tab-other')).toBeNull();
    expect(shell).not.toBeNull();

    fireEvent.click(form.getByRole('tab', { name: 'Video Beta' }));
    expect(form.getByTestId('video-beta-model-contract').textContent).toContain('HappyHorse / Jinsha · happyhorse-1.1-t2v');
    expect(form.queryByText('4:3')).toBeNull();
    expect(form.queryByText('3:4')).toBeNull();
    expect(form.queryByText(/image-to-video|built-in audio|reference image|upload image/i)).toBeNull();

    const styles = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(styles).toMatch(/\.newproj-tabs-shell\s*\{[^}]*overflow:\s*hidden;/);
    expect(styles).toMatch(/\.newproj-tabs\s*\{[^}]*overflow-x:\s*auto;/);
    expect(styles).toMatch(
      /@media \(max-width: 767px\) \{[\s\S]*?\.entry-mobile-create-sheet\s*\{[\s\S]*?width:\s*100%;[\s\S]*?overflow:\s*hidden;/,
    );
  });
});
