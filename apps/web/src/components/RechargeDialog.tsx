import { useCallback, useEffect, useState, useRef } from 'react';
import { useT } from '../i18n';
import {
  createRechargeOrder,
  getRechargeQR,
  redeemCardKey,
} from '../api/auth';
import { usePoints } from '../state/points';
import { usePointPackages } from '../state/point-packages';
import { Icon } from './Icon';
import { useFocusTrap, useEscapeKey } from './AccessibilityHelpers';

type Method = 'alipay' | 'wechat' | 'cardkey';

interface Props {
  open: boolean;
  onClose: () => void;
  onRecharged?: () => void;
}

type OrderState =
  | { kind: 'idle' }
  | { kind: 'creating' }
  | { kind: 'pending'; orderId: string; qrUrl: string | null; method: 'alipay' | 'wechat'; points: number }
  | { kind: 'polling'; orderId: string; qrUrl: string | null; method: 'alipay' | 'wechat'; points: number }
  | { kind: 'paid' }
  | { kind: 'failed'; message: string };

function PaymentBrandMark({ method }: { method: 'alipay' | 'wechat' }) {
  if (method === 'alipay') {
    return (
      <svg className="payment-brand-mark payment-brand-mark-sm" viewBox="0 0 32 32" aria-hidden focusable="false">
        <rect width="32" height="32" rx="7" fill="#1677ff" />
        <path d="M8 11.2h16v3H8v-3Zm5.2-4.1h3.2v15.1c0 2.7-1.8 4.4-4.8 4.4H8.5v-3h2.8c1.3 0 1.9-.5 1.9-1.7V7.1Z" fill="#fff" />
        <path d="M10.2 18.4c4.4 1.7 8.7 3.7 12.7 6l-1.8 2.5c-4-2.4-8.2-4.5-12.5-6.2l1.6-2.3Z" fill="#fff" />
        <path d="M21.6 14.3h3.1c-2.1 6.7-6.9 10.8-15.2 12.6l-1.2-2.8c7.1-1.3 11.2-4.5 13.3-9.8Z" fill="#fff" />
      </svg>
    );
  }

  return (
    <svg className="payment-brand-mark payment-brand-mark-sm" viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect width="32" height="32" rx="7" fill="#07c160" />
      <path d="M13.4 10.2c-4 0-7.1 2.5-7.1 5.7 0 1.7.9 3.3 2.4 4.3l-.7 2.4 2.8-1.3c.8.2 1.7.4 2.6.4 4 0 7.1-2.5 7.1-5.8s-3.1-5.7-7.1-5.7Z" fill="#fff" />
      <path d="M18.8 14.8c3.5 0 6.2 2.1 6.2 4.9 0 1.5-.8 2.8-2.1 3.7l.6 2.1-2.4-1.1c-.7.2-1.5.3-2.3.3-3.5 0-6.2-2.1-6.2-5s2.7-4.9 6.2-4.9Z" fill="#fff" opacity="0.82" />
      <circle cx="11" cy="15.6" r="1" fill="#07c160" />
      <circle cx="15.6" cy="15.6" r="1" fill="#07c160" />
    </svg>
  );
}

