'use client';

import { usePointPackages } from '../state/point-packages';

interface Props {
  className?: string;
  onRechargeClick?: () => void;
}

function SkeletonCard() {
  return (
    <div className="home-pricing-card home-pricing-card-skeleton" aria-hidden="true">
      <div className="home-pricing-skeleton-line home-pricing-skeleton-short" />
      <div className="home-pricing-skeleton-line home-pricing-skeleton-tall" />
      <div className="home-pricing-skeleton-line home-pricing-skeleton-medium" />
      <div className="home-pricing-skeleton-btn" />
    </div>
  );
}

function PackageCard({
  pkg,
  isPopular,
  onSelect,
}: {
  pkg: { id: string; points: number; bonusPoints: number; priceCny: number };
  isPopular: boolean;
  onSelect: () => void;
}) {
  const totalPoints = pkg.points + pkg.bonusPoints;
  const priceDisplay = (pkg.priceCny / 100).toFixed(0);

  return (
    <div className={`home-pricing-card${isPopular ? ' home-pricing-card-popular' : ''}`}>
      {isPopular && <span className="home-pricing-badge">最受欢迎</span>}
      <span className="home-pricing-package-label">
        {totalPoints >= 1000 ? '团队储备' : totalPoints >= 500 ? '常用充值' : '体验充值'}
      </span>
      <div className="home-pricing-card-points">
        <span className="home-pricing-points-num">{totalPoints.toLocaleString()}</span>
        <span className="home-pricing-points-unit">积分</span>
      </div>
      {pkg.bonusPoints > 0 && (
        <p className="home-pricing-bonus">
          含 <strong>+{pkg.bonusPoints.toLocaleString()}</strong> 赠送积分
        </p>
      )}
      <div className="home-pricing-card-price">
        <span className="home-pricing-price-currency">¥</span>
        <span className="home-pricing-price-amount">{priceDisplay}</span>
      </div>
      <button type="button" className="home-pricing-cta-btn" onClick={onSelect}>
        进入工作台充值
      </button>
    </div>
  );
}

export function PricingSection({ className, onRechargeClick }: Props) {
  const { packages, isLoading, error } = usePointPackages();

  const handleSelect = () => {
    onRechargeClick?.();
  };

  const enabledPackages = packages.filter((p) => p.enabled);
  const popularId = enabledPackages.length > 0
    ? enabledPackages.reduce((best, pkg) => {
        const bestPoints = best.points + best.bonusPoints;
        const currentPoints = pkg.points + pkg.bonusPoints;
        return currentPoints > bestPoints ? pkg : best;
      }).id
    : null;

  return (
    <section className={`home-pricing ${className ?? ''}`.trim()}>
      <div className="home-pricing-inner">
        <h2 className="home-pricing-title">积分充值</h2>

        {isLoading ? (
          <div className="home-pricing-grid">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : error ? (
          <div className="home-pricing-error">
            <p>积分套餐加载失败，请稍后刷新重试。</p>
          </div>
        ) : enabledPackages.length > 0 ? (
          <div className="home-pricing-grid">
            {enabledPackages.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                isPopular={pkg.id === popularId}
                onSelect={handleSelect}
              />
            ))}
          </div>
        ) : (
          <div className="home-pricing-empty">
            <p>暂无积分套餐，请稍后再试。</p>
          </div>
        )}
      </div>
    </section>
  );
}
