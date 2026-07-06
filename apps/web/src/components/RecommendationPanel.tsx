import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { getRecommendations, type ScoredSkill, type ScoredDesignSystem } from '../api/recommendations';
import { Icon } from './Icon';

interface Props {
  query?: string;
  limit?: number;
  onUseSkill?: (skill: ScoredSkill) => void;
  onUseDesignSystem?: (ds: ScoredDesignSystem) => void;
  compact?: boolean;
}

interface TooltipState {
  skillId: string | null;
  dsId: string | null;
}

export function RecommendationPanel({
  query,
  limit = 5,
  onUseSkill,
  onUseDesignSystem,
  compact = false,
}: Props) {
  const t = useT();
  const [skills, setSkills] = useState<ScoredSkill[]>([]);
  const [designSystems, setDesignSystems] = useState<ScoredDesignSystem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState>({ skillId: null, dsId: null });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const result = await getRecommendations(query, limit);
        if (cancelled) return;
        setSkills(result.skills);
        setDesignSystems(result.designSystems);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load recommendations');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [query, limit]);

  const handleUseSkill = useCallback((skill: ScoredSkill) => {
    onUseSkill?.(skill);
  }, [onUseSkill]);

  const handleUseDesignSystem = useCallback((ds: ScoredDesignSystem) => {
    onUseDesignSystem?.(ds);
  }, [onUseDesignSystem]);

  const getReasonText = (reason: ScoredSkill['reason'], matchedKeywords: string[], isQuery: boolean) => {
    if (isQuery && matchedKeywords.length > 0) {
      return t('recommendations.forQuery', { keywords: matchedKeywords.slice(0, 3).join(', ') });
    }
    switch (reason) {
      case 'history':
        return t('recommendations.basedOnHistory');
      case 'query':
        return t('recommendations.forQuery', { keywords: matchedKeywords.slice(0, 3).join(', ') });
      default:
        return t('recommendations.basedOnHistory');
    }
  };

  if (loading) {
    return (
      <div className="recommendation-panel">
        <div className="recommendation-loading">
          <Icon name="spinner" size={16} />
          <span>{t('common.loading')}</span>
        </div>
      </div>
    );
  }

  if (error) {
    return null;
  }

  const isQuery = Boolean(query);

  return (
    <div className={`recommendation-panel ${compact ? 'recommendation-panel--compact' : ''}`}>
      {skills.length > 0 && (
        <section className="recommendation-section">
          <h3 className="recommendation-section-title">
            <Icon name="sparkles" size={16} />
            {t('recommendations.skillsTitle')}
          </h3>
          <div className="recommendation-cards">
            {skills.map((skill) => (
              <div
                key={skill.id}
                className="recommendation-card"
                onMouseEnter={() => setTooltip({ skillId: skill.id, dsId: null })}
                onMouseLeave={() => setTooltip({ skillId: null, dsId: null })}
              >
                <div className="recommendation-card-header">
                  <span className="recommendation-card-name">{skill.name}</span>
                  {tooltip.skillId === skill.id && (
                    <span className="recommendation-tooltip">
                      {getReasonText(skill.reason, skill.matchedKeywords, isQuery)}
                    </span>
                  )}
                </div>
                <p className="recommendation-card-description">
                  {skill.description.slice(0, compact ? 60 : 100)}
                  {skill.description.length > (compact ? 60 : 100) ? '...' : ''}
                </p>
                {skill.mode && (
                  <span className="recommendation-card-badge">{skill.mode}</span>
                )}
                <button
                  type="button"
                  className="recommendation-use-btn"
                  onClick={() => handleUseSkill(skill)}
                >
                  {t('recommendations.useIt')}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {designSystems.length > 0 && (
        <section className="recommendation-section">
          <h3 className="recommendation-section-title">
            <Icon name="grid" size={16} />
            {t('recommendations.designSystemsTitle')}
          </h3>
          <div className="recommendation-cards recommendation-cards--ds">
            {designSystems.map((ds) => (
              <div
                key={ds.id}
                className="recommendation-card recommendation-card--ds"
                onMouseEnter={() => setTooltip({ skillId: null, dsId: ds.id })}
                onMouseLeave={() => setTooltip({ skillId: null, dsId: null })}
              >
                <div className="recommendation-card-header">
                  <span className="recommendation-card-name">{ds.title}</span>
                  {tooltip.dsId === ds.id && (
                    <span className="recommendation-tooltip">
                      {getReasonText(ds.reason as ScoredSkill['reason'], ds.matchedKeywords, isQuery)}
                    </span>
                  )}
                </div>
                {ds.swatches && ds.swatches.length > 0 && (
                  <div className="recommendation-card-swatches">
                    {ds.swatches.slice(0, 4).map((color, i) => (
                      <span
                        key={i}
                        className="recommendation-swatch"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                )}
                <p className="recommendation-card-description">
                  {ds.summary.slice(0, compact ? 60 : 80)}
                  {ds.summary.length > (compact ? 60 : 80) ? '...' : ''}
                </p>
                {ds.category && (
                  <span className="recommendation-card-badge">{ds.category}</span>
                )}
                <button
                  type="button"
                  className="recommendation-use-btn"
                  onClick={() => handleUseDesignSystem(ds)}
                >
                  {t('recommendations.useIt')}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
