// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthModal } from '../../src/components/HomeLayout';
import { AuthProvider } from '../../src/state/auth';

afterEach(cleanup);

describe('AuthModal registration consent', () => {
  it('keeps consent required after shortening the mobile label', () => {
    render(
      <AuthProvider>
        <AuthModal onClose={vi.fn()} />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '立即注册' }));

    const consent = screen.getByRole('checkbox');
    expect((consent as HTMLInputElement).checked).toBe(false);
    expect(screen.getByText('阅读并同意', { exact: false })).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('your@email.com'), {
      target: { value: 'consent@example.test' },
    });
    fireEvent.change(screen.getByPlaceholderText('至少8个字符'), {
      target: { value: '12345678' },
    });
    fireEvent.click(screen.getByRole('button', { name: '注册' }));
    expect(screen.getByText('请阅读并同意隐私政策')).toBeTruthy();
  });
});
