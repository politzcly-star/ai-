import { useCallback, useEffect, useState } from 'react';
import { useT, useI18n, LOCALE_LABEL, LOCALES, type Locale } from '../i18n';
import type { Dict } from '../i18n/types';
import { useAuth } from '../state/auth';
import { usePoints } from '../state/points';
import { useUsage } from '../state/usage';
import { updateProfile, exportUserData, deleteUserAccount, changePassword } from '../api/auth';
import { calculatePasswordStrength, type PasswordStrength } from '../utils/password';
import {
  getBackupSchedule,
  updateBackupSchedule,
  listBackups,
  createBackup,
  restoreBackup,
  deleteBackup,
  getBackupDownloadUrl,
  type BackupRecord,
  type BackupSchedule,
} from '../api/backups';
import { getPreferences, updatePreferences, type NotificationPreferences } from '../api/notifications';
import { Icon } from './Icon';

const NAV_ICONS = ['user', 'credit-card', 'folder', 'chart-bar', 'sun-moon', 'database', 'bell', 'sparkles'] as const;
type NavIcon = (typeof NAV_ICONS)[number];
import { LanguageMenu } from './LanguageMenu';
import { PetSettings } from './pet/PetSettings';
import { applyAppearanceToDocument, normalizeAccentColor } from '../state/appearance';
import { DEFAULT_NOTIFICATIONS } from '../state/config';
import type { AppConfig, AppTheme } from '../types';

export type CEndSettingsSection =
  | 'account'
  | 'points'
  | 'quota'
  | 'data'
  | 'appearance'
  | 'backup'
  | 'notifications'
  | 'pet';

interface Props {
  open: boolean;
  onClose: () => void;
  config: AppConfig;
  onConfigChange: (next: AppConfig) => void;
  onOpenRecharge: () => void;
  onOpenPersonalCenter?: () => void;
  initialSection?: CEndSettingsSection;
}

/**
 * C-end user settings dialog.
 *
 * Replaces the full SettingsDialog for non-admin end users. Exposes exactly
 * the four sections the operator-facing business model allows — everything
 * related to API keys, model selection, CLI choice, media provider keys,
 * and developer integrations is deliberately hidden.
 *
 * Admin users still get the full SettingsDialog from App.tsx — this component
 * is only mounted when the user is signed in and not an admin.
 *
 * Persistence model:
 *   - Account (display name) goes through PATCH /api/auth/profile.
 *   - Points section is read-only — recharge / card-key redeem open the
 *     RechargeDialog and PersonalCenter respectively.
 *   - Data section is read-only placeholders for now (see todo for the
 *     /api/me/export + /api/me/delete tickets).
 *   - Appearance (theme / accent / notifications) is wired directly to
 *     AppConfig so changes apply instantly — these are non-sensitive and
 *     the operator-facing model says C-end users may tweak them.
 */
