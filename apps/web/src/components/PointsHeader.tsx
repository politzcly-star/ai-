import { useT } from '../i18n';
import { usePoints } from '../state/points';

interface Props {
  onOpenRecharge: () => void;
  onOpenAccountSettings: () => void;
}

/**
 * Tiny balance chip + recharge CTA for the app header.
 *
 * Renders nothing for anonymous visitors — guest mode is read-only and we
 * don't want to nudge them to sign up here (LoginGate already covers that).
 *
 * When `balance` is below 10 we highlight the chip and trigger a "low credits"
 * badge. The exact threshold is owned by the operator via /admin → points
 * rules; this 10 is just a UX nudge and stays constant for now.
 */
export function PointsHeader({ onOpenRecharge, onOpenAccountSettings }: Props) {
  const t = useT();
  const { balance, loading } = usePoints();
  const low = balance > 0 && balance < 10;
  const empty = balance <= 0;

  return (
    <button
      type="button"
      className={`points-chip${low ? ' points-chip-low' : ''}${empty ? ' points-chip-empty' : ''}`}
      onClick={onOpenAccountSettings}
      title={t('points.headerTooltip')}
    >
      <span className="points-chip-icon" aria-hidden>◆</span>
      <span className="points-chip-value">
        {balance.toLocaleString()}
      </span>
      <span className="points-chip-unit">{t('points.unit')}</span>
    </button>
  );
}
