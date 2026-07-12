'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../state/auth';
import Link from 'next/link';
import { calculatePasswordStrength } from '../utils/password';
import type { PasswordStrength } from '../utils/password';

interface HomeHeaderProps {
  currentPath?: string;
}

const partnerLinks = [
  {
    name: '阿里云',
    tagline: '通义千问大模型',
    href: 'https://bailian.console.aliyun.com/cn-beijing?spm=5176.29597918.0.d_primary.6a7b133cSvbHcC&tab=model#/efm/model_experience_center/text?modelId=qwen3.7-max',
    logo: 'https://registry.npmmirror.com/@lobehub/icons-static-svg/latest/files/icons/bailian.svg',
  },
  {
    name: '金沙Token',
    tagline: 'AI大模型供应商',
    href: 'https://jinshaxinxi.cn',
    logo: 'https://jinshaxinxi.cn/logo.png?v=20260615-gold-logo',
  },
  {
    name: '云客服',
    tagline: '智能社交客服平台',
    href: 'https://yun800.com',
    logo: 'https://yun800.com/brand-assets/logo.svg?v=20260703',
  },
  {
    name: '社交圈',
    tagline: '海外社媒达人建联工具',
    href: 'https://shejiao360.com',
    logo: 'https://shejiao360.com/logo.png',
  },
  {
    name: '亚马逊选品',
    tagline: '亚马逊智能选品工具',
    href: 'https://weclaw.shop',
    logo: '/home/partner-amazon.png',
  },
  {
    name: '龙虾市场',
    tagline: 'OpenClaw技能市场',
    href: 'https://www.iclawstore.com',
    logo: 'https://www.iclawstore.com/clawd-logo.png',
  },
];

const friendlyLinks = [
  { label: 'USDT支付', href: 'https://xpay.plus' },
  { label: '韬龙版权', href: 'https://copy.taolong.com' },
  { label: '一元购系统', href: 'https://www.yungoucms.com' },
  { label: '免费API接口', href: 'https://api.jinshaxinxi.cn/type/3' },
];