export function CEndSettings({
  open,
  onClose,
  config,
  onConfigChange,
  onOpenRecharge,
  onOpenPersonalCenter,
  initialSection = 'account',
}: Props) {
  const t = useT();
  const { locale } = useI18n();
  const { user, logout, refreshUser } = useAuth();
  const { balance, refresh: refreshPoints, transactions, transactionsLoading, loadTransactions } =
    usePoints();

  const [section, setSection] = useState<CEndSettingsSection>(initialSection);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStrength, setPasswordStrength] = useState<PasswordStrength>('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  // Reset transient state when the dialog closes — keeps each section's
  // notice banners from leaking across opens.
  useEffect(() => {
    if (open) {
      setSection(initialSection);
    } else {
      setProfileMessage(null);
      setExportNotice(null);
      setDeleteMessage(null);
      setConfirmLogout(false);
      setConfirmDelete(false);
      setShowPasswordChange(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordStrength('');
      setPasswordError(null);
      setPasswordSuccess(false);
    }
  }, [open, initialSection]);

  useEffect(() => {
    setDisplayName(user?.displayName ?? '');
  }, [user?.displayName]);

  // Load transactions lazily the first time the user opens the points
  // section. We don't fire this on every open — the caller can re-pull
  // with the manual refresh button if they want fresher data.
  useEffect(() => {
    if (!open) return;
    if (section === 'points' && transactions.length === 0 && !transactionsLoading) {
      void loadTransactions();
    }
  }, [open, section, transactions.length, transactionsLoading, loadTransactions]);

  const handleSaveProfile = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSavingProfile(true);
      setProfileMessage(null);
      try {
        await updateProfile({ displayName: displayName.trim() || null });
        await refreshUser();
        setProfileMessage({ kind: 'success', text: t('settings.profile.saved') });
      } catch (err) {
        setProfileMessage({
          kind: 'error',
          text: err instanceof Error ? err.message : t('common.error'),
        });
      } finally {
        setSavingProfile(false);
      }
    },
    [displayName, refreshUser, t],
  );

  const handleChangePassword = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword !== confirmPassword) {
      setPasswordError(t('settings.cEnd.passwordMismatch'));
      return;
    }
    const strength = calculatePasswordStrength(newPassword);
    if (!strength || strength === 'weak') {
      setPasswordError(t('settings.cEnd.passwordTooWeak'));
      return;
    }
    setChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordStrength('');
      setTimeout(() => setShowPasswordChange(false), 2000);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setChangingPassword(false);
    }
  }, [currentPassword, newPassword, confirmPassword, t]);

  // Handle data export
  const handleExport = useCallback(async (scope: 'all' | 'projects' | 'points' = 'all') => {
    setExporting(true);
    setExportNotice(null);
    try {
      await exportUserData();
      setExportNotice({ kind: 'success', text: t('settings.cEnd.data.exportDone') });
    } catch (err) {
      setExportNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : t('settings.cEnd.data.exportFailed'),
      });
    } finally {
      setExporting(false);
    }
  }, [t]);

  if (!open || !user) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="settings-dialog c-end-settings">
        <header className="settings-dialog-header">
          <h2>{t('settings.cEnd.title')}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <Icon name="close" size={16} />
          </button>
        </header>
        <div className="modal-body">
          <aside className="settings-sidebar" aria-label={t('settings.sections')}>
            <NavButton active={section === 'account'} onClick={() => setSection('account')} icon="user">
              <strong>{t('settings.cEnd.account')}</strong>
              <small>{t('settings.cEnd.accountHint')}</small>
            </NavButton>
            <NavButton active={section === 'points'} onClick={() => setSection('points')} icon="credit-card">
              <strong>{t('settings.cEnd.points')}</strong>
              <small>{t('settings.cEnd.pointsHint')}</small>
            </NavButton>
            <NavButton active={section === 'quota'} onClick={() => setSection('quota')} icon="chart-bar">
              <strong>{t('settings.cEnd.quota')}</strong>
              <small>{t('settings.cEnd.quotaHint')}</small>
            </NavButton>
            <NavButton active={section === 'data'} onClick={() => setSection('data')} icon="folder">
              <strong>{t('settings.cEnd.data')}</strong>
              <small>{t('settings.cEnd.dataHint')}</small>
            </NavButton>
            <NavButton
              active={section === 'appearance'}
              onClick={() => setSection('appearance')}
              icon="sun-moon"
            >
              <strong>{t('settings.cEnd.appearance')}</strong>
              <small>{t('settings.cEnd.appearanceHint')}</small>
            </NavButton>
            <NavButton
              active={section === 'backup'}
              onClick={() => setSection('backup')}
              icon="database"
            >
              <strong>{t('settings.cEnd.backup')}</strong>
              <small>{t('settings.cEnd.backupHint')}</small>
            </NavButton>
            <NavButton
              active={section === 'notifications'}
              onClick={() => setSection('notifications')}
              icon="bell"
            >
              <strong>{t('settings.cEnd.notifications')}</strong>
              <small>{t('settings.cEnd.notificationsHint')}</small>
            </NavButton>
            <NavButton
              active={section === 'pet'}
              onClick={() => setSection('pet')}
              icon="sparkles"
            >
              <strong>{t('pet.navTitle')}</strong>
              <small>{t('pet.navHint')}</small>
            </NavButton>
          </aside>
          <div className="settings-content">
            {section === 'account' ? (
              <AccountSection
                displayName={displayName}
                setDisplayName={setDisplayName}
                savingProfile={savingProfile}
                profileMessage={profileMessage}
                confirmLogout={confirmLogout}
                setConfirmLogout={setConfirmLogout}
                handleSaveProfile={handleSaveProfile}
                handleLogout={async () => {
                  await logout();
                  onClose();
                  window.location.assign('/projects/');
                }}
                email={user.email}
                showPasswordChange={showPasswordChange}
                setShowPasswordChange={setShowPasswordChange}
                currentPassword={currentPassword}
                setCurrentPassword={setCurrentPassword}
                newPassword={newPassword}
                setNewPassword={setNewPassword}
                confirmPassword={confirmPassword}
                setConfirmPassword={setConfirmPassword}
                passwordStrength={passwordStrength}
                setPasswordStrength={setPasswordStrength}
                passwordError={passwordError}
                setPasswordError={setPasswordError}
                passwordSuccess={passwordSuccess}
                changingPassword={changingPassword}
                handleChangePassword={handleChangePassword}
              />
            ) : null}

            {section === 'points' ? (
              <PointsSection
                balance={balance}
                onRefresh={refreshPoints}
                onOpenRecharge={onOpenRecharge}
                onViewAll={onOpenPersonalCenter}
                transactions={transactions}
                transactionsLoading={transactionsLoading}
                onReloadTransactions={loadTransactions}
              />
            ) : null}

            {section === 'quota' ? (
              <QuotaSection onRefresh={refreshPoints} onOpenRecharge={onOpenRecharge} />
            ) : null}

            {section === 'data' ? (
              <DataSection
                exporting={exporting}
                exportNotice={exportNotice}
                onExport={handleExport}
                confirmDelete={confirmDelete}
                setConfirmDelete={setConfirmDelete}
                deleteMessage={deleteMessage}
                onConfirmDelete={async (password: string) => {
                  try {
                    await deleteUserAccount(password);
                    setDeleteMessage(t('settings.cEnd.data.deleteSuccess'));
                    setConfirmDelete(false);
                    // Logout after successful deletion
                    setTimeout(async () => {
                      await logout();
                      onClose();
                    }, 1500);
                  } catch (err) {
                    setDeleteMessage(
                      err instanceof Error ? err.message : t('settings.cEnd.data.deleteFailed'),
                    );
                    setConfirmDelete(false);
                  }
                }}
              />
            ) : null}

            {section === 'appearance' ? (
              <AppearanceSection
                config={config}
                onConfigChange={onConfigChange}
                locale={locale}
              />
            ) : null}

            {section === 'backup' ? (
              <BackupSection open={open} />
            ) : null}

            {section === 'notifications' ? (
              <NotificationsSection open={open} />
            ) : null}

            {section === 'pet' ? (
              <PetSettings
                cfg={config}
                setCfg={(next) => {
                  onConfigChange(typeof next === 'function' ? next(config) : next);
                }}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function NavButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: NavIcon;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={`settings-nav-item${active ? ' active' : ''}`}
      onClick={onClick}
    >
      <Icon name={icon} size={18} />
      <span>{children}</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Section: account
// ---------------------------------------------------------------------------

function AccountSection({
  displayName,
  setDisplayName,
  savingProfile,
  profileMessage,
  confirmLogout,
  setConfirmLogout,
  handleSaveProfile,
  handleLogout,
  email,
  showPasswordChange,
  setShowPasswordChange,
  currentPassword,
  setCurrentPassword,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  passwordStrength,
  setPasswordStrength,
  passwordError,
  setPasswordError,
  passwordSuccess,
  changingPassword,
  handleChangePassword,
}: {
  displayName: string;
  setDisplayName: (v: string) => void;
  savingProfile: boolean;
  profileMessage: { kind: 'success' | 'error'; text: string } | null;
  confirmLogout: boolean;
  setConfirmLogout: (v: boolean) => void;
  handleSaveProfile: (e: React.FormEvent) => Promise<void>;
  handleLogout: () => Promise<void>;
  email: string;
  showPasswordChange: boolean;
  setShowPasswordChange: (v: boolean) => void;
  currentPassword: string;
  setCurrentPassword: (v: string) => void;
  newPassword: string;
  setNewPassword: (v: string) => void;
  confirmPassword: string;
  setConfirmPassword: (v: string) => void;
  passwordStrength: PasswordStrength;
  setPasswordStrength: (v: PasswordStrength) => void;
  passwordError: string | null;
  setPasswordError: (v: string | null) => void;
  passwordSuccess: boolean;
  changingPassword: boolean;
  handleChangePassword: (e: React.FormEvent) => Promise<void>;
}) {
  const t = useT();
  return (
    <section className="settings-section">
      <h3>{t('settings.cEnd.account')}</h3>
      <form onSubmit={handleSaveProfile}>
        <label className="field">
          <span>{t('auth.email')}</span>
          <input type="email" value={email} disabled />
        </label>
        <label className="field">
          <span>昵称</span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="请输入昵称"
          />
        </label>
        {profileMessage ? (
          <div className={`notice notice-${profileMessage.kind}`}>{profileMessage.text}</div>
        ) : null}
        <button type="submit" className="primary" disabled={savingProfile}>
          {savingProfile ? t('settings.profile.saving') : t('common.save')}
        </button>
      </form>
      <hr className="divider" />
      <div className="account-actions">
        {!showPasswordChange ? (
          <button type="button" className="ghost" onClick={() => setShowPasswordChange(true)}>
            {t('settings.cEnd.changePassword')}
          </button>
        ) : (
          <form className="settings-password-form" onSubmit={handleChangePassword}>
            <label className="field">
              <span>{t('settings.cEnd.currentPassword')}</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t('settings.cEnd.currentPasswordPlaceholder')}
                autoComplete="current-password"
                required
              />
            </label>
            <label className="field">
              <span>{t('settings.cEnd.newPassword')}</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPasswordStrength(calculatePasswordStrength(e.target.value));
                }}
                placeholder={t('settings.cEnd.newPasswordPlaceholder')}
                autoComplete="new-password"
                required
              />
              {newPassword ? (
                <div className={`password-strength strength-${passwordStrength}`}>
                  <div className="password-strength-bar">
                    <div className="password-strength-fill" />
                  </div>
                  <span className="password-strength-label">
                    {passwordStrength === 'weak' && t('settings.cEnd.passwordWeak')}
                    {passwordStrength === 'medium' && t('settings.cEnd.passwordMedium')}
                    {passwordStrength === 'strong' && t('settings.cEnd.passwordStrong')}
                  </span>
                </div>
              ) : null}
            </label>
            <label className="field">
              <span>{t('settings.cEnd.confirmNewPassword')}</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('settings.cEnd.confirmNewPasswordPlaceholder')}
                autoComplete="new-password"
                required
              />
            </label>
            {passwordError ? (
              <div className="settings-password-error notice notice-error">{passwordError}</div>
            ) : null}
            {passwordSuccess ? (
              <div className="settings-password-success notice notice-success">
                {t('settings.cEnd.passwordChangedSuccess')}
              </div>
            ) : null}
            <div className="confirm-row">
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setShowPasswordChange(false);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setPasswordStrength('');
                  setPasswordError(null);
                }}
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                className="primary"
                disabled={changingPassword || !currentPassword || !newPassword || !confirmPassword}
              >
                {changingPassword ? t('common.loading') : t('common.save')}
              </button>
            </div>
          </form>
        )}
      </div>
      <hr className="divider" />
      <div className="account-logout">
        {!confirmLogout ? (
          <button type="button" className="ghost danger" onClick={() => setConfirmLogout(true)}>
            {t('auth.logout')}
          </button>
        ) : (
          <div className="confirm-row">
            <span className="muted">{t('settings.cEnd.confirmLogout')}</span>
            <button type="button" className="ghost" onClick={() => setConfirmLogout(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="primary danger" onClick={handleLogout}>
              {t('common.confirm')}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section: points
// ---------------------------------------------------------------------------

interface TransactionRow {
  id: string;
  kind: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  createdAt: number;
}

function PointsSection({
  balance,
  onRefresh,
  onOpenRecharge,
  onViewAll,
  transactions,
  transactionsLoading,
  onReloadTransactions,
}: {
  balance: number;
  onRefresh: () => Promise<void>;
  onOpenRecharge: () => void;
  onViewAll?: () => void;
  transactions: TransactionRow[];
  transactionsLoading: boolean;
  onReloadTransactions: () => Promise<void>;
}) {
  const t = useT();
  return (
    <section className="settings-section">
      <h3>{t('settings.cEnd.points')}</h3>
      <div className="points-balance-card">
        <div className="points-balance-label">{t('points.currentBalance')}</div>
        <div className="points-balance-value">{balance.toLocaleString()}</div>
        <div className="points-balance-unit">{t('points.unit')}</div>
      </div>
      <div className="points-actions-row">
        <button type="button" className="primary" onClick={onOpenRecharge}>
          {t('settings.cEnd.points.recharge')}
        </button>
        <button
          type="button"
          className="ghost"
          onClick={onViewAll ?? (() => undefined)}
          disabled={!onViewAll}
        >
          {t('settings.cEnd.points.redeem')}
        </button>
      </div>
      <p className="muted">{t('points.billingHint')}</p>
      <hr className="divider" />
      <div className="points-tx-header">
        <h4>{t('settings.cEnd.points.recentTx')}</h4>
        <button
          type="button"
          className="ghost small"
          onClick={onReloadTransactions}
          disabled={transactionsLoading}
        >
          {t('common.refresh')}
        </button>
      </div>
      {transactionsLoading && transactions.length === 0 ? (
        <p className="muted">{t('common.loading')}</p>
      ) : transactions.length === 0 ? (
        <p className="muted">{t('settings.cEnd.points.transactionsEmpty')}</p>
      ) : (
        <ul className="points-tx-list">
          {transactions.map((tx) => (
            <li key={tx.id} className={`points-tx-row${tx.amount >= 0 ? ' is-credit' : ' is-debit'}`}>
              <span className="points-tx-amount">
                {tx.amount >= 0 ? '+' : ''}
                {tx.amount.toLocaleString()}
              </span>
              <span className="points-tx-desc">{formatTransactionDescription(tx.description ?? tx.kind)}</span>
              <span className="points-tx-time">{formatRelative(tx.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
      {onViewAll ? (
        <button type="button" className="ghost small" onClick={onViewAll}>
          {t('settings.cEnd.points.viewAll')}
        </button>
      ) : null}
      <hr className="divider" />
      <button type="button" className="ghost" onClick={onRefresh}>
        {t('common.refresh')}
      </button>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section: quota
// ---------------------------------------------------------------------------

interface QuotaSectionProps {
  onRefresh?: () => void | Promise<void>;
  onOpenRecharge: () => void;
}

function QuotaSection({ onRefresh, onOpenRecharge }: QuotaSectionProps) {
  const t = useT();
  const { quotas, summary, loading, error, refresh } = useUsage();

  const handleRefresh = async () => {
    await refresh();
    await onRefresh?.();
  };

  if (loading && !summary) {
    return (
      <section className="settings-section quota-section">
        <div className="quota-section-head">
          <div>
            <h3>{t('settings.cEnd.quota')}</h3>
            <p className="muted small">{t('quota.thisMonth')}</p>
          </div>
        </div>
        <div className="loading-state">{t('common.loading')}</div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="settings-section quota-section">
        <div className="quota-section-head">
          <div>
            <h3>{t('settings.cEnd.quota')}</h3>
            <p className="muted small">{t('quota.thisMonth')}</p>
          </div>
          <button type="button" className="ghost" onClick={handleRefresh}>
            <Icon name="refresh" size={14} />
            {t('common.retry')}
          </button>
        </div>
        <div className="notice notice-error">{error}</div>
      </section>
    );
  }

  const entries = quotas.length > 0 ? quotas : [
    { type: 'images', used: 0, total: 50, remaining: 50, resetAt: null },
    { type: 'videos', used: 0, total: 10, remaining: 10, resetAt: null },
    { type: 'exports', used: 0, total: 100, remaining: 100, resetAt: null },
    { type: 'projects', used: 0, total: 20, remaining: 20, resetAt: null },
  ];
  const totalUsed = entries.reduce((sum, item) => sum + item.used, 0);
  const totalQuota = entries.reduce((sum, item) => sum + item.total, 0);
  const totalRemaining = Math.max(totalQuota - totalUsed, 0);
  const totalPercent = totalQuota > 0 ? Math.min(100, Math.round((totalUsed / totalQuota) * 100)) : 0;
  const monthPoints = toDisplayNumber(summary?.thisMonth?.pointsConsumed);
  const allTimePoints = toDisplayNumber(summary?.allTime?.totalPoints);

  return (
    <section className="settings-section quota-section">
      <div className="quota-section-head">
        <div>
          <h3>{t('settings.cEnd.quota')}</h3>
          <p className="muted small">{t('quota.thisMonth')}</p>
        </div>
        <div className="quota-head-actions">
          <button type="button" className="ghost" onClick={handleRefresh} disabled={loading}>
            <Icon name={loading ? 'spinner' : 'refresh'} size={14} />
            {t('common.refresh')}
          </button>
          <button type="button" className="primary" onClick={onOpenRecharge}>
            {t('quota.upgrade')}
          </button>
        </div>
      </div>

      <div className="quota-overview">
        <div className="quota-overview-main">
          <span className="quota-overview-label">{t('quota.remaining')}</span>
          <strong>{totalRemaining.toLocaleString()}</strong>
          <span className="muted small">
            {totalUsed.toLocaleString()} / {totalQuota.toLocaleString()}
          </span>
        </div>
        <div className="quota-overview-meter" aria-hidden>
          <span style={{ width: `${totalPercent}%` }} />
        </div>
        <span className="quota-overview-percent">{totalPercent}%</span>
      </div>

      <div className="quota-card-grid">
        {entries.map((data) => {
          const percent =
            data.total > 0 ? Math.min(100, Math.round((data.used / data.total) * 100)) : 0;
          const remaining = Math.max(data.remaining, 0);
          const state = percent >= 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'normal';
          return (
            <div key={data.type} className={`quota-usage-card is-${state}`}>
              <div className="quota-usage-card-head">
                <strong>{quotaLabel(data.type, t)}</strong>
                <span>{percent}%</span>
              </div>
              <div className="quota-usage-progress" aria-hidden>
                <span style={{ width: `${percent}%` }} />
              </div>
              <div className="quota-usage-meta">
                <span>
                  {data.used.toLocaleString()} / {data.total.toLocaleString()}
                </span>
                <span>
                  {remaining.toLocaleString()} {t('quota.remaining')}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {summary ? (
        <div className="quota-alltime-row">
          <span>{t('quota.totalPoints')}</span>
          <strong>{monthPoints.toLocaleString()} / {allTimePoints.toLocaleString()}</strong>
        </div>
      ) : null}
    </section>
  );
}

function toDisplayNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function quotaLabel(type: string, t: ReturnType<typeof useT>): string {
  switch (type) {
    case 'projects':
      return t('usage.projects');
    case 'images':
      return t('usage.images');
    case 'videos':
      return t('usage.videos');
    case 'exports':
      return t('usage.exports');
    default:
      return type;
  }
}

// ---------------------------------------------------------------------------
// Section: data
// ---------------------------------------------------------------------------

function DataSection({
  exporting,
  exportNotice,
  onExport,
  confirmDelete,
  setConfirmDelete,
  deleteMessage,
  onConfirmDelete,
}: {
  exporting: boolean;
  exportNotice: { kind: 'success' | 'error'; text: string } | null;
  onExport: (scope?: 'all' | 'projects' | 'points') => void;
  confirmDelete: boolean;
  setConfirmDelete: (v: boolean) => void;
  deleteMessage: string | null;
  onConfirmDelete: (password: string) => void;
}) {
  const t = useT();
  const [exportScope, setExportScope] = useState<'all' | 'projects' | 'points'>('all');
  const [deletePassword, setDeletePassword] = useState('');

  return (
    <section className="settings-section">
      <h3>{t('settings.cEnd.data')}</h3>
      <p className="muted">{t('settings.cEnd.data.dataLocation')}</p>
      <p className="muted small">{t('settings.cEnd.data.privacyNote')}</p>
      <hr className="divider" />
      <div className="data-export-section">
        <h4>{t('settings.cEnd.data.exportData')}</h4>
        <div className="export-options">
          <label className="radio-row">
            <input
              type="radio"
              name="export-scope"
              checked={exportScope === 'all'}
              onChange={() => setExportScope('all')}
            />
            <span>{t('settings.cEnd.data.exportAllOption')}</span>
          </label>
          <label className="radio-row">
            <input
              type="radio"
              name="export-scope"
              checked={exportScope === 'projects'}
              onChange={() => setExportScope('projects')}
            />
            <span>{t('settings.cEnd.data.exportProjects')}</span>
          </label>
          <label className="radio-row">
            <input
              type="radio"
              name="export-scope"
              checked={exportScope === 'points'}
              onChange={() => setExportScope('points')}
            />
            <span>{t('settings.cEnd.data.exportPoints')}</span>
          </label>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => onExport(exportScope)}
          disabled={exporting}
        >
          {exporting ? t('common.loading') : t('settings.cEnd.data.downloadData')}
        </button>
        {exportNotice ? (
          <div className={`notice notice-${exportNotice.kind}`}>{exportNotice.text}</div>
        ) : null}
      </div>
      <hr className="divider" />
      <div className="data-delete-row danger-zone">
        <h4>{t('settings.cEnd.data.dangerZone')}</h4>
        <p className="muted small">{t('settings.cEnd.data.deleteAccountHint')}</p>
        {!confirmDelete ? (
          <button type="button" className="ghost danger" onClick={() => setConfirmDelete(true)}>
            {t('settings.cEnd.data.deleteAccount')}
          </button>
        ) : (
          <div className="confirm-block">
            <p className="warning-text">{t('settings.cEnd.data.deleteWarning')}</p>
            <p className="muted small">{t('settings.cEnd.data.deleteConfirmPassword')}</p>
            <input
              type="password"
              className="field"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder={t('settings.cEnd.data.passwordPlaceholder')}
            />
            <div className="confirm-row">
              <button type="button" className="ghost" onClick={() => { setConfirmDelete(false); setDeletePassword(''); }}>
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="primary danger"
                onClick={() => onConfirmDelete(deletePassword)}
                disabled={!deletePassword}
              >
                {t('settings.cEnd.data.deleteConfirmCta')}
              </button>
            </div>
          </div>
        )}
        {deleteMessage ? <p className="muted small">{deleteMessage}</p> : null}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section: appearance
// ---------------------------------------------------------------------------

const THEMES: Array<{ value: AppTheme; labelKey: 'settings.cEnd.appearance.themeLight' | 'settings.cEnd.appearance.themeSystem' }> = [
  { value: 'light', labelKey: 'settings.cEnd.appearance.themeLight' },
  { value: 'system', labelKey: 'settings.cEnd.appearance.themeSystem' },
];

const ACCENT_SWATCHES = [
  '#ff6107',
  '#2563eb',
  '#7c3aed',
  '#059669',
  '#dc2626',
  '#d97706',
  '#0891b2',
  '#db2777',
] as const;

const DEFAULT_ACCENT_COLOR = ACCENT_SWATCHES[0];

function AppearanceSection({
  config,
  onConfigChange,
  locale,
}: {
  config: AppConfig;
  onConfigChange: (next: AppConfig) => void;
  locale: Locale;
}) {
  const t = useT();
  const theme = config.theme ?? 'system';
  const accentColor = normalizeAccentColor(config.accentColor) ?? DEFAULT_ACCENT_COLOR;
  const notifications = config.notifications ?? DEFAULT_NOTIFICATIONS;

  // Live preview — apply the current draft to <html> so the user sees the
  // change immediately. The C-end surface has no draft/confirm barrier so
  // there's nothing to revert on close; writes go through onConfigChange
  // and the parent's saveConfig path persists them.
  useEffect(() => {
    applyAppearanceToDocument({ theme, accentColor });
  }, [theme, accentColor]);

  const setTheme = (next: AppTheme) => onConfigChange({ ...config, theme: next });
  const setAccent = (color: string | undefined) =>
    onConfigChange({
      ...config,
      accentColor: color ? normalizeAccentColor(color) ?? config.accentColor : undefined,
    });
  const toggleNotifSound = () =>
    onConfigChange({
      ...config,
      notifications: {
        ...DEFAULT_NOTIFICATIONS,
        ...(config.notifications ?? {}),
        soundEnabled: !notifications.soundEnabled,
      },
    });
  const toggleNotifDesktop = () =>
    onConfigChange({
      ...config,
      notifications: {
        ...DEFAULT_NOTIFICATIONS,
        ...(config.notifications ?? {}),
        desktopEnabled: !notifications.desktopEnabled,
      },
    });

  return (
    <section className="settings-section">
      <h3>{t('settings.cEnd.appearance')}</h3>
      <p className="muted">{t('settings.cEnd.appearance.dataLocation')}</p>
      <p className="muted small">{t('settings.cEnd.appearance.privacyNote')}</p>

      <hr className="divider" />
      <div className="field">
        <span className="field-label">{t('settings.cEnd.appearance.theme')}</span>
        <div
          className="seg-control"
          role="group"
          aria-label={t('settings.cEnd.appearance.theme')}
          style={{ '--seg-cols': THEMES.length } as React.CSSProperties}
        >
          {THEMES.map(({ value, labelKey }) => (
            <button
              key={value}
              type="button"
              className={'seg-btn' + (theme === value ? ' active' : '')}
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
            >
              <span className="seg-title">{t(labelKey)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">{t('settings.cEnd.appearance.accent')}</span>
        <div className="pet-swatches" role="radiogroup" aria-label={t('settings.cEnd.appearance.accent')}>
          {ACCENT_SWATCHES.map((color) => {
            const active = accentColor === color;
            return (
              <button
                key={color}
                type="button"
                className={`pet-swatch${active ? ' active' : ''}`}
                style={{ background: color }}
                aria-label={
                  color === DEFAULT_ACCENT_COLOR
                    ? t('settings.cEnd.appearance.accentDefault')
                    : color
                }
                aria-checked={active}
                role="radio"
                onClick={() => setAccent(color === DEFAULT_ACCENT_COLOR ? undefined : color)}
              />
            );
          })}
          <input
            type="color"
            aria-label={t('settings.cEnd.appearance.accentCustom')}
            className="pet-swatch-picker"
            value={accentColor}
            onChange={(e) => setAccent(e.target.value)}
          />
        </div>
      </div>

      <hr className="divider" />
      <div className="field">
        <span className="field-label">{t('settings.cEnd.appearance.language')}</span>
        <div className="lang-menu-wrap inline">
          <LanguageMenu />
          <span className="muted small">{LOCALE_LABEL[locale]}</span>
        </div>
      </div>

      <hr className="divider" />
      <div className="field">
        <span className="field-label">{t('settings.cEnd.appearance.notifications')}</span>
        <label className="check-row">
          <input type="checkbox" checked={notifications.soundEnabled} onChange={toggleNotifSound} />
          <span>{t('settings.cEnd.appearance.notifSound')}</span>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={notifications.desktopEnabled}
            onChange={toggleNotifDesktop}
          />
          <span>{t('settings.cEnd.appearance.notifDesktop')}</span>
        </label>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Section: backup
// ---------------------------------------------------------------------------

interface BackupSectionProps {
  open: boolean;
}

function BackupSection({ open }: BackupSectionProps) {
  const t = useT();
  const { user } = useAuth();
  const [schedule, setSchedule] = useState<BackupSchedule | null>(null);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [storageUsed, setStorageUsed] = useState(0);
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    void loadData();
  }, [open]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [scheduleData, backupsData, projectsData] = await Promise.all([
        getBackupSchedule(),
        listBackups(50, 0),
        listUserProjects(),
      ]);
      setSchedule(scheduleData);
      setBackups(backupsData.backups);
      setStorageUsed(backupsData.storageUsed);
      setProjects(projectsData);
      const firstProject = projectsData[0];
      if (firstProject && !selectedProjectId) {
        setSelectedProjectId(firstProject.id);
      }
    } catch (err) {
      console.error('[BackupSection] Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  };

  const listUserProjects = async (): Promise<Array<{ id: string; name: string }>> => {
    const stored = localStorage.getItem('od:projects');
    if (!stored) return [];
    try {
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed.map((p: { id: string; name?: string }) => ({ id: p.id, name: p.name || 'Untitled' })) : [];
    } catch {
      return [];
    }
  };

  const handleScheduleChange = async (newScheduleType: 'daily' | 'weekly' | 'monthly' | 'off') => {
    try {
      const updated = await updateBackupSchedule(newScheduleType);
      setSchedule(updated);
      setNotice({ kind: 'success', text: t('backup.scheduleSaved') });
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : t('common.error') });
    }
  };

  const handleCreateBackup = async () => {
    if (!selectedProjectId) return;
    setCreatingBackup(true);
    setNotice(null);
    try {
      await createBackup(selectedProjectId);
      setNotice({ kind: 'success', text: t('backup.backupComplete') });
      await loadData();
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : t('backup.backupFailed') });
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleRestore = async (backupId: string) => {
    setRestoringId(backupId);
    setNotice(null);
    try {
      await restoreBackup(backupId);
      setNotice({ kind: 'success', text: t('backup.restoreComplete') });
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : t('backup.restoreFailed') });
    } finally {
      setRestoringId(null);
    }
  };

  const handleDelete = async (backupId: string) => {
    setDeletingId(backupId);
    setNotice(null);
    try {
      await deleteBackup(backupId);
      setNotice({ kind: 'success', text: t('backup.deleted') });
      await loadData();
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : t('common.error') });
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = (backupId: string) => {
    const url = getBackupDownloadUrl(backupId);
    window.open(url, '_blank');
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const formatDate = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString();
  };

  const scheduleOptions: Array<{ value: 'daily' | 'weekly' | 'monthly' | 'off'; labelKey: string }> = [
    { value: 'off', labelKey: 'backup.scheduleOff' },
    { value: 'daily', labelKey: 'backup.scheduleDaily' },
    { value: 'weekly', labelKey: 'backup.scheduleWeekly' },
    { value: 'monthly', labelKey: 'backup.scheduleMonthly' },
  ];

  if (loading) {
    return (
      <section className="settings-section">
        <h3>{t('backup.title')}</h3>
        <p className="muted">{t('common.loading')}</p>
      </section>
    );
  }

  return (
    <section className="settings-section">
      <h3>{t('backup.title')}</h3>

      {/* Storage usage */}
      <div className="field">
        <span className="field-label">{t('backup.storageUsed')}</span>
        <div className="storage-bar">
          <div className="storage-bar-fill" style={{ width: `${Math.min(storageUsed / (100 * 1024 * 1024), 100)}%` }} />
        </div>
        <span className="muted small">{formatBytes(storageUsed)}</span>
      </div>

      <hr className="divider" />

      {/* Schedule selector */}
      <div className="field">
        <span className="field-label">{t('backup.schedule')}</span>
        <div className="seg-control" role="group" aria-label={t('backup.schedule')} style={{ '--seg-cols': scheduleOptions.length } as React.CSSProperties}>
          {scheduleOptions.map(({ value, labelKey }) => (
            <button
              key={value}
              type="button"
              className={`seg-btn${schedule?.scheduleType === value ? ' active' : ''}`}
              aria-pressed={schedule?.scheduleType === value}
              onClick={() => handleScheduleChange(value)}
            >
              <span>{t(labelKey as keyof Dict)}</span>
            </button>
          ))}
        </div>
      </div>

      {schedule?.nextRunAt && schedule.scheduleType !== 'off' && (
        <p className="muted small">
          {t('backup.nextBackup')}: {formatDate(schedule.nextRunAt)}
        </p>
      )}

      {schedule?.lastRunAt && (
        <p className="muted small">
          {t('backup.lastBackup')}: {formatDate(schedule.lastRunAt)}
        </p>
      )}

      <hr className="divider" />

      {/* Create manual backup */}
      <div className="field">
        <span className="field-label">{t('backup.createNow')}</span>
        <div className="backup-create-row">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="field"
          >
            <option value="">{t('backup.selectProject')}</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button
            type="button"
            className="primary"
            onClick={handleCreateBackup}
            disabled={!selectedProjectId || creatingBackup}
          >
            {creatingBackup ? t('common.loading') : t('backup.createNow')}
          </button>
        </div>
      </div>

      {notice && (
        <div className={`notice notice-${notice.kind}`}>{notice.text}</div>
      )}

      <hr className="divider" />

      {/* Backup list */}
      <div className="field">
        <span className="field-label">{t('backup.backups')}</span>
        {backups.length === 0 ? (
          <p className="muted">{t('backup.noBackups')}</p>
        ) : (
          <div className="backup-list">
            {backups.map(backup => (
              <div key={backup.id} className="backup-item">
                <div className="backup-info">
                  <span className="backup-date">{formatDate(backup.createdAt)}</span>
                  <span className="backup-size muted small">{formatBytes(backup.fileSizeBytes)}</span>
                  <span className={`backup-type badge badge-${backup.backupType}`}>
                    {backup.backupType === 'auto' ? t('backup.auto') : t('backup.manual')}
                  </span>
                  <span className={`backup-status badge badge-${backup.status}`}>
                    {backup.status}
                  </span>
                </div>
                <div className="backup-actions">
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => handleDownload(backup.id)}
                    disabled={backup.status !== 'completed'}
                    title={t('backup.download')}
                  >
                    <Icon name="download" size={14} />
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => handleRestore(backup.id)}
                    disabled={backup.status !== 'completed' || restoringId === backup.id}
                    title={t('backup.restore')}
                  >
                    <Icon name="refresh" size={14} />
                  </button>
                  <button
                    type="button"
                    className="ghost danger"
                    onClick={() => handleDelete(backup.id)}
                    disabled={deletingId === backup.id}
                    title={t('common.delete')}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Notifications Section
// ---------------------------------------------------------------------------

interface NotificationsSectionProps {
  open: boolean;
}

function NotificationsSection({ open }: NotificationsSectionProps) {
  const t = useT();
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Local state for form
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [quietHoursStart, setQuietHoursStart] = useState('');
  const [quietHoursEnd, setQuietHoursEnd] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setNotice(null);
    void (async () => {
      try {
        const p = await getPreferences();
        setPrefs(p);
        setPushEnabled(p.pushEnabled);
        setEmailEnabled(p.emailEnabled);
        setInAppEnabled(p.inAppEnabled);
        setQuietHoursStart(p.quietHoursStart ?? '');
        setQuietHoursEnd(p.quietHoursEnd ?? '');
      } catch {
        // Silently fail - use defaults
      } finally {
        setLoading(false);
      }
    })();
  }, [open]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setNotice(null);
    try {
      const updated = await updatePreferences({
        pushEnabled,
        emailEnabled,
        inAppEnabled,
        quietHoursStart: quietHoursStart || null,
        quietHoursEnd: quietHoursEnd || null,
      });
      setPrefs(updated);
      setNotice({ kind: 'success', text: t('notifications.saveSuccess') });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : t('notifications.saveFailed'),
      });
    } finally {
      setSaving(false);
    }
  }, [pushEnabled, emailEnabled, inAppEnabled, quietHoursStart, quietHoursEnd, t]);

  if (loading) {
    return (
      <section className="settings-section">
        <div className="loading-state">
          <Icon name="spinner" size={20} />
        </div>
      </section>
    );
  }

  return (
    <section className="settings-section">
      <h3 className="settings-section-title">{t('notifications.preferences')}</h3>

      <div className="notification-prefs-form">
        <div className="field">
          <label className="toggle-field">
            <input
              type="checkbox"
              checked={inAppEnabled}
              onChange={(e) => setInAppEnabled(e.target.checked)}
            />
            <span>{t('notifications.inAppNotifications')}</span>
          </label>
          <p className="muted small">{t('notifications.inAppNotificationsHint')}</p>
        </div>

        <div className="field">
          <label className="toggle-field">
            <input
              type="checkbox"
              checked={pushEnabled}
              onChange={(e) => setPushEnabled(e.target.checked)}
            />
            <span>{t('notifications.pushNotifications')}</span>
          </label>
          <p className="muted small">{t('notifications.pushNotificationsHint')}</p>
        </div>

        <div className="field">
          <label className="toggle-field">
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
            />
            <span>{t('notifications.emailNotifications')}</span>
          </label>
          <p className="muted small">{t('notifications.emailNotificationsHint')}</p>
        </div>

        <hr className="divider" />

        <div className="field">
          <h4 className="field-label">{t('notifications.quietHours')}</h4>
          <p className="muted small">{t('notifications.quietHoursHint')}</p>
          <div className="quiet-hours-row">
            <div className="field">
              <label className="field-label small">{t('notifications.quietHoursFrom')}</label>
              <input
                type="time"
                className="field"
                value={quietHoursStart}
                onChange={(e) => setQuietHoursStart(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label small">{t('notifications.quietHoursTo')}</label>
              <input
                type="time"
                className="field"
                value={quietHoursEnd}
                onChange={(e) => setQuietHoursEnd(e.target.value)}
              />
            </div>
          </div>
        </div>

        {notice && (
          <div className={`notice notice-${notice.kind}`}>{notice.text}</div>
        )}

        <div className="field">
          <button
            type="button"
            className="primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? t('common.loading') : t('notifications.savePreferences')}
          </button>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatRelative(epochMs: number): string {
  const delta = Date.now() - epochMs;
  if (delta < 10_000) return '刚刚';
  if (delta < 60_000) return `${Math.max(1, Math.round(delta / 1000))}秒以前`;
  if (delta < 60 * 60_000) return `${Math.round(delta / 60_000)}分钟以前`;
  if (delta < 24 * 60 * 60_000) return `${Math.round(delta / (60 * 60_000))}小时以前`;
  const days = Math.round(delta / (24 * 60 * 60_000));
  return `${days}天以前`;
}

function formatTransactionDescription(description: string): string {
  if (/ppt agent deck/i.test(description)) return '生成ppt';
  return description;
}
