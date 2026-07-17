'use client';

import { useState, useCallback } from 'react';
import { useT } from '../i18n';
import type { Dict } from '../i18n/types';

export interface Template {
  id: string;
  name: string;
  thumbnail: string;
  category: string;
  categoryKey?: keyof Dict;
}

interface TemplateCardProps {
  template: Template;
  onUse: (template: Template) => void;
  onPreview: (template: Template) => void;
}

export function TemplateCard({ template, onUse, onPreview }: TemplateCardProps) {
  const t = useT();
  const [hovered, setHovered] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const handleUse = useCallback(() => {
    onUse(template);
  }, [template, onUse]);

  const handlePreview = useCallback(() => {
    onPreview(template);
  }, [template, onPreview]);

  const categoryLabel = template.categoryKey ? t(template.categoryKey) : template.category;

  return (
    <div
      className={`template-card ${hovered ? 'is-hovered' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="template-card-preview" role="button" tabIndex={0} onClick={handlePreview}>
        {!imageLoaded && !imageError && (
          <div className="template-card-skeleton" />
        )}
        {imageError ? (
          <div className="template-card-placeholder">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </div>
        ) : (
          <img
            src={template.thumbnail}
            alt={template.name}
            loading="lazy"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageError(true)}
            style={{ opacity: imageLoaded ? 1 : 0 }}
          />
        )}
        {hovered && (
          <div className="template-card-overlay">
            <span className="template-card-preview-btn">{t('template.previewLarge')}</span>
          </div>
        )}
      </div>

      <div className="template-card-meta">
        <div className="template-card-header">
          <h3 className="template-card-name">{template.name}</h3>
          <span className="template-card-category">{categoryLabel}</span>
        </div>
        <button
          type="button"
          className="primary template-card-use"
          onClick={handleUse}
        >
          {t('template.useTemplate')}
        </button>
      </div>
    </div>
  );
}

export function TemplateCardSkeleton() {
  return (
    <div className="template-card skeleton">
      <div className="template-card-preview">
        <div className="template-card-skeleton skeleton-shimmer" />
      </div>
      <div className="template-card-meta">
        <div className="template-card-header">
          <div className="template-card-skeleton-name skeleton-shimmer" />
          <div className="template-card-skeleton-category skeleton-shimmer" />
        </div>
        <div className="template-card-skeleton-btn skeleton-shimmer" />
      </div>
    </div>
  );
}
