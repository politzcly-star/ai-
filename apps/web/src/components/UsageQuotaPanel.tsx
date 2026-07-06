import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { getUsageQuotas, getUsageLogs, getUsageSummary, type QuotaInfo, type UsageLog, type UsageSummary } from '../api/usage';

// ---------- types ----------

interface Props {
  onRefresh?: () => void;
}

// ---------- component ----------

export function UsageQuotaPanel({ onRefresh }: Props) {
  const t = useT();

  const [quotas, setQuotas] = useState<QuotaInfo[]>([]);
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [logs, setLogs] = useState<UsageLog[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logFilter, setLogFilter] = useState<string>('all');

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quotasResp, summaryResp, logsResp] = await Promise.all([
        getUsageQuotas(),
        getUsageSummary(),
        getUsageLogs({ limit: 20, offset: 0 }),
      ]);
      setQuotas(quotasResp.quotas);
      setSummary({
        thisMonth: summaryResp.thisMonth,
        allTime: summaryResp.allTime,
      });
      setLogs(logsResp.logs);
      setLogsTotal(logsResp.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const loadMoreLogs = useCallback(async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const typeFilter = logFilter !== 'all' ? logFilter : undefined;
      const resp = await getUsageLogs({ limit: 20, offset: logs.length, type: typeFilter });
      setLogs((prev) => [...prev, ...resp.logs]);
      setLogsTotal(resp.total);
    } catch (err) {
      console.error('[UsageQuotaPanel] loadMoreLogs error', err);
    } finally {
      setLoadingMore(false);
    }
  }, [logs.length, loadingMore, logFilter]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  // Reload when filter changes
  useEffect(() => {
    setLoading(true);
    setLogs([]);
    const typeFilter = logFilter !== 'all' ? logFilter : undefined;
    void getUsageLogs({ limit: 20, offset: 0, type: typeFilter })
      .then((resp) => {
        setLogs(resp.logs);
        setLogsTotal(resp.total);
      })
      .catch((err) => console.error('[UsageQuotaPanel] filter change error', err))
      .finally(() => setLoading(false));
  }, [logFilter]);

  const handleRefresh = useCallback(async () => {
    await loadInitial();
    onRefresh?.();
  }, [loadInitial, onRefresh]);

  if (loading && quotas.length === 0) {
    return (
      <div className="quota-loading">
        <p className="muted">{t('common.loading')}</p>
      </div>
    );
  }

  if (error && quotas.length === 0) {
    return (
      <div className="quota-error">
        <p className="muted">{error}</p>
        <button type="button" className="ghost small" onClick={handleRefresh}>
          {t('common.retry')}
        </button>
      </div>
    );
  }

  // Find next reset date from quotas
  const nextReset = quotas.find((q) => q.resetAt)?.resetAt;

  return (
    <div className="quota-panel">
      {/* Quota overview cards */}
      <section className="quota-overview">
        <div className="quota-cards">
          {quotas.map((quota) => (
            <QuotaCard key={quota.type} quota={quota} />
          ))}
        </div>

        {/* Reset notice */}
        {nextReset && (
          <div className="quota-reset-notice">
            <span className="quota-reset-icon">&#8635;</span>
            <span>{t('usage.quotaResetsMonthly')}</span>
            <span className="quota-reset-date">{formatResetDate(nextReset)}</span>
          </div>
        )}
      </section>

      {/* Summary section */}
      {summary && (
        <section className="quota-summary">
          <h4>{t('usage.monthlySummary')}</h4>
          <div className="quota-summary-grid">
            <SummaryItem label={t('usage.projectsCreated')} value={summary.thisMonth.projectsCreated} />
            <SummaryItem label={t('usage.imagesGenerated')} value={summary.thisMonth.imagesGenerated} />
            <SummaryItem label={t('usage.videosGenerated')} value={summary.thisMonth.videosGenerated} />
            <SummaryItem label={t('usage.exports')} value={summary.thisMonth.exports} />
            <SummaryItem label={t('usage.pointsConsumed')} value={summary.thisMonth.pointsConsumed} isPoints />
          </div>
        </section>
      )}

      {/* Usage logs */}
      <section className="quota-logs">
        <div className="quota-logs-header">
          <h4>{t('usage.logs')}</h4>
          <div className="quota-logs-filters">
            <select
              className="quota-filter-select"
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              aria-label={t('usage.filterByType')}
            >
              <option value="all">{t('usage.filterAll')}</option>
              <option value="projects">{t('usage.actionProjects')}</option>
              <option value="images">{t('usage.actionImages')}</option>
              <option value="videos">{t('usage.actionVideos')}</option>
              <option value="exports">{t('usage.actionExports')}</option>
            </select>
            <button type="button" className="ghost small" onClick={handleRefresh} disabled={loading}>
              {t('common.refresh')}
            </button>
          </div>
        </div>

        {logs.length === 0 && !loading ? (
          <p className="muted">{t('usage.logsEmpty')}</p>
        ) : (
          <>
            <table className="quota-logs-table">
              <thead>
                <tr>
                  <th>{t('usage.logTime')}</th>
                  <th>{t('usage.logAction')}</th>
                  <th>{t('usage.logCost')}</th>
                  <th>{t('usage.logStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="quota-log-time">{formatLogTime(log.createdAt)}</td>
                    <td>{formatActionType(log.actionType, t)}</td>
                    <td className="quota-log-cost">
                      {log.cost > 0 ? `-${log.cost}` : '0'}
                    </td>
                    <td>
                      <span className={`quota-status-badge ${log.status}`}>
                        {log.status === 'success' ? t('usage.statusSuccess') : t('usage.statusFailed')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {logs.length < logsTotal && (
              <div className="quota-logs-more">
                <button
                  type="button"
                  className="ghost small"
                  onClick={loadMoreLogs}
                  disabled={loadingMore}
                >
                  {loadingMore ? t('common.loading') : t('usage.loadMore')}
                </button>
                <span className="muted small">
                  {t('usage.showingOf', { shown: logs.length, total: logsTotal })}
                </span>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

// ---------- sub-components ----------

function QuotaCard({ quota }: { quota: QuotaInfo }) {
  const t = useT();
  const used = quota.used;
  const total = quota.total;
  const percentage = total > 0 ? Math.min((used / total) * 100, 100) : 0;

  let colorClass = 'quota-ok';
  if (total > 0) {
    if (percentage >= 100) {
      colorClass = 'quota-exhausted';
    } else if (percentage >= 80) {
      colorClass = 'quota-warning';
    }
  }

  const label = getQuotaLabel(quota.type, t);
  const unit = getQuotaUnit(quota.type);

  return (
    <div className={`quota-card ${colorClass}`}>
      <div className="quota-card-header">
        <span className="quota-card-label">{label}</span>
        <span className="quota-card-value">
          {used.toLocaleString()} / {total.toLocaleString()} {unit}
        </span>
      </div>
      <div className="quota-progress-track">
        <div
          className="quota-progress-fill"
          style={{ width: `${percentage}%` }}
          role="progressbar"
          aria-valuenow={used}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label={`${label}: ${used} of ${total}`}
        />
      </div>
      {quota.remaining > 0 && (
        <span className="quota-card-remaining">
          {t('usage.remaining', { n: quota.remaining.toLocaleString() })}
        </span>
      )}
    </div>
  );
}

function SummaryItem({
  label,
  value,
  isPoints = false,
}: {
  label: string;
  value: number;
  isPoints?: boolean;
}) {
  return (
    <div className="quota-summary-item">
      <span className="quota-summary-value">
        {isPoints ? value.toLocaleString() : value}
      </span>
      <span className="quota-summary-label">{label}</span>
    </div>
  );
}

// ---------- helpers ----------

function getQuotaLabel(type: string, t: ReturnType<typeof useT>): string {
  switch (type) {
    case 'projects':
      return t('usage.projects');
    case 'images':
      return t('usage.images');
    case 'videos':
      return t('usage.videos');
    case 'exports':
      return t('usage.exports');
    default:
      return type;
  }
}

function getQuotaUnit(_type: string): string {
  return '';
}

function formatActionType(actionType: string, t: ReturnType<typeof useT>): string {
  switch (actionType) {
    case 'projects':
      return t('usage.actionProjects');
    case 'images':
      return t('usage.actionImages');
    case 'videos':
      return t('usage.actionVideos');
    case 'exports':
      return t('usage.actionExports');
    default:
      return actionType;
  }
}

function formatLogTime(epochMs: number): string {
  const date = new Date(epochMs);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatResetDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoString;
  }
}
