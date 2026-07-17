import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import type { Dict } from '../i18n/types';
import {
  adminLogin,
  adminLogout,
  getAdminMe,
  getAdminUsers,
  getAdminTransactions,
  getAdminStats,
  adminAddUserPoints,
  adminSetUserAdmin,
  getAdminPaymentConfig,
  saveAdminPaymentConfig,
  getAdminCardKeys,
  createAdminCardKey,
  deleteAdminCardKey,
  getAdminRechargeOrders,
  getAdminAiConfig,
  saveAdminAiConfig,
  getStoredAdminToken,
  getAdminAuditLogs,
  getAdminAuditLogStats,
  type AdminUser,
  type AdminTransaction,
  type AdminStats,
  type AdminPaymentConfig,
  type AdminAiConfig,
  type AdminAiConfigUpdate,
  type AdminCardKey,
  type AdminRechargeOrder,
  type AdminAuditLog,
  type AdminAuditLogStats,
} from '../api/admin';
import {
  listPendingShowcaseSubmissions,
  approveShowcaseSubmission,
  rejectShowcaseSubmission,
  type ShowcaseSubmission,
} from '../api/showcase';
import {
  fetchMediaProvidersFromDaemon,
  syncMediaProvidersToDaemon,
  saveMediaPricingToDaemon,
  fetchComposioConfigFromDaemon,
  syncComposioConfigToDaemon,
} from '../state/config';
import { MEDIA_PROVIDERS } from '../media/models';
import type { AppConfig, MediaProviderCredentials } from '../types';
import { IntegrationsSection } from './SettingsDialog';
import { LibrarySection } from './LibrarySection';

type AdminSection =
  | 'dashboard'
  | 'users'
  | 'transactions'
  | 'ai'
  | 'media'
  | 'connectors'
  | 'mcp'
  | 'library'
  | 'payment'
  | 'cardkeys'
  | 'showcase'
  | 'auditlogs';

const ADMIN_TOKEN_KEY = 'od:admin:token';
const ADMIN_EXPIRES_KEY = 'od:admin:expiresAt';

