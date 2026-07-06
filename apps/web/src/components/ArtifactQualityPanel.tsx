import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import { QualityRadarChart, type QualityScore } from './QualityRadarChart';

interface Props {
  artifactId: string;
  className?: string;
  onClose?: () => void;
}

export function ArtifactQualityPanel({ artifactId, className, onClose }: Props) {
  const t = useT();
  const [score, setScore] = useState<QualityScore | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedDimensions, setExpandedDimensions] = useState<Set<string>>(new Set());

  const fetchScore = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const endpoint = isRefresh
        ? `/api/artifacts/${artifactId}/quality-score/refresh`
        : `/api/artifacts/${artifactId}/quality-score`;

      const resp = await fetch(endpoint, {
        method: isRefresh ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        throw new Error(data.error?.message || `Failed to fetch quality score (${resp.status})`);
      }

      const data = await resp.json();
      setScore(data.score);
    } catch (err) {
      console.error('[ArtifactQualityPanel] Failed to fetch quality score:', err);
      setError(err instanceof Error ? err.message : 'Failed to load quality score');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [artifactId]);

  useEffect(() => {
    void fetchScore();
  }, [fetchScore]);

  const handleRefresh = () => {
    void fetchScore(true);
  };

  const toggleDimension = (dim: string) => {
    setExpandedDimensions(prev => {
      const next = new Set(prev);
      if (next.has(dim)) {
        next.delete(dim);
      } else {
        next.add(dim);
      }
      return next;
    });
  };

  const getScoreLevel = (scoreValue: number): string => {
    if (scoreValue >= 80) return 'high';
    if (scoreValue >= 60) return 'medium';
    return 'low';
  };

  const dimensionKeys = ['visual', 'structure', 'responsiveness', 'performance', 'accessibility'];

  if (loading) {
    return (
      <div className={`artifact-quality-panel loading ${className ?? ''}`}>
        <div className="quality-loading">
          <div className="quality-loading-spinner" />
          <span>{t('quality.analyzing')}</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`artifact-quality-panel error ${className ?? ''}`}>
        <div className="quality-error">
          <Icon name="alert-circle" size={20} />
          <span>{error}</span>
          <button type="button" className="quality-retry-btn" onClick={() => void fetchScore()}>
            {t('common.retry')}
          </button>
        </div>
      </div>
    );
  }

  if (!score) {
    return null;
  }

  return (
    <div className={`artifact-quality-panel ${className ?? ''}`}>
      <div className="quality-header">
        <div className="quality-title-row">
          <Icon name="chart-radar" size={18} />
          <span className="quality-title">{t('quality.analysis')}</span>
        </div>
        <div className="quality-header-actions">
          {onClose && (
            <button
              type="button"
              className="quality-close-btn"
              onClick={onClose}
              title={t('common.close')}
            >
              <Icon name="x" size={16} />
            </button>
          )}
          <button
            type="button"
            className={`quality-refresh-btn ${refreshing ? 'refreshing' : ''}`}
            onClick={handleRefresh}
            disabled={refreshing}
            title={t('quality.refresh')}
          >
            <Icon name="refresh" size={16} className={refreshing ? 'spin' : ''} />
          </button>
          <span
            className={`quality-overall-score ${getScoreLevel(score.overall)}`}
            title={t('quality.overall')}
          >
            {score.overall}
          </span>
        </div>
      </div>

      <div className="quality-content">
        <QualityRadarChart score={score} />

        <div className="quality-breakdown">
          <h4 className="quality-breakdown-title">{t('quality.dimensions')}</h4>

          {dimensionKeys.map(dim => {
            const data = score.breakdown[dim as keyof typeof score.breakdown];
            const isExpanded = expandedDimensions.has(dim);
            const hasIssues = data.issues && data.issues.length > 0;

            return (
              <div key={dim} className={`quality-dimension ${getScoreLevel(data.score)}`}>
                <button
                  type="button"
                  className="quality-dim-header"
                  onClick={() => hasIssues && toggleDimension(dim)}
                  disabled={!hasIssues}
                >
                  <div className="quality-dim-info">
                    <span className={`quality-dim-indicator ${getScoreLevel(data.score)}`} />
                    <span className="quality-dim-name">
                      {t(`quality.${dim}` as keyof typeof import('../i18n/types').Dict)}
                    </span>
                  </div>
                  <div className="quality-dim-actions">
                    <span className={`quality-dim-score ${getScoreLevel(data.score)}`}>
                      {data.score}
                    </span>
                    {hasIssues && (
                      <>
                        <Icon
                          name={isExpanded ? 'chevron-up' : 'chevron-down'}
                          size={14}
                          className="quality-dim-chevron"
                        />
                      </>
                    )}
                  </div>
                </button>

                {hasIssues && isExpanded && (
                  <ul className="quality-dim-issues">
                    {data.issues.map((issue, i) => (
                      <li key={i} className="quality-issue">
                        <Icon name="alert-triangle" size={12} />
                        <span>{issue}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