export function RechargeDialog({ open, onClose, onRecharged }: Props) {
  const t = useT();
  const { refresh } = usePoints();
  const { packages, isLoading: packagesLoading, error: packagesError } = usePointPackages();
  const [method, setMethod] = useState<Method>('alipay');
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [cardKey, setCardKey] = useState('');
  const [cardKeyLoading, setCardKeyLoading] = useState(false);
  const [cardKeyMessage, setCardKeyMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [order, setOrder] = useState<OrderState>({ kind: 'idle' });
  const focusTrapRef = useFocusTrap(open);
  useEscapeKey(onClose, open);

  useEffect(() => {
    if (!open) {
      setOrder({ kind: 'idle' });
      setCardKey('');
      setCardKeyMessage(null);
    }
  }, [open]);

  useEffect(() => {
    if (!selectedPackageId && packages.length > 0 && packages[0]) {
      setSelectedPackageId(packages[0].id);
    }
  }, [packages, selectedPackageId]);

  const handleRecharge = useCallback(async () => {
    if (!selectedPackageId) {
      setOrder({ kind: 'failed', message: t('recharge.failed') });
      return;
    }
    setOrder({ kind: 'creating' });
    try {
      const resp = await createRechargeOrder(selectedPackageId, method as 'alipay' | 'wechat');
      const qrResp = await getRechargeQR(resp.orderId).catch(() => ({ qrCodeUrl: null as string | null, status: 'pending' as const }));
      const selectedPkg = packages.find((p) => p.id === selectedPackageId);
      const hasQrPayload = Boolean(resp.qrCode || resp.codeUrl || resp.qrImageUrl || qrResp?.qrCodeUrl);
      setOrder({
        kind: 'pending',
        orderId: resp.orderId,
        qrUrl: hasQrPayload ? `/api/points/recharge/qr-image?orderId=${encodeURIComponent(resp.orderId)}` : null,
        method: method as 'alipay' | 'wechat',
        points: selectedPkg?.points ?? 0,
      });
    } catch (err) {
      setOrder({ kind: 'failed', message: err instanceof Error ? err.message : 'Recharge failed' });
    }
  }, [method, selectedPackageId, packages, t]);

  // Poll for payment completion. The daemon flips order.status to "paid"
  // once the alipay/wechat webhook lands, so we just re-check the QR endpoint
  // until it does. Stop after 3 minutes (orders expire server-side anyway).
  useEffect(() => {
    if (order.kind !== 'pending' || !order.qrUrl) return;
    // Capture values for the closure; using them directly would be stale on
    // re-renders but we guard by checking order.kind on every invocation.
    const capturedOrderId = order.orderId;
    if (!capturedOrderId) return;
    setOrder((o) => (o.kind === 'pending' ? { ...o, kind: 'polling' } : o));
    const deadline = Date.now() + 3 * 60_000;
    const timer = window.setInterval(async () => {
      if (Date.now() > deadline) {
        setOrder({ kind: 'failed', message: t('recharge.timeout') });
        window.clearInterval(timer);
        return;
      }
      try {
        const status = await getRechargeQR(capturedOrderId);
        if (status.status === 'paid') {
          window.clearInterval(timer);
          setOrder({ kind: 'paid' });
          await refresh();
          onRecharged?.();
        }
      } catch {
        // network blip, keep polling
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [order.kind, refresh, onRecharged, t]);

  const handleRedeemCard = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardKey.trim()) return;
    setCardKeyLoading(true);
    setCardKeyMessage(null);
    try {
      const resp = await redeemCardKey(cardKey.trim());
      setCardKeyMessage({ kind: 'success', text: t('recharge.cardRedeemed', { points: resp.points }) });
      setCardKey('');
      await refresh();
      onRecharged?.();
    } catch (err) {
      setCardKeyMessage({ kind: 'error', text: err instanceof Error ? err.message : t('recharge.failed') });
    } finally {
      setCardKeyLoading(false);
    }
  }, [cardKey, refresh, onRecharged, t]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="recharge-dialog-title">
      <div className="recharge-dialog" ref={focusTrapRef}>
        <header className="recharge-header">
          <h2 id="recharge-dialog-title">{t('recharge.title')}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="recharge-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={method === 'alipay'}
            className={`recharge-tab${method === 'alipay' ? ' active' : ''}`}
            onClick={() => setMethod('alipay')}
          >
            <PaymentBrandMark method="alipay" />
            {t('recharge.alipay')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={method === 'wechat'}
            className={`recharge-tab${method === 'wechat' ? ' active' : ''}`}
            onClick={() => setMethod('wechat')}
          >
            <PaymentBrandMark method="wechat" />
            {t('recharge.wechat')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={method === 'cardkey'}
            className={`recharge-tab${method === 'cardkey' ? ' active' : ''}`}
            onClick={() => setMethod('cardkey')}
          >
            {t('recharge.cardKey')}
          </button>
        </div>

        {method === 'cardkey' ? (
          <form onSubmit={handleRedeemCard} className="recharge-cardkey">
            <label htmlFor="card-key-input">
              <span>{t('recharge.cardKeyLabel')}</span>
              <input
                id="card-key-input"
                type="text"
                value={cardKey}
                onChange={(e) => setCardKey(e.target.value)}
                placeholder="OD-XXXX-XXXX-XXXX"
                autoFocus
                disabled={cardKeyLoading}
                aria-describedby="card-key-hint"
              />
            </label>
            <span id="card-key-hint" className="sr-only">
              {t('recharge.cardKeyHint')}
            </span>
            {cardKeyMessage ? (
              <div
                className={`notice notice-${cardKeyMessage.kind}`}
                role="alert"
                aria-live="polite"
              >
                {cardKeyMessage.text}
              </div>
            ) : null}
            <button
              type="submit"
              className="primary"
              disabled={cardKeyLoading || !cardKey.trim()}
            >
              {cardKeyLoading ? t('common.loading') : t('recharge.redeem')}
            </button>
          </form>
        ) : order.kind === 'paid' ? (
          <div className="recharge-success">
            <Icon name="check" size={48} />
            <p>{t('recharge.success')}</p>
            <button type="button" className="primary" onClick={onClose}>{t('common.done')}</button>
          </div>
        ) : order.kind === 'pending' || order.kind === 'polling' || order.kind === 'creating' ? (
          <div className="recharge-qr" role="status" aria-live="polite">
            {order.kind === 'creating' ? (
              <div className="recharge-spinner"><div className="spinner" /></div>
            ) : order.qrUrl ? (
              <>
                <img src={order.qrUrl} alt={t('recharge.qrCodeAlt')} />
                <p>{t('recharge.scanWith', { method: order.method === 'alipay' ? t('recharge.alipay') : t('recharge.wechat') })}</p>
                <p className="muted">{t('recharge.waitingForPayment')}</p>
              </>
            ) : (
              <p className="muted">{t('recharge.noQr')}</p>
            )}
          </div>
        ) : (
          <>
            {packagesLoading ? (
              <div className="recharge-skeleton">{t('common.loading')}</div>
            ) : packagesError ? (
              <div className="notice notice-error" role="alert">{t('recharge.packagesLoadFailed')}</div>
            ) : (
              <fieldset className="recharge-packages">
                <legend className="sr-only">{t('recharge.selectPackage')}</legend>
                {packages.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    role="radio"
                    aria-checked={selectedPackageId === pkg.id}
                    className={`recharge-package${selectedPackageId === pkg.id ? ' active' : ''}`}
                    onClick={() => setSelectedPackageId(pkg.id)}
                  >
                    <span className="package-points">{pkg.points.toLocaleString()}</span>
                    <span className="package-unit">{t('points.unit')}</span>
                    {pkg.bonusPoints > 0 ? (
                      <span className="package-bonus">+{pkg.bonusPoints.toLocaleString()} {t('points.unit')}</span>
                    ) : null}
                    <span className="package-price">{(pkg.priceCny / 100).toFixed(0)}元</span>
                  </button>
                ))}
              </fieldset>
            )}
            <button
              type="button"
              className="primary recharge-submit"
              onClick={handleRecharge}
              disabled={!selectedPackageId}
            >
              {(() => {
                const pkg = packages.find((p) => p.id === selectedPackageId);
                return pkg
                  ? t('recharge.payAmount', { amount: `${pkg.points.toLocaleString()}` })
                  : t('recharge.payAmount', { amount: '0' });
              })()}
            </button>
            {order.kind === 'failed' ? (
              <div className="notice notice-error" role="alert">{order.message}</div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