// Shared login/register modal used by the homepage and app LoginGate.
export function AuthModal({ onClose }: { onClose: () => void }) {
  const { login, register } = useAuth();
  const [view, setView] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState<PasswordStrength>('');
  const [privacyPolicyAgreed, setPrivacyPolicyAgreed] = useState(false);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password, { rememberMe: true });
      onClose();
    } catch (err: any) {
      setError(err.message ?? '登录失败');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!privacyPolicyAgreed) {
      setError('请阅读并同意隐私政策');
      return;
    }
    if (password.length < 8) {
      setError('密码至少8个字符');
      return;
    }
    setSubmitting(true);
    try {
      await register(email, password, displayName || undefined, inviteCode.trim() || undefined);
      onClose();
    } catch (err: any) {
      setError(err.message ?? '注册失败');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const resp = await fetch('/api/auth/request-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error?.message ?? '发送失败，请稍后重试');
      } else {
        setMessage('如果邮箱存在，重置链接已发送。');
      }
    } catch {
      setError('发送失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-modal-backdrop">
      <div className="auth-modal" role="dialog" aria-modal="true">
        <button type="button" className="auth-modal-close" onClick={onClose} aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <div className="auth-modal-header">
          <div className="auth-modal-logo">淘龙</div>
        </div>

        {view === 'login' ? (
          <form onSubmit={handleLogin} className="auth-modal-form">
            <div className="auth-modal-field">
              <label>邮箱</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                autoFocus
              />
            </div>
            <div className="auth-modal-field">
              <label>密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            {error && <div className="auth-modal-error">{error}</div>}
            <button type="submit" className="auth-modal-submit" disabled={submitting}>
              {submitting ? '登录中...' : '登录'}
            </button>
            <div className="auth-modal-switch">
              <button type="button" onClick={() => { setView('forgot'); setError(''); setMessage(''); }}>
                忘记密码？
              </button>
              <span> · 还没有账号？</span>
              <button type="button" onClick={() => { setView('register'); setError(''); setMessage(''); setPassword(''); }}>
                立即注册
              </button>
            </div>
          </form>
        ) : view === 'register' ? (
          <form onSubmit={handleRegister} className="auth-modal-form">
            <div className="auth-modal-field">
              <label>昵称（选填）</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="你的昵称"
              />
            </div>
            <div className="auth-modal-field">
              <label>邮箱</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                autoFocus
              />
            </div>
            <div className="auth-modal-field">
              <label>密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setPasswordStrength(calculatePasswordStrength(e.target.value));
                }}
                placeholder="至少8个字符"
                required
                minLength={8}
              />
              {passwordStrength && (
                <div className="password-strength">
                  <div className={`password-strength-bar password-strength-${passwordStrength}`} style={{ width: passwordStrength === 'weak' ? '33%' : passwordStrength === 'medium' ? '66%' : '100%' }} />
                  <span className={`password-strength-label password-strength-${passwordStrength}`}>
                    {passwordStrength === 'weak' ? '弱' : passwordStrength === 'medium' ? '中' : '强'}
                  </span>
                </div>
              )}
            </div>
            <div className="auth-modal-field">
              <label>邀请码（选填）</label>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="可不填"
                autoComplete="off"
              />
            </div>
            <label className="auth-modal-privacy">
              <input
                type="checkbox"
                checked={privacyPolicyAgreed}
                onChange={(e) => setPrivacyPolicyAgreed(e.target.checked)}
              />
              <span>
                我已阅读并同意
                <a href="/faq/privacy" target="_blank">《隐私政策》</a>
                和
                <a href="/faq/terms" target="_blank">《用户协议》</a>
              </span>
            </label>
            {error && <div className="auth-modal-error">{error}</div>}
            <button type="submit" className="auth-modal-submit" disabled={submitting}>
              {submitting ? '注册中...' : '注册'}
            </button>
            <div className="auth-modal-switch">
              <span>已有账号？</span>
              <button type="button" onClick={() => { setView('login'); setError(''); setMessage(''); }}>
                立即登录
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleForgot} className="auth-modal-form">
            <div className="auth-modal-field">
              <label>邮箱</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                autoFocus
              />
            </div>
            {message && <div className="auth-modal-message">{message}</div>}
            {error && <div className="auth-modal-error">{error}</div>}
            <button type="submit" className="auth-modal-submit" disabled={submitting}>
              {submitting ? '发送中...' : '发送重置链接'}
            </button>
            <div className="auth-modal-switch">
              <button type="button" onClick={() => { setView('login'); setError(''); setMessage(''); }}>
                返回登录
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function HomeHeader({ currentPath = '/' }: HomeHeaderProps) {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const handleLoginClick = useCallback(() => {
    if (user) {
      window.location.href = '/projects';
    } else {
      setAuthModalOpen(true);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      const timer = setTimeout(() => {
        window.location.href = '/projects';
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [user]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const isActive = (path: string) => {
    if (path === '/' && currentPath === '/') return true;
    if (path !== '/' && currentPath.startsWith(path)) return true;
    return false;
  };

  return (
    <>
      <header className="home-header">
        <div className="home-header-inner">
          <Link href="/" className="home-brand">
            <img src="/logo.svg" alt="淘龙" width="32" height="32" />
            <span className="home-brand-text">淘龙</span>
          </Link>
          <nav className="home-header-nav" aria-label="主导航">
            <Link href="/" className={`home-nav-link ${isActive('/') ? 'active' : ''}`} aria-current={isActive('/') ? 'page' : undefined}>首页</Link>
            <Link href="/showcase" className={`home-nav-link ${isActive('/showcase') ? 'active' : ''}`} aria-current={isActive('/showcase') ? 'page' : undefined}>作品</Link>
            <Link href="/faq" className={`home-nav-link ${isActive('/faq') ? 'active' : ''}`} aria-current={isActive('/faq') ? 'page' : undefined}>帮助</Link>
          </nav>
          <div className="home-header-actions">
            {user ? (
              <a href="/projects" target="_blank" rel="noopener noreferrer" className="home-cta home-cta-primary">
                控制台
              </a>
            ) : (
              <button
                type="button"
                className="home-cta home-cta-primary"
                onClick={handleLoginClick}
              >
                登录
              </button>
            )}
          </div>
          <button
            type="button"
            className="home-nav-hamburger"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? '关闭菜单' : '打开菜单'}
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <>
          <div className="home-nav-mobile-overlay" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
          <nav className="home-nav-mobile-drawer" aria-label="移动端导航">
            <div className="home-nav-mobile-links">
              <Link href="/" className={`home-nav-mobile-link ${isActive('/') ? 'active' : ''}`} onClick={() => setMobileMenuOpen(false)}>首页</Link>
              <Link href="/showcase" className="home-nav-mobile-link" onClick={() => setMobileMenuOpen(false)}>作品</Link>
              <Link href="/faq" className="home-nav-mobile-link" onClick={() => setMobileMenuOpen(false)}>帮助</Link>
              {user ? (
                <a className="home-cta home-cta-primary" href="/projects" target="_blank" rel="noopener noreferrer" onClick={() => setMobileMenuOpen(false)}>控制台</a>
              ) : (
                <button type="button" className="home-cta home-cta-primary" onClick={() => { setMobileMenuOpen(false); handleLoginClick(); }}>
                  登录
                </button>
              )}
            </div>
          </nav>
        </>
      )}

      {authModalOpen && <AuthModal onClose={() => setAuthModalOpen(false)} />}
    </>
  );
}

export function HomePartners() {
  const carouselItems = [...partnerLinks, ...partnerLinks];

  return (
    <section className="home-partners" aria-labelledby="home-partners-title">
      <div className="home-partners-inner">
        <div className="home-partners-header">
          <h2 id="home-partners-title" className="home-section-kicker">合作生态</h2>
        </div>

        <div className="home-partners-viewport" aria-label="合作伙伴轮播">
          <div className="home-partners-track">
            {carouselItems.map((partner, index) => {
              const isDuplicate = index >= partnerLinks.length;

              return (
                <a
                  key={`${partner.name}-${index}`}
                  href={partner.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="home-partner-card"
                  aria-hidden={isDuplicate}
                  tabIndex={isDuplicate ? -1 : undefined}
                >
                  <span className="home-partner-logo" aria-hidden="true">
                    <img src={partner.logo} alt="" loading="lazy" />
                  </span>
                  <span className="home-partner-copy">
                    <strong>{partner.name}</strong>
                    <span>{partner.tagline}</span>
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomeFooter() {
  const filingLinks = [
    { label: '渝ICP备16004332号-30', href: 'https://beian.miit.gov.cn/' },
    { label: '公安备500108002004647号', href: 'https://beian.mps.gov.cn/#/query/webSearch?code=500108002004647' },
    { label: '渝B2-20200067', href: 'https://dxzhgl.miit.gov.cn/#/home' },
  ];
  const footerGroups = [
    {
      title: '产品',
      links: [
        { label: '作品展示', href: '/showcase' },
        { label: '常见问题', href: '/faq' },
      ],
    },
    {
      title: '法律',
      links: [
        { label: '隐私政策', href: '/faq/privacy' },
        { label: '用户协议', href: '/faq/terms' },
      ],
    },
  ];

  return (
    <footer className="home-footer">
      <div className="home-footer-inner">
        <div className="home-footer-brand">
          <div className="home-footer-logo">
            <img src="/logo.svg" alt="淘龙" width="32" height="32" />
            <span className="home-footer-logo-text">淘龙</span>
          </div>
          <p className="home-footer-tagline">AI 智能体设计工具</p>
        </div>

        <div className="home-footer-links">
          {footerGroups.map((group) => (
            <div key={group.title} className="home-footer-link-group">
              <h4 className="home-footer-link-title">{group.title}</h4>
              <ul className="home-footer-link-list">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link className="home-footer-link" href={link.href}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="home-footer-link-group home-footer-wechat-group">
            <h4 className="home-footer-link-title">微信公众号</h4>
            <div className="home-footer-wechat">
              <img src="/home/wechat-qr.png" alt="微信公众号二维码" loading="lazy" />
            </div>
          </div>

          <div className="home-footer-link-group">
            <h4 className="home-footer-link-title">友情链接</h4>
            <ul className="home-footer-link-list">
              {friendlyLinks.map((link) => (
                <li key={link.label}>
                  <a className="home-footer-link" href={link.href} target="_blank" rel="noopener noreferrer">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="home-footer-bottom">
        <div className="home-footer-bottom-inner">
          <p className="home-footer-copyright">
            © {new Date().getFullYear()} 淘龙 · AI 驱动的智能设计工具
          </p>
          <nav className="home-footer-filings" aria-label="备案信息">
            {filingLinks.map((link) => (
              <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer">
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
