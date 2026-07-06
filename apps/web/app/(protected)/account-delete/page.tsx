'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/i18n';
import { useAuth } from '@/state/auth';
import { deleteUserAccount } from '@/api/auth';

export default function AccountDeletePage() {
  const t = useT();
  const router = useRouter();
  const { logout } = useAuth();
  const [step, setStep] = useState<'confirm' | 'password' | 'success'>('confirm');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleConfirm = useCallback(() => {
    setStep('password');
  }, []);

  const handleDelete = useCallback(async () => {
    if (!password) {
      setError(t('settings.cEnd.deletePasswordRequired'));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await deleteUserAccount(password);
      setStep('success');
      setTimeout(() => {
        logout();
        router.push('/');
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('settings.cEnd.data.deleteFailed'));
    } finally {
      setLoading(false);
    }
  }, [password, logout, router, t]);

  return (
    <div className="account-delete-page">
      <div className="account-delete-container">
        {step === 'confirm' && (
          <>
            <h1>{t('settings.cEnd.data.deleteConfirmTitle')}</h1>
            <div className="warning-box">
              <p className="danger-text">{t('settings.cEnd.data.deleteConfirmBody')}</p>
            </div>
            <div className="account-delete-actions">
              <button type="button" className="ghost" onClick={() => router.back()}>
                {t('common.cancel')}
              </button>
              <button type="button" className="danger" onClick={handleConfirm}>
                {t('settings.cEnd.data.deleteConfirmCta')}
              </button>
            </div>
            <p className="muted small">{t('settings.cEnd.data.deleteConfirmFooter')}</p>
          </>
        )}

        {step === 'password' && (
          <>
            <h1>{t('settings.cEnd.data.deleteConfirmTitle')}</h1>
            <p className="muted">{t('settings.cEnd.deletePasswordHint')}</p>
            <div className="form-group">
              <label htmlFor="password">{t('auth.password')}</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth.passwordPlaceholder')}
                autoFocus
              />
            </div>
            {error && <div className="notice error">{error}</div>}
            <div className="account-delete-actions">
              <button type="button" className="ghost" onClick={() => setStep('confirm')} disabled={loading}>
                {t('common.back')}
              </button>
              <button type="button" className="danger" onClick={handleDelete} disabled={loading}>
                {loading ? t('common.loading') : t('settings.cEnd.data.deleteConfirmCta')}
              </button>
            </div>
          </>
        )}

        {step === 'success' && (
          <>
            <div className="success-icon">✓</div>
            <h1>{t('settings.cEnd.data.deleteSuccess')}</h1>
            <p className="muted">{t('settings.cEnd.deleteRedirecting')}</p>
          </>
        )}
      </div>
    </div>
  );
}
