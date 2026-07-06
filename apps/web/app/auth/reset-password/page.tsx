'use client';

import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { resetPassword } from '../../../src/api/auth';

export default function ResetPasswordPage() {
  const token = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('token') ?? '';
  }, []);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'loading' | 'success' | 'error'; message: string }>({
    kind: 'idle',
    message: '',
  });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) {
      setStatus({ kind: 'error', message: '重置链接缺少必要参数，请重新打开邮件中的完整链接。' });
      return;
    }
    if (password.length < 8) {
      setStatus({ kind: 'error', message: '新密码至少需要 8 个字符。' });
      return;
    }
    if (password !== confirmPassword) {
      setStatus({ kind: 'error', message: '两次输入的密码不一致。' });
      return;
    }
    setStatus({ kind: 'loading', message: '正在重置密码...' });
    try {
      await resetPassword({ token, password });
      setStatus({ kind: 'success', message: '密码已重置，请使用新密码登录。' });
    } catch (error) {
      setStatus({
        kind: 'error',
        message: error instanceof Error ? error.message : '密码重置失败，请重新申请链接。',
      });
    }
  }

  return (
    <main className="auth-link-page">
      <section className="auth-link-panel">
        <span className="auth-link-brand">淘龙 AI</span>
        <h1>重置密码</h1>
        <p>请设置一个新的登录密码。</p>
        <form className="auth-link-form" onSubmit={handleSubmit}>
          <label>
            <span>新密码</span>
            <input
              type="password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          <label>
            <span>确认密码</span>
            <input
              type="password"
              minLength={8}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          <button className="auth-link-action" type="submit" disabled={status.kind === 'loading'}>
            {status.kind === 'loading' ? '提交中...' : '确认重置'}
          </button>
        </form>
        {status.message ? (
          <p className={`auth-link-message auth-link-message-${status.kind}`}>{status.message}</p>
        ) : null}
        {status.kind === 'success' ? (
          <a className="auth-link-secondary" href="/projects">返回登录</a>
        ) : null}
      </section>
    </main>
  );
}