export function AdminPanel() {
  const { t } = useI18n();
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    const expiresAt = localStorage.getItem(ADMIN_EXPIRES_KEY);
    if (token && expiresAt && parseInt(expiresAt, 10) > Date.now()) {
      getAdminMe().then(({ user }) => {
        setAdminUser(user);
        setIsLoggedIn(true);
      }).catch(() => {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        localStorage.removeItem(ADMIN_EXPIRES_KEY);
        setIsLoggedIn(false);
      });
    } else {
      setIsLoggedIn(false);
    }
  }, []);

  const handleLogin = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const { user } = await adminLogin(loginEmail, loginPassword);
      setAdminUser(user);
      setIsLoggedIn(true);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoginLoading(false);
    }
  }, [loginEmail, loginPassword]);

  const handleLogout = useCallback(async () => {
    await adminLogout();
    setAdminUser(null);
    setIsLoggedIn(false);
  }, []);

  if (isLoggedIn === null) {
    return (
      <div className="admin-loading">
        <div className="admin-spinner" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="admin-login-page">
        <div className="admin-login-card">
          <div className="admin-login-logo">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <rect width="40" height="40" rx="10" fill="var(--accent)" />
              <text x="50%" y="55%" textAnchor="middle" dominantBaseline="middle" fontSize="20" fill="white" fontWeight="700">A</text>
            </svg>
          </div>
          <h1 className="admin-login-title">{t('admin.loginTitle')}</h1>
          <form className="admin-login-form" onSubmit={handleLogin}>
            <div className="field">
              <label className="field-label">{t('admin.email')}</label>
              <input
                type="email"
                className="field-input"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder={t('admin.emailPlaceholder')}
                required
                autoFocus
              />
            </div>
            <div className="field">
              <label className="field-label">{t('admin.password')}</label>
              <input
                type="password"
                className="field-input"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder={t('admin.passwordPlaceholder')}
                required
              />
            </div>
            {loginError && (
              <div className="admin-login-error">{loginError}</div>
            )}
            <button
              type="submit"
              className="primary admin-login-btn"
              disabled={loginLoading}
            >
              {loginLoading ? t('common.loading') : t('admin.loginButton')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-header">
          <svg width="28" height="28" viewBox="0 0 40 40" fill="none">
            <rect width="40" height="40" rx="10" fill="var(--accent)" />
            <text x="50%" y="55%" textAnchor="middle" dominantBaseline="middle" fontSize="20" fill="white" fontWeight="700">A</text>
          </svg>
          <span className="admin-sidebar-brand">{t('admin.brand')}</span>
        </div>
        <nav className="admin-nav">
          <button
            className={`admin-nav-item${section === 'dashboard' ? ' active' : ''}`}
            onClick={() => setSection('dashboard')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <rect x="1" y="1" width="6" height="6" rx="1" />
                <rect x="9" y="1" width="6" height="6" rx="1" />
                <rect x="1" y="9" width="6" height="6" rx="1" />
                <rect x="9" y="9" width="6" height="6" rx="1" />
              </svg>
            </span>
            {t('admin.navDashboard')}
          </button>
          <button
            className={`admin-nav-item${section === 'users' ? ' active' : ''}`}
            onClick={() => setSection('users')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <circle cx="6" cy="5" r="3" />
                <path d="M1 14c0-2.8 2.2-5 5-5s5 2.2 5 5" strokeWidth="0" />
                <circle cx="12" cy="5" r="2" opacity=".5" />
                <path d="M14 13c0-1.7-1-3-2.5-3.5" strokeWidth="0" opacity=".5" />
              </svg>
            </span>
            {t('admin.navUsers')}
          </button>
          <button
            className={`admin-nav-item${section === 'transactions' ? ' active' : ''}`}
            onClick={() => setSection('transactions')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <rect x="1" y="2" width="14" height="12" rx="2" fillOpacity="0" stroke="currentColor" strokeWidth="1.5" />
                <line x1="4" y1="6" x2="12" y2="6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="4" y1="10" x2="9" y2="10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
            {t('admin.navTransactions')}
          </button>
          <button
            className={`admin-nav-item${section === 'ai' ? ' active' : ''}`}
            onClick={() => setSection('ai')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 1.5L2 4.5v4l6 3 6-3v-4l-6-3z" fillOpacity="0" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                <circle cx="8" cy="8" r="1.5" />
              </svg>
            </span>
            AI 配置
          </button>
          <div className="admin-nav-divider" />
          <button
            className={`admin-nav-item${section === 'media' ? ' active' : ''}`}
            onClick={() => setSection('media')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <rect x="1" y="2" width="14" height="10" rx="2" fillOpacity="0" stroke="currentColor" strokeWidth="1.5" />
                <path d="M1 6l4-3 3 2 3-2 4 3" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                <circle cx="8" cy="11" r="1.5" />
              </svg>
            </span>
            {t('admin.navMediaProviders')}
          </button>
          <button
            className={`admin-nav-item${section === 'connectors' ? ' active' : ''}`}
            onClick={() => setSection('connectors')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <circle cx="8" cy="8" r="2" />
                <circle cx="3" cy="4" r="1.5" />
                <circle cx="13" cy="4" r="1.5" />
                <circle cx="3" cy="12" r="1.5" />
                <circle cx="13" cy="12" r="1.5" />
                <line x1="4.5" y1="4.5" x2="6" y2="6.5" stroke="currentColor" strokeWidth="1.2" />
                <line x1="11.5" y1="4.5" x2="10" y2="6.5" stroke="currentColor" strokeWidth="1.2" />
                <line x1="4.5" y1="11.5" x2="6" y2="9.5" stroke="currentColor" strokeWidth="1.2" />
                <line x1="11.5" y1="11.5" x2="10" y2="9.5" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </span>
            {t('admin.navConnectors')}
          </button>
          <button
            className={`admin-nav-item${section === 'mcp' ? ' active' : ''}`}
            onClick={() => setSection('mcp')}
            title={t('admin.navMcpTitle')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path
                  d="M5 3h6v2H7v2h4v2H7v2h4v2H5V3z"
                  fillOpacity="0"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <circle cx="11" cy="5" r="1" />
              </svg>
            </span>
            {t('admin.navMcp')}
          </button>
          <button
            className={`admin-nav-item${section === 'library' ? ' active' : ''}`}
            onClick={() => setSection('library')}
            title={t('admin.navLibraryTitle')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <rect x="1" y="1" width="6" height="6" rx="1" fillOpacity="0" stroke="currentColor" strokeWidth="1.3" />
                <rect x="9" y="1" width="6" height="6" rx="1" fillOpacity="0" stroke="currentColor" strokeWidth="1.3" />
                <rect x="1" y="9" width="6" height="6" rx="1" fillOpacity="0" stroke="currentColor" strokeWidth="1.3" />
                <rect x="9" y="9" width="6" height="6" rx="1" fillOpacity="0" stroke="currentColor" strokeWidth="1.3" />
              </svg>
            </span>
            {t('admin.navLibrary')}
          </button>
          <div className="admin-nav-divider" />
          <button
            className={`admin-nav-item${section === 'payment' ? ' active' : ''}`}
            onClick={() => setSection('payment')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <rect x="1" y="3" width="14" height="10" rx="2" fillOpacity="0" stroke="currentColor" strokeWidth="1.5" />
                <line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" strokeWidth="1.5" />
                <line x1="4" y1="11" x2="7" y2="11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
            {t('admin.navPaymentConfig')}
          </button>
          <button
            className={`admin-nav-item${section === 'cardkeys' ? ' active' : ''}`}
            onClick={() => setSection('cardkeys')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <rect x="1" y="5" width="14" height="8" rx="2" fillOpacity="0" stroke="currentColor" strokeWidth="1.5" />
                <line x1="1" y1="8.5" x2="15" y2="8.5" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
                <line x1="5" y1="5" x2="5" y2="10" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="12" cy="11.5" r="1" />
              </svg>
            </span>
            {t('admin.navCardKeys')}
          </button>
          <button
            className={`admin-nav-item${section === 'showcase' ? ' active' : ''}`}
            onClick={() => setSection('showcase')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 1l2 4h4l-3 3 1 5-4-2-4 2 1-5-3-3h4l2-4z" fillOpacity="0" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              </svg>
            </span>
            {t('admin.navShowcase')}
          </button>
          <div className="admin-nav-divider" />
          <button
            className={`admin-nav-item${section === 'auditlogs' ? ' active' : ''}`}
            onClick={() => setSection('auditlogs')}
          >
            <span className="admin-nav-icon">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <rect x="1" y="1" width="14" height="14" rx="2" fillOpacity="0" stroke="currentColor" strokeWidth="1.4" />
                <line x1="4" y1="5" x2="12" y2="5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                <line x1="4" y1="8" x2="10" y2="8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                <line x1="4" y1="11" x2="8" y2="11" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </span>
            {t('admin.navAuditLogs')}
          </button>
        </nav>
        <div className="admin-sidebar-footer">
          <div className="admin-user-info">
            <span className="admin-user-email">{adminUser?.email}</span>
            <span className="admin-user-role">{t('admin.adminRole')}</span>
          </div>
          <button className="admin-logout-btn" onClick={handleLogout} title={t('admin.logout')}>
            <svg width="15" height="15" viewBox="0 0 15 15" fill="currentColor">
              <path d="M5 1h7v2h-1v10H6V3H5V1z" fillOpacity="0" stroke="currentColor" strokeWidth="1.2" />
              <path d="M9 7.5l3 2.5-3 2.5" fillOpacity="0" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
              <line x1="1" y1="7.5" x2="9" y2="7.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <div className="admin-content">
          {section === 'dashboard' && <DashboardSection t={t} />}
          {section === 'users' && <UsersSection t={t} />}
          {section === 'transactions' && <TransactionsSection t={t} />}
          {section === 'ai' && <AiConfigSection t={t} />}
          {section === 'media' && <AdminMediaSection t={t} />}
          {section === 'connectors' && <AdminConnectorsSection t={t} />}
          {section === 'mcp' && <IntegrationsSection />}
          {section === 'library' && <AdminLibrarySection />}
          {section === 'payment' && <PaymentConfigSection t={t} />}
          {section === 'cardkeys' && <CardKeysSection t={t} />}
          {section === 'auditlogs' && <AuditLogsSection t={t} />}
          {section === 'showcase' && <ShowcaseReviewSection t={t} />}
        </div>
      </main>
    </div>
  );
}

// ---------- Dashboard ----------

function DashboardSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAdminStats().then((s) => {
      setStats(s);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="admin-section">
        <h1 className="admin-page-title">{t('admin.navDashboard')}</h1>
        <div className="admin-loading">
          <div className="admin-spinner" />
        </div>
      </div>
    );
  }

  const fmt = (n: number) => n.toLocaleString();

  return (
    <div className="admin-section">
      <h1 className="admin-page-title">{t('admin.navDashboard')}</h1>
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-label">{t('admin.statTotalUsers')}</div>
          <div className="admin-stat-value">{fmt(stats?.totalUsers ?? 0)}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">{t('admin.statTotalRecharge')}</div>
          <div className="admin-stat-value admin-stat-value-positive">{fmt(stats?.totalRecharge ?? 0)}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">{t('admin.statTotalConsumption')}</div>
          <div className="admin-stat-value admin-stat-value-negative">{fmt(stats?.totalConsumption ?? 0)}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">{t('admin.statTotalPoints')}</div>
          <div className="admin-stat-value">{fmt(stats?.totalPointsBalance ?? 0)}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">{t('admin.statRecentRecharges')}</div>
          <div className="admin-stat-value">{fmt(stats?.recentRecharges ?? 0)}</div>
        </div>
      </div>
    </div>
  );
}

// ---------- Users ----------

function UsersSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 20;
  const [actionTarget, setActionTarget] = useState<AdminUser | null>(null);
  const [actionAmount, setActionAmount] = useState('');
  const [actionDesc, setActionDesc] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const load = useCallback((s: string, o: number) => {
    setLoading(true);
    getAdminUsers({ search: s, limit, offset: o }).then((res) => {
      setUsers(res.users);
      setTotal(res.total);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => { load(search, offset); }, [load, search, offset]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setOffset(0);
  };

  const handlePrev = () => setOffset((o) => Math.max(0, o - limit));
  const handleNext = () => setOffset((o) => o + limit < total ? o + limit : o);

  const openAddPoints = (user: AdminUser) => {
    setActionTarget(user);
    setActionAmount('');
    setActionDesc('');
    setActionError('');
    setActionSuccess('');
  };

  const handleAddPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;
    setActionLoading(true);
    setActionError('');
    setActionSuccess('');
    try {
      const amount = parseInt(actionAmount, 10);
      if (!amount || isNaN(amount)) {
        setActionError('Invalid amount');
        return;
      }
      const { user } = await adminAddUserPoints(actionTarget.id, amount, actionDesc);
      setUsers((prev) => prev.map((u) => u.id === user.id ? user : u));
      setActionSuccess(t('admin.pointsAdded'));
      setTimeout(() => setActionTarget(null), 1500);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setActionLoading(false);
    }
  };

  const toggleAdmin = async (user: AdminUser) => {
    try {
      const { user: updated } = await adminSetUserAdmin(user.id, !user.isAdmin);
      setUsers((prev) => prev.map((u) => u.id === updated.id ? updated : u));
    } catch {
      // Silently fail
    }
  };

  const fmtDate = (ts: number) => new Date(ts).toLocaleDateString();

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h1 className="admin-page-title">{t('admin.navUsers')}</h1>
        <div className="admin-search-bar">
          <input
            type="search"
            className="admin-search-input"
            placeholder={t('common.search')}
            value={search}
            onChange={handleSearchChange}
          />
        </div>
      </div>
      {loading ? (
        <div className="admin-loading"><div className="admin-spinner" /></div>
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t('admin.colEmail')}</th>
                  <th>{t('admin.colDisplayName')}</th>
                  <th>{t('admin.colBalance')}</th>
                  <th>{t('admin.colAdmin')}</th>
                  <th>{t('admin.colJoined')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr><td colSpan={6} className="admin-table-empty">{t('admin.noUsers')}</td></tr>
                ) : users.map((u) => (
                  <tr key={u.id}>
                    <td className="admin-td-email">{u.email}</td>
                    <td>{u.displayName ?? '—'}</td>
                    <td className="admin-td-num">{u.pointsBalance.toLocaleString()}</td>
                    <td>
                      <button
                        className={`admin-badge ${u.isAdmin ? 'admin-badge-green' : 'admin-badge-muted'}`}
                        onClick={() => toggleAdmin(u)}
                        title={t('admin.toggleAdmin')}
                      >
                        {u.isAdmin ? t('admin.yes') : t('admin.no')}
                      </button>
                    </td>
                    <td className="admin-td-date">{fmtDate(u.createdAt)}</td>
                    <td>
                      <button
                        className="admin-action-btn"
                        onClick={() => openAddPoints(u)}
                        title={t('admin.addPoints')}
                      >
                        + {t('admin.points')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-pagination">
            <span className="admin-pagination-info">
              {offset + 1}–{Math.min(offset + limit, total)} / {total}
            </span>
            <button className="admin-pagination-btn" onClick={handlePrev} disabled={offset === 0}>
              {t('admin.prev')}
            </button>
            <button className="admin-pagination-btn" onClick={handleNext} disabled={offset + limit >= total}>
              {t('admin.next')}
            </button>
          </div>
        </>
      )}

      {actionTarget && (
        <div className="admin-modal-backdrop" onClick={() => setActionTarget(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="admin-modal-title">{t('admin.addPointsTo', { email: actionTarget.email })}</h2>
            <form onSubmit={handleAddPoints}>
              <div className="field">
                <label className="field-label">{t('admin.pointsAmount')}</label>
                <input
                  type="number"
                  className="field-input"
                  value={actionAmount}
                  onChange={(e) => setActionAmount(e.target.value)}
                  placeholder="100"
                  autoFocus
                />
              </div>
              <div className="field">
                <label className="field-label">{t('admin.pointsDesc')}</label>
                <input
                  type="text"
                  className="field-input"
                  value={actionDesc}
                  onChange={(e) => setActionDesc(e.target.value)}
                  placeholder={t('admin.pointsDescPlaceholder')}
                />
              </div>
              {actionError && <div className="admin-action-error">{actionError}</div>}
              {actionSuccess && <div className="admin-action-success">{actionSuccess}</div>}
              <div className="admin-modal-foot">
                <button type="button" className="ghost" onClick={() => setActionTarget(null)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="primary" disabled={actionLoading}>
                  {actionLoading ? t('common.loading') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Transactions ----------

function TransactionsSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filterKind, setFilterKind] = useState<'all' | 'credit' | 'debit'>('all');
  const [offset, setOffset] = useState(0);
  const limit = 50;

  const load = useCallback((kind?: string) => {
    setLoading(true);
    getAdminTransactions({
      kind: kind === 'all' ? undefined : kind as 'credit' | 'debit',
      limit,
      offset,
    }).then((res) => {
      setTransactions(res.transactions);
      setTotal(res.total);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [offset]);

  useEffect(() => { load(filterKind); }, [load, filterKind]);

  const handlePrev = () => setOffset((o) => Math.max(0, o - limit));
  const handleNext = () => setOffset((o) => o + limit < total ? o + limit : o);

  const fmtDate = (ts: number) => new Date(ts).toLocaleString();

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h1 className="admin-page-title">{t('admin.navTransactions')}</h1>
        <div className="admin-filter-tabs">
          <button
            className={`admin-filter-tab${filterKind === 'all' ? ' active' : ''}`}
            onClick={() => { setFilterKind('all'); setOffset(0); }}
          >{t('common.all')}</button>
          <button
            className={`admin-filter-tab${filterKind === 'credit' ? ' active' : ''}`}
            onClick={() => { setFilterKind('credit'); setOffset(0); }}
          >{t('admin.recharge')}</button>
          <button
            className={`admin-filter-tab${filterKind === 'debit' ? ' active' : ''}`}
            onClick={() => { setFilterKind('debit'); setOffset(0); }}
          >{t('admin.consumption')}</button>
        </div>
      </div>
      {loading ? (
        <div className="admin-loading"><div className="admin-spinner" /></div>
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t('admin.colUser')}</th>
                  <th>{t('admin.colType')}</th>
                  <th>{t('admin.colAmount')}</th>
                  <th>{t('admin.colBalanceAfter')}</th>
                  <th>{t('admin.colDescription')}</th>
                  <th>{t('admin.colTime')}</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr><td colSpan={6} className="admin-table-empty">{t('admin.noTransactions')}</td></tr>
                ) : transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="admin-td-email">{tx.userEmail}</td>
                    <td>
                      <span className={`admin-badge ${tx.kind === 'credit' ? 'admin-badge-green' : 'admin-badge-red'}`}>
                        {tx.kind === 'credit' ? t('admin.recharge') : t('admin.consumption')}
                      </span>
                    </td>
                    <td className={`admin-td-num ${tx.kind === 'credit' ? 'admin-td-positive' : 'admin-td-negative'}`}>
                      {tx.kind === 'credit' ? '+' : ''}{tx.amount.toLocaleString()}
                    </td>
                    <td className="admin-td-num">{tx.balanceAfter.toLocaleString()}</td>
                    <td>{tx.description ?? '—'}</td>
                    <td className="admin-td-date">{fmtDate(tx.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-pagination">
            <span className="admin-pagination-info">
              {offset + 1}–{Math.min(offset + limit, total)} / {total}
            </span>
            <button className="admin-pagination-btn" onClick={handlePrev} disabled={offset === 0}>
              {t('admin.prev')}
            </button>
            <button className="admin-pagination-btn" onClick={handleNext} disabled={offset + limit >= total}>
              {t('admin.next')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Media Providers (Admin) ----------

function AdminMediaSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [providers, setProviders] = useState<Record<string, MediaProviderCredentials>>({});
  const [imagePricing, setImagePricing] = useState<{ '1K': string; '2K': string; '4K': string }>({ '1K': '', '2K': '', '4K': '' });
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ kind: 'success' | 'error'; msg: string } | null>(null);
  const [visibleKeys, setVisibleKeys] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    fetchMediaProvidersFromDaemon({ authToken: getStoredAdminToken() }).then((result) => {
      if (result.status === 'ok') {
        setProviders(result.providers ?? {});
        const configured = result.pricing?.['gpt-image-2']?.high ?? {};
        setImagePricing({ '1K': configured['1K'] ? String(configured['1K']) : '', '2K': configured['2K'] ? String(configured['2K']) : '', '4K': configured['4K'] ? String(configured['4K']) : '' });
      }
    }).catch(() => {});
  }, []);

  const updateProvider = (
    id: string,
    patch: { apiKey?: string; baseUrl?: string; model?: string },
  ) => {
    setProviders((curr) => {
      const prev = curr[id] ?? { apiKey: '', baseUrl: '', model: '' };
      const next = { ...prev, ...patch };
      const map = { ...curr };
      const isEmpty = !next.apiKey?.trim() && !next.baseUrl?.trim() && !next.model?.trim();
      if (isEmpty) {
        delete map[id];
      } else {
        map[id] = next;
      }
      return map;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveNotice(null);
    try {
      await syncMediaProvidersToDaemon(providers, {
        authToken: getStoredAdminToken(),
        daemonProviders: providers,
        throwOnError: true,
      });
      const high: Partial<Record<'1K' | '2K' | '4K', number>> = {};
      for (const tier of ['1K', '2K', '4K'] as const) {
        if (imagePricing[tier].trim()) high[tier] = Number(imagePricing[tier]);
      }
      await saveMediaPricingToDaemon({ 'gpt-image-2': { high } }, getStoredAdminToken());
      setSaveNotice({ kind: 'success', msg: t('admin.saved') });
    } catch {
      setSaveNotice({ kind: 'error', msg: t('admin.saveFailed') });
    } finally {
      setSaving(false);
    }
  };

  const toggleVisibility = (id: string) => {
    setVisibleKeys((curr) => {
      const next = new Set(curr);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visibleProviders = MEDIA_PROVIDERS
    .filter((p) => p.settingsVisible !== false)
    .sort((a, b) => {
      const aConfigured = Boolean(providers[a.id]?.apiKey || providers[a.id]?.baseUrl);
      const bConfigured = Boolean(providers[b.id]?.apiKey || providers[b.id]?.baseUrl);
      if (aConfigured !== bConfigured) return aConfigured ? -1 : 1;
      return a.label.localeCompare(b.label);
    });

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h1 className="admin-page-title">{t('admin.navMediaProviders')}</h1>
        <button
          className="primary"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? t('common.loading') : t('common.save')}
        </button>
      </div>
      {saveNotice && (
        <div className={`admin-notice admin-notice-${saveNotice.kind}`}>
          {saveNotice.msg}
        </div>
      )}
      <p className="admin-section-desc">{t('admin.mediaProvidersDesc')}</p>
      <div className="admin-media-card">
        <div className="admin-media-card-head">
          <div>
            <div className="admin-media-card-name">GPT Image 2 计费</div>
            <div className="admin-media-card-hint">高质量模式 · 每次成功生成所需积分；留空将停用对应尺寸。</div>
          </div>
        </div>
        <div className="admin-media-card-body">
          {(['1K', '2K', '4K'] as const).map((tier) => (
            <div className="field" key={tier}>
              <label className="field-label">{tier} 积分</label>
              <input className="field-input" type="number" min={1} step={1} value={imagePricing[tier]} onChange={(event) => setImagePricing((current) => ({ ...current, [tier]: event.target.value }))} />
            </div>
          ))}
        </div>
      </div>
      <div className="admin-media-list">
        {visibleProviders.map((provider) => {
          const entry = providers[provider.id] ?? { apiKey: '', baseUrl: '', model: '' };
          const apiKeyVisible = visibleKeys.has(provider.id);
          return (
            <div key={provider.id} className="admin-media-card">
              <div className="admin-media-card-head">
                <div>
                  <div className="admin-media-card-name">{provider.label}</div>
                  <div className="admin-media-card-hint">{provider.hint}</div>
                </div>
                <span className={`admin-badge ${provider.integrated ? 'admin-badge-green' : 'admin-badge-muted'}`}>
                  {provider.integrated ? 'Integrated' : 'Unsupported'}
                </span>
              </div>
              <div className="admin-media-card-body">
                <div className="field">
                  <label className="field-label">{t('admin.apiKey')}</label>
                  <div className="admin-secret-row">
                    <input
                      type={apiKeyVisible ? 'text' : 'password'}
                      className="field-input"
                      value={entry.apiKey ?? ''}
                      placeholder={t('admin.apiKeyPlaceholder')}
                      onChange={(e) => updateProvider(provider.id, { apiKey: e.target.value })}
                      disabled={!provider.integrated}
                    />
                    <button
                      type="button"
                      className="admin-secret-toggle"
                      onClick={() => toggleVisibility(provider.id)}
                      aria-label={apiKeyVisible ? t('settings.hideKey') : t('settings.showKey')}
                    >
                      {apiKeyVisible ? '👁' : '👁‍🗨'}
                    </button>
                  </div>
                </div>
                <div className="field">
                  <label className="field-label">{t('admin.baseUrl')}</label>
                  <input
                    type="text"
                    className="field-input"
                    value={entry.baseUrl ?? ''}
                    placeholder={provider.defaultBaseUrl || 'https://api.example.com'}
                    onChange={(e) => updateProvider(provider.id, { baseUrl: e.target.value })}
                    disabled={!provider.integrated}
                  />
                </div>
                {provider.supportsCustomModel && (
                  <div className="field">
                    <label className="field-label">{t('admin.customModel')}</label>
                    <input
                      type="text"
                      className="field-input"
                      value={entry.model ?? ''}
                      placeholder={t('admin.modelIdPlaceholder')}
                      onChange={(e) => updateProvider(provider.id, { model: e.target.value })}
                      disabled={!provider.integrated}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Connectors (Admin) ----------

function AdminConnectorsSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [composioKey, setComposioKey] = useState('');
  const [savedKey, setSavedKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    fetchComposioConfigFromDaemon().then((config) => {
      if (config) {
        setSavedKey(config.apiKeyTail ?? '');
      }
    }).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const saved = await syncComposioConfigToDaemon({ apiKey: composioKey });
      if (saved) {
        setSavedKey(composioKey.trim().slice(-4));
        setComposioKey('');
        setNotice({ kind: 'success', msg: t('admin.saved') });
      } else {
        setNotice({ kind: 'error', msg: t('admin.saveFailed') });
      }
    } catch {
      setNotice({ kind: 'error', msg: t('admin.saveFailed') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-section">
      <h1 className="admin-page-title">{t('admin.navConnectors')}</h1>
      <p className="admin-section-desc">{t('admin.connectorsDesc')}</p>
      <div className="admin-connectors-card">
        <div className="admin-connectors-card-head">
          <div>
            <div className="admin-media-card-name">{t('admin.composio')}</div>
            <div className="admin-media-card-hint">
              {t('admin.connectorsComposioHint')}
            </div>
          </div>
          {savedKey && (
            <span className="admin-badge admin-badge-green">
              {t('admin.saved')}: ••••{savedKey}
            </span>
          )}
        </div>
        <form onSubmit={handleSave}>
          <div className="field">
            <label className="field-label">{t('admin.apiKey')}</label>
            <div className="admin-secret-row">
              <input
                type="password"
                className="field-input"
                value={composioKey}
                onChange={(e) => setComposioKey(e.target.value)}
                placeholder={t('admin.connectorsKeyPlaceholder')}
              />
            </div>
          </div>
          {notice && (
            <div className={`admin-notice admin-notice-${notice.kind}`}>{notice.msg}</div>
          )}
          <button type="submit" className="primary" disabled={saving || !composioKey.trim()}>
            {saving ? t('common.loading') : t('common.save')}
          </button>
        </form>
      </div>
    </div>
  );
}

// ---------- AI Config (Global BYOK) ----------

function AiConfigSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [form, setForm] = useState<AdminAiConfig & { apiKey: string }>({
    provider: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: '',
    apiKeyConfigured: false,
    apiKeyTail: '',
    model: 'qwen-plus',
    costPerCall: 1,
    enabled: false,
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; msg: string } | null>(null);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    getAdminAiConfig().then((cfg) => {
      setForm({
        provider: cfg.provider,
        baseUrl: cfg.baseUrl,
        apiKey: '',
        apiKeyConfigured: cfg.apiKeyConfigured,
        apiKeyTail: cfg.apiKeyTail,
        model: cfg.model,
        costPerCall: cfg.costPerCall,
        enabled: cfg.enabled,
      });
    }).catch(() => {});
  }, []);

  const update = (patch: Partial<AdminAiConfig & { apiKey: string }>) => setForm((f) => ({ ...f, ...patch }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload: Partial<AdminAiConfigUpdate> = {
        provider: form.provider,
        baseUrl: form.baseUrl,
        model: form.model,
        costPerCall: form.costPerCall,
        enabled: form.enabled,
      };
      if (form.apiKey.trim()) payload.apiKey = form.apiKey;
      await saveAdminAiConfig(payload);
      if (form.apiKey.trim()) {
        setForm((current) => ({
          ...current,
          apiKey: '',
          apiKeyConfigured: true,
          apiKeyTail: form.apiKey.trim().slice(-4),
        }));
      }
      setNotice({ kind: 'success', msg: 'AI 配置已保存' });
    } catch (err) {
      setNotice({ kind: 'error', msg: (err as Error).message || '保存失败' });
    } finally {
      setSaving(false);
    }
  };

  const clearApiKey = async () => {
    setSaving(true);
    setNotice(null);
    try {
      await saveAdminAiConfig({ clearApiKey: true });
      setForm((current) => ({ ...current, apiKey: '', apiKeyConfigured: false, apiKeyTail: '' }));
      setNotice({ kind: 'success', msg: 'API Key 已清除' });
    } catch (err) {
      setNotice({ kind: 'error', msg: (err as Error).message || '清除失败' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-section">
      <h2>AI 全局配置</h2>
      <p className="admin-section-desc">
        配置服务器统一使用的 AI 提供商。启用后所有用户将消耗积分调用该模型（无需各自配置 API Key）。
      </p>
      <form onSubmit={onSubmit} className="admin-form">
        <label>
          <span>提供商</span>
          <select
            value={form.provider}
            onChange={(e) => update({ provider: e.target.value as AdminAiConfig['provider'] })}
          >
            <option value="openai">OpenAI 兼容（含通义千问）</option>
            <option value="anthropic">Anthropic</option>
            <option value="azure">Azure OpenAI</option>
            <option value="google">Google Gemini</option>
            <option value="ollama">Ollama（本地）</option>
          </select>
        </label>
        <label>
          <span>Base URL</span>
          <input
            type="text"
            value={form.baseUrl}
            onChange={(e) => update({ baseUrl: e.target.value })}
            placeholder="https://dashscope.aliyuncs.com/compatible-mode/v1"
          />
        </label>
        <label>
          <span>API Key</span>
          <div className="admin-input-with-toggle">
            <input
              type={showKey ? 'text' : 'password'}
              value={form.apiKey}
              onChange={(e) => update({ apiKey: e.target.value })}
              placeholder="留空表示不修改已有密钥"
            />
            <button type="button" onClick={() => setShowKey((s) => !s)}>
              {showKey ? '隐藏' : '显示'}
            </button>
            {form.apiKeyConfigured && (
              <button type="button" onClick={clearApiKey} disabled={saving}>
                清除
              </button>
            )}
          </div>
          {form.apiKeyConfigured && (
            <span className="field-hint">已配置{form.apiKeyTail ? `（尾号 ${form.apiKeyTail}）` : ''}</span>
          )}
        </label>
        <label>
          <span>模型名称</span>
          <input
            type="text"
            value={form.model}
            onChange={(e) => update({ model: e.target.value })}
            placeholder="qwen-plus"
          />
        </label>
        <label>
          <span>每次调用消耗积分</span>
          <input
            type="number"
            min={1}
            value={form.costPerCall}
            onChange={(e) => update({ costPerCall: Math.max(1, Number(e.target.value) || 1) })}
          />
        </label>
        <label className="admin-checkbox">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => update({ enabled: e.target.checked })}
          />
          <span>启用 AI 服务（启用后用户开始消耗积分）</span>
        </label>
        {notice && <div className={`admin-notice admin-notice-${notice.kind}`}>{notice.msg}</div>}
        <button type="submit" className="primary" disabled={saving}>
          {saving ? t('common.loading') : t('common.save')}
        </button>
      </form>
    </div>
  );
}

// ---------- Payment Config ----------

function PaymentConfigSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [config, setConfig] = useState<AdminPaymentConfig | null>(null);
  const [form, setForm] = useState({
    alipayAppId: '',
    alipayPrivateKey: '',
    alipayPublicKey: '',
    alipayEnabled: false,
    wechatMchId: '',
    wechatApiKey: '',
    wechatAppId: '',
    wechatEnabled: false,
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; msg: string } | null>(null);
  const [showAlipayPriv, setShowAlipayPriv] = useState(false);
  const [showAlipayPub, setShowAlipayPub] = useState(false);
  const [showWechatApi, setShowWechatApi] = useState(false);

  useEffect(() => {
    getAdminPaymentConfig().then((cfg) => {
      setConfig(cfg);
      setForm({
        alipayAppId: cfg.alipayAppId || '',
        alipayPrivateKey: '',
        alipayPublicKey: '',
        alipayEnabled: cfg.alipayEnabled,
        wechatMchId: cfg.wechatMchId || '',
        wechatApiKey: '',
        wechatAppId: cfg.wechatAppId || '',
        wechatEnabled: cfg.wechatEnabled,
      });
    }).catch(() => {});
  }, []);

  const update = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await saveAdminPaymentConfig(form);
      setNotice({ kind: 'success', msg: t('admin.saved') });
    } catch {
      setNotice({ kind: 'error', msg: t('admin.saveFailed') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h1 className="admin-page-title">{t('admin.navPaymentConfig')}</h1>
      </div>
      {notice && (
        <div className={`admin-notice admin-notice-${notice.kind}`}>{notice.msg}</div>
      )}
      <form onSubmit={handleSave}>
        <div className="admin-payment-grid">
          {/* Alipay */}
          <div className="admin-payment-card">
            <div className="admin-payment-card-head">
              <span className="admin-payment-name">{t('admin.alipay')}</span>
              <label className="admin-toggle-row">
                <span className="admin-toggle-label">{t('admin.enable')}</span>
                <input
                  type="checkbox"
                  className="admin-toggle"
                  checked={form.alipayEnabled}
                  onChange={(e) => update({ alipayEnabled: e.target.checked })}
                />
              </label>
            </div>
            <div className="field">
              <label className="field-label">{t('admin.alipayAppId')}</label>
              <input type="text" className="field-input" value={form.alipayAppId}
                onChange={(e) => update({ alipayAppId: e.target.value })} placeholder="2021xxxxxx" />
            </div>
            <div className="field">
              <label className="field-label">{t('admin.alipayPrivateKey')}</label>
              <div className="admin-secret-row">
                <input type={showAlipayPriv ? 'text' : 'password'} className="field-input" value={form.alipayPrivateKey}
                  onChange={(e) => update({ alipayPrivateKey: e.target.value })} placeholder={config?.hasAlipayKeys ? '••••••••' : 'MIIEvQIBAAJBA…'} />
                <button type="button" className="admin-secret-toggle"
                  onClick={() => setShowAlipayPriv((v) => !v)}>{showAlipayPriv ? '🙈' : '👁'}</button>
              </div>
            </div>
            <div className="field">
              <label className="field-label">{t('admin.alipayPublicKey')}</label>
              <div className="admin-secret-row">
                <input type={showAlipayPub ? 'text' : 'password'} className="field-input" value={form.alipayPublicKey}
                  onChange={(e) => update({ alipayPublicKey: e.target.value })} placeholder={config?.hasAlipayKeys ? '••••••••' : 'MIIBIjANBgkqhki…'} />
                <button type="button" className="admin-secret-toggle"
                  onClick={() => setShowAlipayPub((v) => !v)}>{showAlipayPub ? '🙈' : '👁'}</button>
              </div>
            </div>
          </div>

          {/* WeChat Pay */}
          <div className="admin-payment-card">
            <div className="admin-payment-card-head">
              <span className="admin-payment-name">{t('admin.wechatPay')}</span>
              <label className="admin-toggle-row">
                <span className="admin-toggle-label">{t('admin.enable')}</span>
                <input
                  type="checkbox"
                  className="admin-toggle"
                  checked={form.wechatEnabled}
                  onChange={(e) => update({ wechatEnabled: e.target.checked })}
                />
              </label>
            </div>
            <div className="field">
              <label className="field-label">{t('admin.wechatMchId')}</label>
              <input type="text" className="field-input" value={form.wechatMchId}
                onChange={(e) => update({ wechatMchId: e.target.value })} placeholder="1xxxxxxxxx" />
            </div>
            <div className="field">
              <label className="field-label">{t('admin.wechatApiKey')}</label>
              <div className="admin-secret-row">
                <input type={showWechatApi ? 'text' : 'password'} className="field-input" value={form.wechatApiKey}
                  onChange={(e) => update({ wechatApiKey: e.target.value })} placeholder={config?.hasWechatKeys ? '••••••••' : t('admin.wechatApiKeyPlaceholder')} />
                <button type="button" className="admin-secret-toggle"
                  onClick={() => setShowWechatApi((v) => !v)}>{showWechatApi ? '🙈' : '👁'}</button>
              </div>
            </div>
            <div className="field">
              <label className="field-label">{t('admin.wechatAppId')}</label>
              <input type="text" className="field-input" value={form.wechatAppId}
                onChange={(e) => update({ wechatAppId: e.target.value })} placeholder="wxaaaaaaaaaaaa" />
            </div>
          </div>
        </div>
        <button type="submit" className="primary" disabled={saving} style={{ marginTop: 16 }}>
          {saving ? t('common.loading') : t('common.save')}
        </button>
      </form>
    </div>
  );
}

// ---------- Card Keys ----------

function CardKeysSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [cardKeys, setCardKeys] = useState<AdminCardKey[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [filterUsed, setFilterUsed] = useState<'all' | 'unused' | 'used'>('all');
  const limit = 20;
  const [createPoints, setCreatePoints] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [createResult, setCreateResult] = useState<{ cardKey: string; points: number } | null>(null);
  const [createError, setCreateError] = useState('');

  const load = useCallback((s: string, o: number, u: typeof filterUsed) => {
    setLoading(true);
    const usedParam = u === 'unused' ? false : u === 'used' ? true : undefined;
    getAdminCardKeys({ search: s, used: usedParam, limit, offset: o }).then((res) => {
      setCardKeys(res.cardKeys);
      setTotal(res.total);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => { load(search, offset, filterUsed); }, [load, search, offset, filterUsed]);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setOffset(0);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const pts = parseInt(createPoints, 10);
    if (!pts || pts <= 0) { setCreateError('Invalid points'); return; }
    setCreateLoading(true);
    setCreateError('');
    try {
      const result = await createAdminCardKey(pts);
      setCreateResult(result);
      setCreatePoints('');
      load(search, 0, filterUsed);
    } catch {
      setCreateError(t('admin.saveFailed'));
    } finally {
      setCreateLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAdminCardKey(id);
      setCardKeys((prev) => prev.filter((k) => k.id !== id));
      setTotal((t) => t - 1);
    } catch { /* ignore */ }
  };

  const fmtDate = (ts: number) => new Date(ts).toLocaleDateString();

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h1 className="admin-page-title">{t('admin.navCardKeys')}</h1>
        <div className="admin-search-bar">
          <input type="search" className="admin-search-input"
            placeholder={t('common.search')} value={search} onChange={handleSearch} />
        </div>
      </div>

      <div className="admin-cardkey-create">
        <h3 className="admin-sub-title">{t('admin.createCardKey')}</h3>
        <form className="admin-cardkey-form" onSubmit={handleCreate}>
          <div className="field" style={{ flex: 1 }}>
            <label className="field-label">{t('admin.cardKeyPoints')}</label>
            <input type="number" className="field-input" value={createPoints}
              onChange={(e) => setCreatePoints(e.target.value)} placeholder="1000" min="1" />
          </div>
          <button type="submit" className="primary" disabled={createLoading || !createPoints}>
            {createLoading ? t('common.loading') : t('admin.createCardKey')}
          </button>
        </form>
        {createError && <div className="admin-action-error">{createError}</div>}
        {createResult && (
          <div className="admin-cardkey-result">
            <div className="admin-cardkey-result-label">{t('admin.newCardKey')}</div>
            <code className="admin-cardkey-code">{createResult.cardKey}</code>
            <span className="admin-cardkey-result-pts">+{createResult.points.toLocaleString()} {t('pc.pointsUnit')}</span>
          </div>
        )}
      </div>

      <div className="admin-filter-tabs" style={{ marginBottom: 12 }}>
        {(['all', 'unused', 'used'] as const).map((f) => (
          <button key={f} className={`admin-filter-tab${filterUsed === f ? ' active' : ''}`}
            onClick={() => { setFilterUsed(f); setOffset(0); }}>
            {f === 'all' ? t('common.all') : f === 'unused' ? t('admin.unused') : t('admin.used')}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="admin-loading"><div className="admin-spinner" /></div>
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t('admin.cardKey')}</th>
                  <th>{t('admin.cardKeyPoints')}</th>
                  <th>{t('admin.cardKeyStatus')}</th>
                  <th>{t('admin.cardKeyUsedBy')}</th>
                  <th>{t('admin.cardKeyCreatedAt')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {cardKeys.length === 0 ? (
                  <tr><td colSpan={6} className="admin-table-empty">{t('admin.noCardKeys')}</td></tr>
                ) : cardKeys.map((k) => (
                  <tr key={k.id}>
                    <td><code className="admin-cardkey-cell-code">{k.cardKey}</code></td>
                    <td className="admin-td-num">{k.points.toLocaleString()}</td>
                    <td>
                      <span className={`admin-badge ${k.usedBy ? 'admin-badge-green' : 'admin-badge-muted'}`}>
                        {k.usedBy ? t('admin.used') : t('admin.unused')}
                      </span>
                    </td>
                    <td>{k.userEmail ?? '—'}</td>
                    <td className="admin-td-date">{fmtDate(k.createdAt)}</td>
                    <td>
                      {!k.usedBy && (
                        <button className="admin-action-btn admin-action-btn-danger"
                          onClick={() => handleDelete(k.id)}>
                          {t('common.delete')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-pagination">
            <span className="admin-pagination-info">
              {offset + 1}–{Math.min(offset + limit, total)} / {total}
            </span>
            <button className="admin-pagination-btn" onClick={() => setOffset((o) => Math.max(0, o - limit))}
              disabled={offset === 0}>{t('admin.prev')}</button>
            <button className="admin-pagination-btn" onClick={() => setOffset((o) => o + limit < total ? o + limit : o)}
              disabled={offset + limit >= total}>{t('admin.next')}</button>
          </div>
        </>
      )}
    </div>
  );
}

function AdminLibrarySection() {
  const { t } = useI18n();
  const [cfg, setCfg] = useState<AppConfig>({
    mode: 'daemon',
    apiKey: '',
    baseUrl: '',
    model: '',
    agentId: null,
    skillId: null,
    designSystemId: null,
    disabledSkills: [],
    disabledDesignSystems: [],
  });
  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h1 className="admin-page-title">{t('settings.library')}</h1>
      </div>
      <p className="admin-section-desc">
        {t('settings.libraryHint')}
      </p>
      <LibrarySection cfg={cfg} setCfg={setCfg} />
    </div>
  );
}

function ShowcaseReviewSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [submissions, setSubmissions] = useState<ShowcaseSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    listPendingShowcaseSubmissions()
      .then((res) => {
        setSubmissions(res.submissions);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (id: string) => {
    setActionLoading(id);
    try {
      await approveShowcaseSubmission(id);
      load();
    } catch {
      // ignore
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (id: string) => {
    setActionLoading(id);
    try {
      await rejectShowcaseSubmission(id);
      load();
    } catch {
      // ignore
    } finally {
      setActionLoading(null);
    }
  };

  const fmtDate = (ts: number) => new Date(ts).toLocaleString();

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h1 className="admin-page-title">{t('admin.navShowcase') || 'Showcase 审核'}</h1>
      </div>

      {loading ? (
        <div className="admin-loading"><div className="admin-spinner" /></div>
      ) : submissions.length === 0 ? (
        <p className="admin-section-desc">{t('showcase.noPending') || '暂无待审核的投稿'}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('showcase.titleLabel')}</th>
                <th>{t('showcase.descriptionLabel')}</th>
                <th>{t('showcase.user')}</th>
                <th>{t('showcase.submittedAt')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="admin-showcase-title">{s.title}</div>
                    {s.imageUrl && (
                      <a href={s.imageUrl} target="_blank" rel="noopener noreferrer" className="admin-showcase-image-link">
                        {t('showcase.viewImage') || '查看图片'}
                      </a>
                    )}
                  </td>
                  <td>
                    <div className="admin-showcase-desc">{s.description}</div>
                  </td>
                  <td>{s.userName}</td>
                  <td className="admin-td-date">{fmtDate(s.submittedAt ?? 0)}</td>
                  <td>
                    <div className="admin-action-group">
                      <button
                        className="admin-action-btn admin-action-btn-success"
                        onClick={() => handleApprove(s.id)}
                        disabled={actionLoading === s.id}
                      >
                        {actionLoading === s.id ? t('common.loading') : (t('showcase.approve') || '通过')}
                      </button>
                      <button
                        className="admin-action-btn admin-action-btn-danger"
                        onClick={() => handleReject(s.id)}
                        disabled={actionLoading === s.id}
                      >
                        {actionLoading === s.id ? t('common.loading') : (t('showcase.reject') || '拒绝')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------- Audit Logs ----------

function AuditLogsSection({ t }: { t: (key: keyof Dict, vars?: Record<string, string | number>) => string }) {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [stats, setStats] = useState<AdminAuditLogStats | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [offset, setOffset] = useState(0);
  const [filterAction, setFilterAction] = useState('');
  const limit = 50;

  const load = useCallback(async (actionFilter?: string) => {
    setLoading(true);
    try {
      const [logsResult, statsResult] = await Promise.all([
        getAdminAuditLogs({ action: actionFilter || undefined, limit, offset }),
        getAdminAuditLogStats(),
      ]);
      setLogs(logsResult.logs);
      setTotal(logsResult.total);
      setStats(statsResult);
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, [offset]);

  useEffect(() => { load(filterAction); }, [load, filterAction]);

  const handleActionFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFilterAction(e.target.value);
    setOffset(0);
  };

  const fmtDate = (ts: number) => new Date(ts).toLocaleString();

  const actionLabels: Record<string, string> = {
    'admin.promote': 'admin.promote',
    'admin.demote': 'admin.demote',
    'user.delete': 'user.delete',
    'points.adjust': 'points.adjust',
    'payment.config.update': 'payment.config.update',
    'cardkey.create': 'cardkey.create',
    'cardkey.revoke': 'cardkey.revoke',
    'backup.create': 'backup.create',
    'backup.restore': 'backup.restore',
    'backup.delete': 'backup.delete',
    'auth.login.failed': 'auth.login.failed',
  };

  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h1 className="admin-page-title">{t('admin.auditLogs')}</h1>
      </div>

      {/* Stats */}
      {stats && (
        <div className="admin-stats-grid" style={{ marginBottom: 16 }}>
          <div className="admin-stat-card">
            <div className="admin-stat-label">{t('admin.auditLog.totalLogs')}</div>
            <div className="admin-stat-value">{stats.total.toLocaleString()}</div>
          </div>
          {Object.entries(stats.actionCounts).slice(0, 5).map(([action, count]) => (
            <div key={action} className="admin-stat-card">
              <div className="admin-stat-label">{action}</div>
              <div className="admin-stat-value">{count.toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div style={{ marginBottom: 16 }}>
        <select
          className="field-input"
          value={filterAction}
          onChange={handleActionFilterChange}
          style={{ maxWidth: 300 }}
        >
          <option value="">{t('common.all')}</option>
          {Object.keys(actionLabels).map((action) => (
            <option key={action} value={action}>{action}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="admin-loading"><div className="admin-spinner" /></div>
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t('admin.auditLog.time')}</th>
                  <th>{t('admin.auditLog.actor')}</th>
                  <th>{t('admin.auditLog.action')}</th>
                  <th>{t('admin.auditLog.target')}</th>
                  <th>{t('admin.auditLog.ip')}</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr><td colSpan={5} className="admin-table-empty">{t('admin.auditLog.noLogs')}</td></tr>
                ) : logs.map((log) => (
                  <tr key={log.id}>
                    <td className="admin-td-date">{fmtDate(log.createdAt)}</td>
                    <td className="admin-td-email">{log.actorEmail}</td>
                    <td>
                      <span className="admin-badge admin-badge-muted">{log.action}</span>
                    </td>
                    <td>
                      {log.metadata && (
                        <code style={{ fontSize: 11 }}>
                          {JSON.stringify(log.metadata).slice(0, 80)}
                          {JSON.stringify(log.metadata).length > 80 ? '...' : ''}
                        </code>
                      )}
                    </td>
                    <td className="admin-td-date">{log.ipAddress ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-pagination">
            <span className="admin-pagination-info">
              {offset + 1}–{Math.min(offset + limit, total)} / {total}
            </span>
            <button className="admin-pagination-btn" onClick={() => setOffset((o) => Math.max(0, o - limit))}
              disabled={offset === 0}>{t('admin.prev')}</button>
            <button className="admin-pagination-btn" onClick={() => setOffset((o) => o + limit < total ? o + limit : o)}
              disabled={offset + limit >= total}>{t('admin.next')}</button>
          </div>
        </>
      )}
    </div>
  );
}
