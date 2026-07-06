'use client';

import { useEffect, useMemo, useState } from 'react';
import { verifyEmail } from '../../../src/api/auth';

type VerifyState =
  | { kind: 'checking' }
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string };

export default function VerifyEmailPage() {
  const [state, setState] = useState<VerifyState>({ kind: 'checking' });
  const token = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('token') ?? '';
  }, []);

  useEffect(() => {
    if (!token) {
      setState({ kind: 'error', message: '验证链接缺少必要参数，请重新打开邮件中的完整链接。' });
      return;
    }
    let cancelled = false;
    verifyEmail({ token })
      .then(() => {
        if (!cancelled) setState({ kind: 'success', message: '邮箱验证成功，正在进入工作台。' });
        window.setTimeout(() => { window.location.href = '/projects'; }, 900);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            kind: 'error',
            message: error instanceof Error ? error.message : '验证失败，请重新注册或联系客服。',
          });
        }
      });
    return () => { cancelled = true; };
  }, [token]);

  return (
    <main className="auth-link-page">
      <section className="auth-link-panel">
        <span className="auth-link-brand">淘龙 AI</span>
        <h1>{state.kind === 'success' ? '邮箱验证成功' : state.kind === 'error' ? '验证失败' : '正在验证邮箱'}</h1>
        <p>{state.kind === 'checking' ? '请稍候，我们正在确认你的邮箱。' : state.message}</p>
        {state.kind === 'error' ? (
          <a className="auth-link-action" href="/projects">返回登录</a>
        ) : null}
      </section>
    </main>
  );
}
