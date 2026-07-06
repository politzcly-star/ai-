'use client';

import { useState, useCallback, useEffect } from 'react';
import { useT } from '../i18n';
import { useAuth } from '../state/auth';
import { Icon } from './Icon';

interface FirstRechargeGuideProps {
  isOpen: boolean;
  onClose: () => void;
  onRecharge: () => void;
}

const STORAGE_KEY = 'od:first-recharge-dismissed';
const DISMISS_EXPIRY_DAYS = 7;

function getDismissExpiry(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const expiry = parseInt(raw, 10);
    if (Number.isNaN(expiry)) return null;
    return expiry;
  } catch {
    return null;
  }
}

function setDismissExpiry(): void {
  try {
    const expiry = Date.now() + DISMISS_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
    localStorage.setItem(STORAGE_KEY, String(expiry));
  } catch {
    /* ignore */
  }
}

function isDismissed(): boolean {
  const expiry = getDismissExpiry();
  if (expiry === null) return false;
  return Date.now() < expiry;
}

function isNewUser(createdAt: number): boolean {
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  return Date.now() - createdAt < SEVEN_DAYS_MS;
}

export function shouldShowFirstRechargeGuide(user: { createdAt: number; pointsBalance: number } | null): boolean {
  if (!user) return false;
  if (user.pointsBalance > 0) return false;
  if (isDismissed()) return false;
  return isNewUser(user.createdAt);
}

export function FirstRechargeGuide({ isOpen, onClose, onRecharge }: FirstRechargeGuideProps) {
  const t = useT();
  const { user } = useAuth();
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsClosing(false);
    }
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setDismissExpiry();
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 200);
  }, [onClose]);

  const handleRecharge = useCallback(() => {
    setDismissExpiry();
    onRecharge();
  }, [onRecharge]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, handleClose]);

  if (!isOpen || !user) return null;

  return (
    <div
      className={`first-recharge-backdrop${isClosing ? ' closing' : ''}`}
      onClick={handleClose}
      role="presentation"
    >
      <div
        className="first-recharge-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="first-recharge-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="first-recharge-close"
          onClick={handleClose}
          aria-label={t('common.close')}
        >
          <Icon name="close" size={16} />
        </button>

        <div className="first-recharge-content">
          <div className="first-recharge-icon" aria-hidden>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
              <line x1="1" y1="10" x2="23" y2="10" />
              <line x1="5" y1="15" x2="9" y2="15" />
            </svg>
          </div>

          <div className="first-recharge-badge">
            <span className="first-recharge-badge-text">{t('firstRechargeGuide.badge')}</span>
          </div>

          <h2 id="first-recharge-title" className="first-recharge-title">
            {t('firstRechargeGuide.title')}
          </h2>

          <p className="first-recharge-subtitle">
            {t('firstRechargeGuide.subtitle')}
          </p>

          <div className="first-recharge-balance">
            <span className="first-recharge-balance-label">{t('firstRechargeGuide.currentBalance')}</span>
            <span className="first-recharge-balance-value">{user.pointsBalance.toLocaleString()}</span>
            <span className="first-recharge-balance-unit">{t('auth.points')}</span>
          </div>

          <div className="first-recharge-actions">
            <button
              type="button"
              className="primary first-recharge-cta"
              onClick={handleRecharge}
            >
              {t('firstRechargeGuide.cta')}
            </button>
            <button
              type="button"
              className="ghost first-recharge-dismiss"
              onClick={handleClose}
            >
              {t('firstRechargeGuide.dismiss')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
