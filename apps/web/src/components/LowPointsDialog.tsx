import { useEffect } from 'react';
import { useT } from '../i18n';
import { usePoints } from '../state/points';
import { Icon } from './Icon';

interface Props {
  open: boolean;
  /** Cost of the action that triggered the gate. When unknown, omit and we show
   *  the generic "you don't have enough credits" copy without a shortfall. */
  required?: number;
  onClose: () => void;
  onOpenRecharge: () => void;
}

/**
 * "Not enough credits" gate.
 *
 * Triggered when the daemon rejects a call (POST /api/runs surfaces this via
 * SSE error events whose message contains 积分不足 / Insufficient points).
 * When the caller already knows `required` we display the exact shortfall;
 * otherwise we degrade to a generic message because the cost lives on the
 * server side and we don't want to round-trip /admin just to format a number.
 */
export function LowPointsDialog({ open, required, onClose, onOpenRecharge }: Props) {
  const t = useT();
  const { balance } = usePoints();
  const shortfall = required == null ? 0 : Math.max(0, required - balance);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const body = required == null
    ? t('lowPoints.bodyUnknown')
    : t('lowPoints.body', {
        required: required.toLocaleString(),
        balance: balance.toLocaleString(),
        shortfall: shortfall.toLocaleString(),
      });

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="low-points-dialog">
        <header className="low-points-header">
          <Icon name="bell" size={32} />
          <h2>{t('lowPoints.title')}</h2>
        </header>
        <p className="low-points-body">{body}</p>
        <div className="low-points-actions">
          <button type="button" className="ghost" onClick={onClose}>
            {t('common.later')}
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              onClose();
              onOpenRecharge();
            }}
          >
            {t('lowPoints.rechargeNow')}
          </button>
        </div>
      </div>
    </div>
  );
}
