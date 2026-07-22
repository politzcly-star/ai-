// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HelpCenter } from '../../src/components/HelpCenter';
import { I18nProvider } from '../../src/i18n';

afterEach(cleanup);

describe('HelpCenter', () => {
  it('uses the Chinese Help Center translation namespace', () => {
    render(
      <I18nProvider initial="zh-CN">
        <HelpCenter isOpen onClose={vi.fn()} />
      </I18nProvider>,
    );

    expect(screen.getByRole('dialog', { name: '帮助' })).toBeTruthy();
    expect(screen.getByText('新手指南')).toBeTruthy();
    expect(screen.getByText('常见问题')).toBeTruthy();
    expect(screen.getByText('查看完整帮助文档')).toBeTruthy();
  });
});
