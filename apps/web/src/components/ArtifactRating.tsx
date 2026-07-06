import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import { getArtifactRating, rateArtifact, type ArtifactRating } from '../api/artifacts';

export interface ArtifactRatingProps {
  artifactId: string;
  currentRating?: number;
  onRated?: (rating: ArtifactRating) => void;
  compact?: boolean;
  inline?: boolean;
}

export function ArtifactRating({
  artifactId,
  currentRating: initialRating,
  onRated,
  compact = false,
  inline = false,
}: ArtifactRatingProps) {
  const t = useT();
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [feedback, setFeedback] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchRating = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getArtifactRating(artifactId);
      if ('rating' in result && result.rating !== null) {
        setRating(result.rating.rating);
        setFeedback(result.rating.feedback || '');
        setSubmitted(true);
        onRated?.(result.rating);
      }
    } catch (err) {
      console.error('[ArtifactRating] Failed to fetch rating:', err);
    } finally {
      setLoading(false);
    }
  }, [artifactId, onRated]);

  useEffect(() => {
    if (initialRating !== undefined) {
      setRating(initialRating);
      setSubmitted(true);
      setLoading(false);
    } else {
      void fetchRating();
    }
  }, [initialRating, fetchRating]);

  const handleRate = (value: number) => {
    setRating(value);
    setHoverRating(0);
  };

  const handleSubmit = async () => {
    if (rating === 0) return;

    setSubmitting(true);
    try {
      const result = await rateArtifact(artifactId, rating, feedback.trim() || undefined);
      setSubmitted(true);
      onRated?.(result.rating);
    } catch (err) {
      console.error('[ArtifactRating] Failed to submit rating:', err);
      alert(t('rating.submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className={`artifact-rating ${compact ? 'compact' : ''} loading`}>{t('common.loading')}</div>;
  }

  if (submitted && !inline) {
    return (
      <div className={`artifact-rating ${compact ? 'compact' : ''} submitted`}>
        <div className="rating-submitted-badge">
          <Icon name="star" size={16} />
          <span>{t('rating.submitted', { rating })}</span>
        </div>
        {feedback && (
          <div className="rating-submitted-feedback">
            <p>{feedback}</p>
            <button
              type="button"
              className="rating-edit-btn"
              onClick={() => setSubmitted(false)}
            >
              {t('rating.edit')}
            </button>
          </div>
        )}
      </div>
    );
  }

  const displayRating = hoverRating || rating;

  return (
    <div className={`artifact-rating ${compact ? 'compact' : ''} ${inline ? 'inline' : ''}`}>
      <div className="rating-header">
        <span className="rating-label">{t('rating.rateThis')}</span>
        <div
          className="star-row"
          role="radiogroup"
          aria-label={t('rating.stars')}
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              className={`star-btn ${displayRating >= value ? 'active' : ''}`}
              onClick={() => handleRate(value)}
              onMouseEnter={() => setHoverRating(value)}
              onMouseLeave={() => setHoverRating(0)}
              aria-label={`${value} ${t('rating.star')}`}
              title={`${value} ${t('rating.star')}`}
            >
              <Icon name="star" size={compact ? 18 : 24} />
            </button>
          ))}
        </div>
        <span className="rating-value">
          {rating > 0 ? t('rating.selected', { rating }) : ''}
        </span>
      </div>

      {!compact && (
        <div className="rating-feedback-section">
          <textarea
            className="rating-feedback"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder={t('rating.feedbackPlaceholder')}
            rows={3}
            maxLength={1000}
          />
        </div>
      )}

      <div className="rating-actions">
        <button
          type="button"
          className="rating-submit-btn"
          onClick={handleSubmit}
          disabled={submitting || rating === 0}
        >
          {submitting ? t('common.loading') : t('rating.submit')}
        </button>
      </div>
    </div>
  );
}

// Inline rating display for version list items
export interface InlineRatingDisplayProps {
  rating?: number;
  count?: number;
  onClick?: () => void;
}

export function InlineRatingDisplay({ rating, count, onClick }: InlineRatingDisplayProps) {
  const t = useT();

  if (!rating && !count) {
    return null;
  }

  return (
    <button
      type="button"
      className="inline-rating-display"
      onClick={onClick}
      title={t('rating.viewRating')}
    >
      <Icon name="star" size={14} />
      <span>{rating || 0}</span>
      {count !== undefined && count > 0 && (
        <span className="rating-count">({count})</span>
      )}
    </button>
  );
}
