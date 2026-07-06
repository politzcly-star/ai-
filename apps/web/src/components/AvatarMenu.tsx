import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import type { AgentInfo, AppConfig, ExecMode } from '../types';
import { useAuth } from '../state/auth';

interface Props {
  config: AppConfig;
  agents: AgentInfo[];
  daemonLive: boolean;
  onModeChange: (mode: ExecMode) => void;
  onAgentChange: (id: string) => void;
  onAgentModelChange: (
    id: string,
    choice: { model?: string; reasoning?: string },
  ) => void;
  onOpenSettings: () => void;
  onRefreshAgents: () => void;
  onBack?: () => void;
}

/**
 * Compact account control at the right of the project header.
 *
 * C-end project pages should not expose local CLI, daemon, agent, model, or
 * rescan controls. Those remain owned by the full settings surface, while
 * this menu keeps the account/logout actions expected by signed-in users.
 */
export function AvatarMenu({ onOpenSettings, onBack }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { user, logout } = useAuth();

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current) return;
      if (!wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="avatar-menu" ref={wrapRef}>
      <button
        type="button"
        className="settings-icon-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('avatar.title')}
        aria-label={t('avatar.title')}
      >
        <Icon name="settings" size={17} />
      </button>
      {open ? (
        <div className="avatar-popover" role="menu">
          <div className="avatar-popover-head">
            <span className="who">
              {user ? user.displayName || user.email : t('avatar.settings')}
            </span>
            <span className="where">
              {user ? `${user.pointsBalance.toLocaleString()} ${t('auth.points')}` : ''}
            </span>
          </div>

          <div style={{ height: 1, background: 'var(--border-soft)', margin: '4px 6px' }} />

          {user ? (
            <>
              <button
                type="button"
                className="avatar-item"
                onClick={() => {
                  setOpen(false);
                  onOpenSettings();
                }}
              >
                <span className="avatar-item-icon" aria-hidden>
                  <Icon name="user" size={14} />
                </span>
                <span>{t('auth.account')}</span>
                <span className="avatar-item-meta">{user.pointsBalance.toLocaleString()}</span>
              </button>
              {!confirmLogout ? (
                <button
                  type="button"
                  className="avatar-item"
                  onClick={() => setConfirmLogout(true)}
                >
                  <span className="avatar-item-icon" aria-hidden>
                    <Icon name="logout" size={14} />
                  </span>
                  <span>{t('auth.logout')}</span>
                </button>
              ) : (
                <div className="avatar-logout-confirm">
                  <span className="avatar-item-meta">{t('settings.cEnd.confirmLogout')}</span>
                  <div className="avatar-logout-confirm-btns">
                    <button
                      type="button"
                      className="avatar-item"
                      onClick={() => setConfirmLogout(false)}
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      className="avatar-item danger"
                      onClick={() => {
                        setOpen(false);
                        void logout().finally(() => {
                          window.location.assign('/projects/');
                        });
                      }}
                    >
                      {t('common.confirm')}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                className="avatar-item"
                onClick={() => {
                  setOpen(false);
                  onOpenSettings();
                }}
              >
                <span className="avatar-item-icon" aria-hidden>
                  <Icon name="settings" size={14} />
                </span>
                <span>{t('avatar.settings')}</span>
              </button>
              {onBack ? (
                <button
                  type="button"
                  className="avatar-item"
                  onClick={() => {
                    setOpen(false);
                    onBack();
                  }}
                >
                  <span className="avatar-item-icon" aria-hidden>
                    <Icon name="arrow-left" size={14} />
                  </span>
                  <span>{t('avatar.backToProjects')}</span>
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
