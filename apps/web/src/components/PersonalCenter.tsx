import { useCallback, useEffect, useState } from 'react';
import { AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { useT } from '../i18n';
import { Icon } from './Icon';
import { useAuth } from '../state/auth';
import { usePointPackages } from '../state/point-packages';
import { getPointsTransactions, createRechargeOrder, redeemCardKey, getRechargeQR, getInviteDetails } from '../api/auth';
import type { ReferralRecord } from '../api/auth';
import type { PointTransaction } from '@taolong/contracts';

type PCOpen = 'account' | 'fund' | 'points' | 'invite' | 'recharge';
type TrendRange = 'day' | 'week' | 'month';
type RechargeTab = 'payment' | 'card';

interface Props {
  onClose: () => void;
}

function PaymentBrandMark({ method }: { method: 'alipay' | 'wechat' }) {
  if (method === 'alipay') {
    return (
      <svg className="payment-brand-mark" viewBox="0 0 32 32" aria-hidden focusable="false">
        <rect width="32" height="32" rx="7" fill="#1677ff" />
        <path d="M8 11.2h16v3H8v-3Zm5.2-4.1h3.2v15.1c0 2.7-1.8 4.4-4.8 4.4H8.5v-3h2.8c1.3 0 1.9-.5 1.9-1.7V7.1Z" fill="#fff" />
        <path d="M10.2 18.4c4.4 1.7 8.7 3.7 12.7 6l-1.8 2.5c-4-2.4-8.2-4.5-12.5-6.2l1.6-2.3Z" fill="#fff" />
        <path d="M21.6 14.3h3.1c-2.1 6.7-6.9 10.8-15.2 12.6l-1.2-2.8c7.1-1.3 11.2-4.5 13.3-9.8Z" fill="#fff" />
      </svg>
    );
  }

  return (
    <svg className="payment-brand-mark" viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect width="32" height="32" rx="7" fill="#07c160" />
      <path d="M13.4 10.2c-4 0-7.1 2.5-7.1 5.7 0 1.7.9 3.3 2.4 4.3l-.7 2.4 2.8-1.3c.8.2 1.7.4 2.6.4 4 0 7.1-2.5 7.1-5.8s-3.1-5.7-7.1-5.7Z" fill="#fff" />
      <path d="M18.8 14.8c3.5 0 6.2 2.1 6.2 4.9 0 1.5-.8 2.8-2.1 3.7l.6 2.1-2.4-1.1c-.7.2-1.5.3-2.3.3-3.5 0-6.2-2.1-6.2-5s2.7-4.9 6.2-4.9Z" fill="#fff" opacity="0.82" />
      <circle cx="11" cy="15.6" r="1" fill="#07c160" />
      <circle cx="15.6" cy="15.6" r="1" fill="#07c160" />
    </svg>
  );
}

export function PersonalCenter({ onClose }: Props) {
  const t = useT();
  const { user, logout, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<PCOpen>('account');
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [txLoading, setTxLoading] = useState(false);
  const [inviteDetails, setInviteDetails] = useState<{
    inviteCode: string;
    inviteCount: number;
    referrals: ReferralRecord[];
  } | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [trendRange, setTrendRange] = useState<TrendRange>('week');
  const [copySuccess, setCopySuccess] = useState(false);
  const [rechargeSubTab, setRechargeSubTab] = useState<RechargeTab>('payment');
  const { packages, isLoading: packagesLoading, error: packagesError } = usePointPackages();
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<'alipay' | 'wechat'>('alipay');
  const [rechargeLoading, setRechargeLoading] = useState(false);
  const [rechargeResult, setRechargeResult] = useState<{ success: boolean; message: string } | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);
  const [cardKey, setCardKey] = useState('');
  const [cardLoading, setCardLoading] = useState(false);
  const [cardResult, setCardResult] = useState<{ success: boolean; message: string; points?: number } | null>(null);

  useEffect(() => {
    if (!selectedPackageId && packages.length > 0 && packages[0]) {
      setSelectedPackageId(packages[0].id);
    }
  }, [packages, selectedPackageId]);

  useEffect(() => {
    setTxLoading(true);
    getPointsTransactions(100, 0)
      .then((res) => setTransactions(res.transactions))
      .catch(() => {})
      .finally(() => setTxLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    setInviteLoading(true);
    getInviteDetails(100, 0)
      .then((res) => setInviteDetails(res))
      .catch(() => {})
      .finally(() => setInviteLoading(false));
  }, [user]);

  const refreshPointsData = useCallback(async () => {
    try {
      const [txRes] = await Promise.all([
        getPointsTransactions(100, 0),
        refreshUser(),
      ]);
      setTransactions(txRes.transactions);
    } catch {
      /* keep the current view stable if refresh fails */
    }
  }, [refreshUser]);

  useEffect(() => {
    if (!currentOrderId || !qrCodeUrl) return;
    let stopped = false;
    const timer = window.setInterval(async () => {
      try {
        const status = await getRechargeQR(currentOrderId);
        if (stopped || status.status !== 'paid') return;
        window.clearInterval(timer);
        setQrCodeUrl(null);
        setCurrentOrderId(null);
        setRechargeResult({ success: true, message: t('pc.rechargeSuccess') });
        void refreshPointsData();
      } catch {
        /* keep polling while the order is still waiting for payment */
      }
    }, 1500);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [currentOrderId, qrCodeUrl, refreshPointsData, t]);

  const navItems: { id: PCOpen; label: string; icon: string }[] = [
    { id: 'account', label: t('pc.accountSettings'), icon: 'user' },
    { id: 'fund', label: t('pc.fundDetails'), icon: 'sparkles' },
    { id: 'points', label: t('pc.pointsDetails'), icon: 'trending-up' },
    { id: 'recharge', label: t('pc.rechargeTab'), icon: 'credit-card' },
    { id: 'invite', label: t('pc.inviteDetails'), icon: 'share' },
  ];

  const inviteCode = inviteDetails?.inviteCode || user?.inviteCode || '--------';
  const referrals = inviteDetails?.referrals ?? [];
  const inviteCount = inviteDetails?.inviteCount ?? referrals.length;

  const handleCopy = useCallback(() => {
    if (!inviteCode || inviteCode === '--------') return;
    void navigator.clipboard.writeText(inviteCode).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    });
  }, [inviteCode]);

  const handleLogout = useCallback(async () => {
    await logout();
    onClose();
    window.location.assign('https://taolong.com/');
  }, [logout, onClose]);

  const totalRecharge = transactions
    .filter((tx) => tx.kind === 'recharge')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalConsume = transactions
    .filter((tx) => tx.kind === 'consume')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const fundTxs = transactions.filter((tx) => tx.kind === 'recharge');
  const pointsTxs = transactions.filter((tx) => tx.kind === 'consume' || tx.kind === 'recharge');

  const trendData = (() => {
    const now = Date.now();
    const ranges: Record<TrendRange, number> = { day: 1, week: 7, month: 30 };
    const days = ranges[trendRange];
    const buckets: Record<string, { date: string; recharge: number; consume: number }> = {};

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * 86400000);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      buckets[key] = { date: key, recharge: 0, consume: 0 };
    }

    transactions.forEach((tx) => {
      const age = now - tx.createdAt;
      const daysAgo = Math.floor(age / 86400000);
      if (daysAgo >= days) return;
      const d = new Date(now - daysAgo * 86400000);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      if (buckets[key]) {
        if (tx.kind === 'recharge') buckets[key].recharge += tx.amount;
        else if (tx.kind === 'consume') buckets[key].consume += Math.abs(tx.amount);
      }
    });

    return Object.values(buckets);
  })();

  function txTypeLabel(kind: string): string {
    switch (kind) {
      case 'recharge': return t('pc.typeRecharge');
      case 'consume': return t('pc.typeConsume');
      case 'invite_reward': return t('pc.typeInviteReward');
      case 'withdraw': return t('pc.typeWithdraw');
      default: return kind;
    }
  }

  function txIcon(kind: string): string {
    switch (kind) {
      case 'recharge': return 'plus';
      case 'consume': return 'minus';
      case 'invite_reward': return 'star';
      case 'withdraw': return 'star';
      default: return 'minus';
    }
  }

  function txAmountClass(kind: string): string {
    if (kind === 'consume' || kind === 'withdraw') return 'tx-amount-negative';
    return 'tx-amount-positive';
  }

  function formatTime(ts: number): string {
    const delta = Date.now() - ts;
    if (delta < 10_000) return '刚刚';
    if (delta < 60_000) return `${Math.max(1, Math.round(delta / 1000))}秒以前`;
    if (delta < 60 * 60_000) return `${Math.round(delta / 60_000)}分钟以前`;
    if (delta < 24 * 60 * 60_000) return `${Math.round(delta / (60 * 60_000))}小时以前`;
    const days = Math.round(delta / (24 * 60 * 60_000));
    return `${days}天以前`;
  }

  function formatTxDescription(description: string | null | undefined, kind: string): string {
    const text = description || txTypeLabel(kind);
    if (/ppt agent deck/i.test(text)) return '生成ppt';
    return text;
  }

  return (
    <div className="pc-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pc-panel">
        <div className="pc-header">
          <span className="pc-title">{t('pc.title')}</span>
          <button type="button" className="pc-close-btn" onClick={onClose} title={t('common.close')}>
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="pc-body">
          <nav className="pc-nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`pc-nav-item${activeTab === item.id ? ' pc-nav-active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon name={item.icon as any} size={15} />
                <span>{item.label}</span>
              </button>
            ))}
            <div className="pc-nav-footer">
              <button type="button" className="pc-nav-item pc-nav-logout" onClick={handleLogout}>
                <Icon name="logout" size={15} />
                <span>{t('auth.logout')}</span>
              </button>
            </div>
          </nav>

          <div className="pc-content">
            {activeTab === 'account' && (
              <div className="pc-section">
                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.accountSettings')}</h3>
                  <div className="pc-info-grid">
                    <div className="pc-info-row">
                      <span className="pc-info-label">{t('auth.name')}</span>
                      <span className="pc-info-value">{user?.displayName || user?.email?.split('@')[0] || '-'}</span>
                    </div>
                    <div className="pc-info-row">
                      <span className="pc-info-label">{t('auth.email')}</span>
                      <span className="pc-info-value">{user?.email || '-'}</span>
                    </div>
                    <div className="pc-info-row">
                      <span className="pc-info-label">{t('pc.inviteCode')}</span>
                      <div className="pc-code-row">
                        <code className="pc-code">{inviteCode}</code>
                        <button type="button" className="pc-copy-btn" onClick={handleCopy}>
                          {copySuccess ? t('pc.copySuccess') : t('pc.copy')}
                        </button>
                      </div>
                    </div>
                    <div className="pc-info-row">
                      <span className="pc-info-label">{t('pc.totalRecharge')}</span>
                      <span className="pc-info-value pc-value-accent">{totalRecharge.toLocaleString()} {t('pc.pointsUnit')}</span>
                    </div>
                    <div className="pc-info-row">
                      <span className="pc-info-label">{t('pc.totalConsume')}</span>
                      <span className="pc-info-value pc-value-negative">{totalConsume.toLocaleString()} {t('pc.pointsUnit')}</span>
                    </div>
                    <div className="pc-info-row">
                      <span className="pc-info-label">{t('pc.inviteCount')}</span>
                      <span className="pc-info-value">{inviteCount}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'fund' && (
              <div className="pc-section">
                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.fundDetails')}</h3>
                  <div className="pc-summary-row">
                    <div className="pc-stat">
                      <span className="pc-stat-label">{t('pc.currentBalance')}</span>
                      <span className="pc-stat-value">{user?.pointsBalance.toLocaleString() ?? 0} {t('pc.pointsUnit')}</span>
                    </div>
                    <div className="pc-stat">
                      <span className="pc-stat-label">{t('pc.totalRecharge')}</span>
                      <span className="pc-stat-value pc-value-positive">{totalRecharge.toLocaleString()} {t('pc.pointsUnit')}</span>
                    </div>
                    <div className="pc-stat">
                      <span className="pc-stat-label">{t('pc.totalConsume')}</span>
                      <span className="pc-stat-value pc-value-negative">{totalConsume.toLocaleString()} {t('pc.pointsUnit')}</span>
                    </div>
                  </div>
                </div>

                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.pointsTrend')}</h3>
                  <div className="pc-range-tabs">
                    {(['day', 'week', 'month'] as TrendRange[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`pc-range-tab${trendRange === r ? ' pc-range-active' : ''}`}
                        onClick={() => setTrendRange(r)}
                      >
                        {t(`pc.${r}`)}
                      </button>
                    ))}
                  </div>
                  {trendData.length > 0 ? (
                    <div className="pc-chart-wrap">
                      <ResponsiveContainer width="100%" height={200}>
                        <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
                          <Tooltip
                            contentStyle={{
                              background: 'var(--bg)',
                              border: '1px solid var(--border)',
                              borderRadius: '6px',
                              fontSize: '12px',
                            }}
                          />
                          <Area type="monotone" dataKey="recharge" stroke="#22c55e" fill="#22c55e33" strokeWidth={2} name={t('pc.recharge')} />
                          <Area type="monotone" dataKey="consume" stroke="#ef4444" fill="#ef444433" strokeWidth={2} name={t('pc.consume')} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="pc-empty">{t('pc.noRecords')}</div>
                  )}
                </div>

                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.fundDetails')}</h3>
                  {txLoading ? (
                    <div className="pc-loading">{t('common.loading')}</div>
                  ) : fundTxs.length === 0 ? (
                    <div className="pc-empty">{t('pc.noRecords')}</div>
                  ) : (
                    <div className="pc-tx-list">
                      {fundTxs.map((tx) => (
                        <div key={tx.id} className="pc-tx-item">
                          <Icon name={txIcon(tx.kind) as any} size={14} className={txAmountClass(tx.kind)} />
                          <div className="pc-tx-info">
                            <span className="pc-tx-desc">{formatTxDescription(tx.description, tx.kind)}</span>
                            <span className="pc-tx-time">{formatTime(tx.createdAt)}</span>
                          </div>
                          <span className={`pc-tx-amount ${txAmountClass(tx.kind)}`}>
                            +{tx.amount.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'points' && (
              <div className="pc-section">
                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.pointsTrend')}</h3>
                  <div className="pc-range-tabs">
                    {(['day', 'week', 'month'] as TrendRange[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`pc-range-tab${trendRange === r ? ' pc-range-active' : ''}`}
                        onClick={() => setTrendRange(r)}
                      >
                        {t(`pc.${r}`)}
                      </button>
                    ))}
                  </div>
                  {trendData.length > 0 ? (
                    <div className="pc-chart-wrap">
                      <ResponsiveContainer width="100%" height={200}>
                        <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickLine={false} axisLine={false} />
                          <Tooltip
                            contentStyle={{
                              background: 'var(--bg)',
                              border: '1px solid var(--border)',
                              borderRadius: '6px',
                              fontSize: '12px',
                            }}
                          />
                          <Area type="monotone" dataKey="recharge" stroke="#22c55e" fill="#22c55e33" strokeWidth={2} name={t('pc.recharge')} />
                          <Area type="monotone" dataKey="consume" stroke="#ef4444" fill="#ef444433" strokeWidth={2} name={t('pc.consume')} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="pc-empty">{t('pc.noRecords')}</div>
                  )}
                </div>

                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.pointsHistory')}</h3>
                  {txLoading ? (
                    <div className="pc-loading">{t('common.loading')}</div>
                  ) : pointsTxs.length === 0 ? (
                    <div className="pc-empty">{t('pc.noRecords')}</div>
                  ) : (
                    <div className="pc-tx-list">
                      <div className="pc-tx-header">
                        <span>{t('pc.transactionTime')}</span>
                        <span>{t('pc.transactionType')}</span>
                        <span>{t('pc.transactionAmount')}</span>
                        <span>{t('pc.transactionBalance')}</span>
                      </div>
                      {pointsTxs.map((tx) => (
                        <div key={tx.id} className="pc-tx-row">
                          <span className="pc-tx-time">{formatTime(tx.createdAt)}</span>
                          <span className={`pc-tx-kind ${txAmountClass(tx.kind)}`}>
                            <Icon name={txIcon(tx.kind) as any} size={12} />
                            {txTypeLabel(tx.kind)}
                          </span>
                          <span className={`pc-tx-amount ${txAmountClass(tx.kind)}`}>
                            {tx.kind === 'consume' ? '' : '+'}{tx.amount.toLocaleString()}
                          </span>
                          <span className="pc-tx-balance">{tx.balanceAfter.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'recharge' && (
              <div className="pc-section">
                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.rechargeTab')}</h3>
                  <div className="pc-recharge-tabs">
                    <button
                      type="button"
                      className={`pc-recharge-tab${rechargeSubTab === 'payment' ? ' pc-recharge-tab-active' : ''}`}
                      onClick={() => setRechargeSubTab('payment')}
                    >
                      {t('pc.rechargeByPayment')}
                    </button>
                    <button
                      type="button"
                      className={`pc-recharge-tab${rechargeSubTab === 'card' ? ' pc-recharge-tab-active' : ''}`}
                      onClick={() => setRechargeSubTab('card')}
                    >
                      {t('pc.rechargeByCard')}
                    </button>
                  </div>

                  {rechargeSubTab === 'payment' && (
                    <div className="pc-recharge-payment">
                      <div className="pc-recharge-section-title">{t('pc.selectAmount')}</div>
                      {packagesLoading ? (
                        <div className="pc-recharge-skeleton">{t('common.loading')}</div>
                      ) : packagesError ? (
                        <div className="pc-recharge-result pc-recharge-result-error">
                          积分套餐加载失败，请稍后重试
                        </div>
                      ) : (
                        <div className="pc-amount-grid">
                          {packages.map((pkg) => (
                            <button
                              key={pkg.id}
                              type="button"
                              className={`pc-amount-btn${selectedPackageId === pkg.id ? ' pc-amount-btn-active' : ''}`}
                              onClick={() => setSelectedPackageId(pkg.id)}
                            >
                              <div className="pc-amount-btn-points">{pkg.points.toLocaleString()} {t('pc.pointsUnit')}</div>
                              {pkg.bonusPoints > 0 ? (
                                <div className="pc-amount-btn-bonus">+{pkg.bonusPoints.toLocaleString()}</div>
                              ) : null}
                              <div className="pc-amount-btn-price">{(pkg.priceCny / 100).toFixed(0)}元</div>
                            </button>
                          ))}
                        </div>
                      )}
                      {(() => {
                        const pkg = packages.find((p) => p.id === selectedPackageId);
                        if (!pkg) return null;
                        return (
                          <div className="pc-recharge-summary">
                            <span className="pc-recharge-summary-label">{t('pc.rechargeAmount')}</span>
                            <span className="pc-recharge-summary-value">
                              {pkg.points.toLocaleString()} {t('pc.pointsUnit')}
                              {pkg.bonusPoints > 0 ? ` (送${pkg.bonusPoints.toLocaleString()})` : ''}
                              {' '}{(pkg.priceCny / 100).toFixed(0)}元
                            </span>
                          </div>
                        );
                      })()}
                      <div className="pc-recharge-section-title">{t('pc.selectPaymentMethod')}</div>
                      <div className="pc-payment-methods">
                        <button
                          type="button"
                          className={`pc-payment-btn${selectedPayment === 'alipay' ? ' pc-payment-btn-active' : ''}`}
                          onClick={() => setSelectedPayment('alipay')}
                        >
                          <span className="pc-payment-icon">
                            <PaymentBrandMark method="alipay" />
                          </span>
                          <span className="pc-payment-name">{t('pc.alipay')}</span>
                        </button>
                        <button
                          type="button"
                          className={`pc-payment-btn${selectedPayment === 'wechat' ? ' pc-payment-btn-active' : ''}`}
                          onClick={() => setSelectedPayment('wechat')}
                        >
                          <span className="pc-payment-icon">
                            <PaymentBrandMark method="wechat" />
                          </span>
                          <span className="pc-payment-name">{t('pc.wechatPay')}</span>
                        </button>
                      </div>
                      {qrCodeUrl ? (
                        <div className="pc-qr-section">
                          <div className="pc-qr-label">{t('pc.scanToPay')}</div>
                          <div className="pc-qr-method">
                            {selectedPayment === 'alipay' ? t('pc.alipay') : t('pc.wechatPay')}
                          </div>
                          <div className="pc-qr-wrap">
                            {qrCodeUrl.startsWith('/api/') || qrCodeUrl.startsWith('http') ? (
                              <img
                                src={qrCodeUrl}
                                alt="QR Code"
                                className="pc-qr-img"
                              />
                            ) : (
                              <div className="pc-qr-fallback">
                                <code>{qrCodeUrl}</code>
                              </div>
                            )}
                          </div>
                          <div className="pc-qr-amount">
                            {(() => {
                              const pkg = packages.find((p) => p.id === selectedPackageId);
                              return pkg ? `${pkg.points.toLocaleString()} ${t('pc.pointsUnit')}` : '';
                            })()}
                          </div>
                          <div className="pc-qr-hint">{t('pc.payScanHint')}</div>
                          <button
                            type="button"
                            className="pc-copy-btn"
                            style={{ marginTop: 8 }}
                            onClick={() => {
                              setQrCodeUrl(null);
                              setCurrentOrderId(null);
                            }}
                          >
                            {t('pc.rechargeAnother')}
                          </button>
                        </div>
                      ) : (
                        <>
                          {rechargeResult && (
                            <div className={`pc-recharge-result pc-recharge-result-${rechargeResult.success ? 'success' : 'error'}`}>
                              {rechargeResult.message}
                            </div>
                          )}
                          <button
                            type="button"
                            className="pc-recharge-submit"
                            disabled={rechargeLoading || !selectedPackageId}
                            onClick={async () => {
                              if (!user || !selectedPackageId) return;
                              setRechargeLoading(true);
                              setRechargeResult(null);
                              setQrCodeUrl(null);
                              setCurrentOrderId(null);
                              try {
                                const order = await createRechargeOrder(selectedPackageId, selectedPayment);
                                setCurrentOrderId(order.orderId);
                                const qrUrl = order.qrCode || order.codeUrl || order.qrImageUrl
                                  ? `/api/points/recharge/qr-image?orderId=${encodeURIComponent(order.orderId)}`
                                  : null;
                                if (qrUrl) {
                                  setQrCodeUrl(qrUrl);
                                } else {
                                  setRechargeResult({ success: true, message: t('pc.orderCreatedSuccess') });
                                }
                              } catch (err) {
                                setRechargeResult({ success: false, message: err instanceof Error ? err.message : t('pc.rechargeFailed') });
                              } finally {
                                setRechargeLoading(false);
                              }
                            }}
                          >
                            {rechargeLoading ? t('common.loading') : (() => {
                              const pkg = packages.find((p) => p.id === selectedPackageId);
                              return pkg
                                ? `${t('pc.rechargeNow')} ${pkg.points.toLocaleString()} ${t('pc.pointsUnit')} ${(pkg.priceCny / 100).toFixed(0)}元`
                                : t('pc.rechargeNow');
                            })()}
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {rechargeSubTab === 'card' && (
                    <div className="pc-recharge-card">
                      <div className="pc-recharge-section-title">{t('pc.cardKeyExchange')}</div>
                      <p className="pc-card-hint">{t('pc.cardKeyHint')}</p>
                      <div className="pc-card-input-wrap">
                        <input
                          type="text"
                          className="pc-card-input"
                          placeholder={t('pc.cardKeyPlaceholder')}
                          value={cardKey}
                          onChange={(e) => setCardKey(e.target.value.trim())}
                        />
                      </div>
                      {cardResult && (
                        <div className={`pc-recharge-result pc-recharge-result-${cardResult.success ? 'success' : 'error'}`}>
                          {cardResult.success && cardResult.points !== undefined
                            ? `${cardResult.message} +${cardResult.points.toLocaleString()} ${t('pc.pointsUnit')}`
                            : cardResult.message}
                        </div>
                      )}
                      <button
                        type="button"
                        className="pc-recharge-submit"
                        disabled={cardLoading || cardKey.trim() === ''}
                        onClick={async () => {
                          setCardLoading(true);
                          setCardResult(null);
                          try {
                            const result = await redeemCardKey(cardKey.trim());
                            setCardResult({ success: true, message: result.message, points: result.points });
                            setCardKey('');
                            void refreshPointsData();
                          } catch (err) {
                            setCardResult({ success: false, message: err instanceof Error ? err.message : t('pc.cardRedeemFailed') });
                          } finally {
                            setCardLoading(false);
                          }
                        }}
                      >
                        {cardLoading ? t('common.loading') : t('pc.redeemCardKey')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'invite' && (
              <div className="pc-section">
                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.inviteDetails')}</h3>
                  <div className="pc-summary-row">
                    <div className="pc-stat">
                      <span className="pc-stat-label">{t('pc.inviteCode')}</span>
                      <code className="pc-code pc-code-lg">{inviteCode}</code>
                      <button type="button" className="pc-copy-btn" onClick={handleCopy} style={{ marginTop: 8 }}>
                        {copySuccess ? t('pc.copySuccess') : t('pc.copy')}
                      </button>
                    </div>
                    <div className="pc-stat pc-stat-centered">
                      <span className="pc-stat-label">{t('pc.inviteCount')}</span>
                      <span className="pc-stat-value">{inviteCount}</span>
                    </div>
                  </div>
                </div>

                <div className="pc-card">
                  <h3 className="pc-card-title">{t('pc.inviteDetails')}</h3>
                  {inviteLoading ? (
                    <div className="pc-empty">{t('common.loading')}</div>
                  ) : referrals.length === 0 ? (
                    <div className="pc-empty">{t('pc.noRecords')}</div>
                  ) : (
                    <div className="pc-tx-list">
                      {referrals.map((referral) => (
                        <div key={referral.id} className="pc-tx-item">
                          <Icon name="user" size={14} className="tx-amount-positive" />
                          <div className="pc-tx-info">
                            <span className="pc-tx-desc">{referral.inviteeName}</span>
                            <span className="pc-tx-time">{formatTime(referral.createdAt)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
