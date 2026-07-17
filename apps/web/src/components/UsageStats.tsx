import { useCallback, useState } from 'react';
import { useT } from '../i18n';
import type { Dict } from '../i18n/types';
import { useUsage } from '../state/usage';
import { Icon } from './Icon';

const ACTION_TYPE_LABELS: Record<string, keyof Dict> = {
  images_generate: 'quota.action.images',
  videos_generate: 'quota.action.videos',
  exports_generate: 'quota.action.exports',
  projects_generate: 'quota.action.projects',
};

interface UsageStatsProps {
  onOpenRecharge: () => void;
}

export function UsageStats({ onOpenRecharge }: UsageStatsProps) {
  const t = useT();
  const { summary, loading, error, refresh } = useUsage();
  const [activeTab, setActiveTab] = useState<'monthly' | 'allTime'>('monthly');

  const handleRefresh = useCallback(async () => {
    await refresh();
  }, [refresh]);

  if (loading && !summary) {
    return (
      <div className="usage-stats loading">
        <div className="loading-state">{t('common.loading')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="usage-stats error">
        <p>{error}</p>
        <button type="button" className="ghost" onClick={handleRefresh}>
          {t('common.retry')}
        </button>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  const thisMonthEntries = Object.entries(summary.thisMonth) as unknown as Array<
    [string, { used: number; total: number }]
  >;
  const actionEntries = Object.entries(summary.allTime.actionCounts);

  const maxUsed = Math.max(...thisMonthEntries.map(([, v]) => v.used), 1);

  return (
    <div className="usage-stats">
      <div className="usage-stats-tabs">
        <button
          type="button"
          className={`tab-btn${activeTab === 'monthly' ? ' active' : ''}`}
          onClick={() => setActiveTab('monthly')}
        >
          {t('quota.thisMonth')}
        </button>
        <button
          type="button"
          className={`tab-btn${activeTab === 'allTime' ? ' active' : ''}`}
          onClick={() => setActiveTab('allTime')}
        >
          {t('quota.allTime')}
        </button>
      </div>

      {activeTab === 'monthly' ? (
        <div className="usage-stats-monthly">
          <div className="usage-chart">
            {thisMonthEntries.map(([type, data]) => {
              const percentage = data.total > 0 ? (data.used / data.total) * 100 : 0;
              const barHeight = (data.used / maxUsed) * 100;
              const isExceeded = data.used >= data.total;

              return (
                <div key={type} className="usage-chart-item">
                  <div className="usage-chart-label">{t(`quota.${type}`)}</div>
                  <div className="usage-chart-bar-container">
                    <div
                      className={`usage-chart-bar${isExceeded ? ' exceeded' : ''}`}
                      style={{ height: `${Math.max(barHeight, 4)}%` }}
                    />
                  </div>
                  <div className="usage-chart-value">
                    {data.used}/{data.total}
                  </div>
                  <div className="usage-chart-percentage">
                    {percentage.toFixed(0)}%
                  </div>
                </div>
              );
            })}
          </div>
          <div className="usage-summary-grid">
            {thisMonthEntries.map(([type, data]) => {
              const percentage = data.total > 0 ? (data.used / data.total) * 100 : 0;
              const remaining = data.total - data.used;
              const isWarning = percentage >= 80 && percentage < 100;
              const isExceeded = remaining <= 0;

              return (
                <div
                  key={type}
                  className={`usage-summary-item${isExceeded ? ' exceeded' : ''}${isWarning ? ' warning' : ''}`}
                >
                  <span className="usage-summary-label">{t(`quota.${type}`)}</span>
                  <span className="usage-summary-value">
                    {remaining} {t('quota.remaining')}
                  </span>
                  <div className="usage-summary-bar">
                    <div
                      className="usage-summary-bar-fill"
                      style={{ width: `${Math.min(percentage, 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="usage-stats-alltime">
          <div className="alltime-summary">
            <div className="alltime-total">
              <span className="alltime-total-label">{t('quota.totalPoints')}</span>
              <span className="alltime-total-value">
                {summary.allTime.totalPoints.toLocaleString()}
              </span>
            </div>
          </div>
          <div className="action-breakdown">
            <h4>{t('quota.actionBreakdown')}</h4>
            <ul className="action-list">
              {actionEntries.length === 0 ? (
                <li className="muted">{t('quota.noHistory')}</li>
              ) : (
                actionEntries.map(([action, count]) => (
                  <li key={action} className="action-item">
                    <span className="action-label">
                      {ACTION_TYPE_LABELS[action] ? t(ACTION_TYPE_LABELS[action]) : action}
                    </span>
                    <span className="action-count">{count}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}

      <div className="usage-stats-footer">
        <button type="button" className="ghost" onClick={handleRefresh} disabled={loading}>
          <Icon name="refresh" size={14} />
          {t('common.refresh')}
        </button>
        <button type="button" className="primary" onClick={onOpenRecharge}>
          {t('quota.upgrade')}
        </button>
      </div>
    </div>
  );
}
