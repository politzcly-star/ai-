'use client';

import { useCallback, useEffect, useState } from 'react';
import { Icon } from './Icon';
import { useAuth } from '../state/auth';
import { useT } from '../i18n';
import { verifyEmail } from '../api/auth';

const DISMISSAL_KEY = 'od:email-verification-dismissed';

function isDismissed(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(DISMISSAL_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { dismissedAt: number };
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    return Date.now() - parsed.dismissedAt < SEVEN_DAYS_MS;
  } catch {
    return false;
  }
}

function markDismissed(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(DISMISSAL_KEY, JSON.stringify({ dismissedAt: Date.now() }));
}

function clearDismissal(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(DISMISSAL_KEY);
}

interface EmailVerificationBannerProps {}

export function EmailVerificationBanner(_props: EmailVerificationBannerProps) {
  const { user } = useAuth();
  const t = useT();

  const [dismissed, setDismissed] = useState(() => isDismissed());
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [resendError, setResendError] = useState('');

  // Re-show the banner if the user becomes verified (e.g. navigated away from the
  // verification link and came back, or refreshed the page after clicking the link)
  useEffect(() => {
    if (user?.emailVerified) {
      clearDismissal();
      setDismissed(false);
    }
  }, [user?.emailVerified]);

  const handleDismiss = useCallback(() => {
    markDismissed();
    setDismissed(true);
  }, []);

  const handleResend = useCallback(async () => {
    if (!user?.email || sending) return;
    setSending(true);
    setResendError('');
    try {
      await verifyEmail({ email: user.email });
      setSent(true);
    } catch (err: any) {
      setResendError(err?.message ?? 'Failed to resend verification email.');
    } finally {
      setSending(false);
    }
  }, [user?.email, sending]);

  // Show only when: user exists, email is NOT verified, and not dismissed
  if (!user || user.emailVerified || dismissed) {
    return null;
  }

  const email = user.email;

  return (
    <div className="email-verification-banner" role="alert">
      <div className="email-verification-banner-icon" aria-hidden>
        <Icon name="mail" size={16} />
      </div>
      <div className="email-verification-banner-content">
        <p className="email-verification-banner-message">
          {t('emailVerification.message', { email })}
        </p>
        {resendError && (
          <p className="email-verification-banner-error">{resendError}</p>
        )}
        {sent && (
          <p className="email-verification-banner-success">{t('emailVerification.sent')}</p>
        )}
      </div>
      <div className="email-verification-banner-actions">
        <a
          href={`mailto:${email}`}
          className="email-verification-banner-btn email-verification-banner-btn-primary"
          onClick={handleDismiss}
          onBlur={handleDismiss}
        >
          {t('emailVerification.openMailClient')}
        </a>
        <button
          type="button"
          className="email-verification-banner-btn"
          onClick={handleResend}
          disabled={sending || sent}
          title={t('emailVerification.resendTitle')}
        >
          {sending ? t('emailVerification.sending') : sent ? t('emailVerification.sent') : t('emailVerification.resend')}
        </button>
        <button
          type="button"
          className="email-verification-banner-btn email-verification-banner-btn-ghost"
          onClick={handleDismiss}
          title={t('emailVerification.dismiss')}
        >
          {t('emailVerification.dismiss')}
        </button>
      </div>
    </div>
  );
}
