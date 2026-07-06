'use client';

import { useCallback, useMemo, useState } from 'react';
import type { ProjectTemplate } from '@taolong/contracts';
import { useT } from '../i18n';

interface Props {
  templates: ProjectTemplate[];
  loading?: boolean;
  className?: string;
}

type SortOption = 'newest' | 'oldest' | 'alphabetical';

const DEFAULT_PREVIEW_FILE_COUNT = 3;

function TemplateCard({
  template,
  onUse,
  onPreview,
}: {
  template: ProjectTemplate;
  onUse: () => void;
  onPreview: () => void;
}) {
  const t = useT();
  const previewFiles = template.files.slice(0, DEFAULT_PREVIEW_FILE_COUNT);

  return (
    <div className="template-card">
      <div
        className="template-card-thumb"
        onClick={onPreview}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onPreview();
        }}
      >
        {previewFiles.length > 0 ? (
          <div className="template-card-files">
            {previewFiles.map((file, i) => (
              <div key={i} className="template-card-file">
                <span className="template-card-file-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="14" height="14">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14,2 14,8 20,8" />
                  </svg>
                </span>
                <span className="template-card-file-name">{file.name}</span>
              </div>
            ))}
            {template.files.length > DEFAULT_PREVIEW_FILE_COUNT && (
              <span className="template-card-more-files">
                +{template.files.length - DEFAULT_PREVIEW_FILE_COUNT} {t('template.moreFiles')}
              </span>
            )}
          </div>
        ) : (
          <div className="template-card-thumb-placeholder">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="28" height="28">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14,2 14,8 20,8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10,9 9,9 8,9" />
            </svg>
          </div>
        )}
      </div>
      <div className="template-card-meta">
        <div className="template-card-title-row">
          <h3 className="template-card-title">{template.name}</h3>
          <span className="template-card-file-count">
            {template.files.length} {template.files.length === 1 ? t('template.file') : t('template.files')}
          </span>
        </div>
        {template.description ? (
          <p className="template-card-desc">{template.description}</p>
        ) : null}
        <div className="template-card-actions">
          <button
            type="button"
            className="template-card-use-btn"
            onClick={onUse}
          >
            {t('template.useTemplate')}
          </button>
          <button
            type="button"
            className="template-card-preview-btn"
            onClick={onPreview}
          >
            {t('template.preview')}
          </button>
        </div>
      </div>
    </div>
  );
}

function TemplateSkeletonCard() {
  return (
    <div className="template-card template-card-skeleton" aria-hidden="true">
      <div className="template-card-thumb" />
      <div className="template-card-meta">
        <div className="template-skeleton-line template-skeleton-medium" />
        <div className="template-skeleton-line template-skeleton-short" />
        <div className="template-skeleton-line template-skeleton-full" />
      </div>
    </div>
  );
}

function TemplateDetailModal({
  template,
  onClose,
  onUse,
}: {
  template: ProjectTemplate;
  onClose: () => void;
  onUse: () => void;
}) {
  const t = useT();

  return (
    <div
      className="template-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="template-modal">
        <div className="template-modal-header">
          <h2 className="template-modal-title">{template.name}</h2>
          <button
            type="button"
            className="template-modal-close"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="template-modal-body">
          <div className="template-modal-files">
            <h3 className="template-modal-section-title">{t('template.includedFiles')}</h3>
            <div className="template-modal-file-list">
              {template.files.map((file, i) => (
                <div key={i} className="template-modal-file">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14,2 14,8 20,8" />
                  </svg>
                  <span>{file.name}</span>
                </div>
              ))}
            </div>
          </div>

          {template.description && (
            <div className="template-modal-desc-section">
              <h3 className="template-modal-section-title">{t('template.description')}</h3>
              <p className="template-modal-desc">{template.description}</p>
            </div>
          )}

          <div className="template-modal-meta">
            <span className="template-modal-meta-item">
              {template.files.length} {template.files.length === 1 ? t('template.file') : t('template.files')}
            </span>
            <span className="template-modal-meta-item">
              {t('template.created')}: {new Date(template.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        <div className="template-modal-footer">
          <button
            type="button"
            className="template-modal-use-btn primary"
            onClick={onUse}
          >
            {t('template.useTemplateCreateProject')}
          </button>
          <button
            type="button"
            className="template-modal-cancel-btn"
            onClick={onClose}
          >
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ hasSearch }: { hasSearch: boolean }) {
  const t = useT();
  return (
    <div className="template-empty">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14,2 14,8 20,8" />
      </svg>
      <h3 className="template-empty-title">
        {hasSearch ? t('template.noMatchTitle') : t('template.emptyTitle')}
      </h3>
      <p className="template-empty-desc">
        {hasSearch ? t('template.noMatchDesc') : t('template.emptyDesc')}
      </p>
    </div>
  );
}

export function TemplateGallery({ templates, loading = false, className }: Props) {
  const t = useT();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('newest');
  const [previewTemplate, setPreviewTemplate] = useState<ProjectTemplate | null>(null);
  const [showAllOpen, setShowAllOpen] = useState(false);

  const handleUseTemplate = useCallback((template: ProjectTemplate) => {
    const event = new CustomEvent('taolong:use-template', {
      detail: { template },
    });
    window.dispatchEvent(event);
  }, []);

  const sortedAndFiltered = useMemo(() => {
    const q = search.toLowerCase().trim();
    let items = templates;

    if (q) {
      items = items.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          (t.description ?? '').toLowerCase().includes(q),
      );
    }

    switch (sort) {
      case 'newest':
        return [...items].sort((a, b) => b.createdAt - a.createdAt);
      case 'oldest':
        return [...items].sort((a, b) => a.createdAt - b.createdAt);
      case 'alphabetical':
        return [...items].sort((a, b) => a.name.localeCompare(b.name));
      default:
        return items;
    }
  }, [templates, search, sort]);

  const featured = useMemo(
    () => sortedAndFiltered.slice(0, 6),
    [sortedAndFiltered],
  );

  const renderCard = (template: ProjectTemplate) => (
    <TemplateCard
      key={template.id}
      template={template}
      onUse={() => handleUseTemplate(template)}
      onPreview={() => setPreviewTemplate(template)}
    />
  );

  return (
    <section className={`template-gallery${className ? ' ' + className : ''}`}>
      <div className="template-gallery-header">
        <h2 className="template-gallery-title">{t('template.galleryTitle')}</h2>
        <p className="template-gallery-sub">
          {templates.length} {t('template.count')}
        </p>
      </div>

      <div className="template-gallery-toolbar">
        <div className="template-gallery-search-wrap">
          <svg className="template-gallery-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            className="template-gallery-search"
            placeholder={t('template.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="template-gallery-sort">
          <select
            className="template-gallery-sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortOption)}
          >
            <option value="newest">{t('template.sortNewest')}</option>
            <option value="oldest">{t('template.sortOldest')}</option>
            <option value="alphabetical">{t('template.sortAlphabetical')}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="template-gallery-grid">
          <TemplateSkeletonCard />
          <TemplateSkeletonCard />
          <TemplateSkeletonCard />
          <TemplateSkeletonCard />
          <TemplateSkeletonCard />
          <TemplateSkeletonCard />
        </div>
      ) : null}

      {!loading && sortedAndFiltered.length === 0 ? (
        <EmptyState hasSearch={search.trim().length > 0} />
      ) : null}

      {!loading && sortedAndFiltered.length > 0 ? (
        <>
          {search.trim() ? (
            <>
              <div className="template-gallery-grid">
                {sortedAndFiltered.map(renderCard)}
              </div>
              {sortedAndFiltered.length > 6 && (
                <p className="template-gallery-count">
                  {t('template.showingCount', { count: sortedAndFiltered.length })}
                </p>
              )}
            </>
          ) : (
            <>
              <div className="template-gallery-grid">
                {featured.map(renderCard)}
              </div>
              {templates.length > 6 && (
                <button
                  type="button"
                  className="home-cta home-cta-secondary template-gallery-cta"
                  onClick={() => setShowAllOpen(true)}
                >
                  {t('template.viewAll', { count: templates.length })}
                </button>
              )}
            </>
          )}
        </>
      ) : null}

      {previewTemplate && (
        <TemplateDetailModal
          template={previewTemplate}
          onClose={() => setPreviewTemplate(null)}
          onUse={() => {
            handleUseTemplate(previewTemplate);
            setPreviewTemplate(null);
          }}
        />
      )}

      {showAllOpen && (
        <div
          className="template-all-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAllOpen(false);
          }}
        >
          <div className="template-all-dialog">
            <div className="template-all-header">
              <h2 className="template-all-title">
                {t('template.allTemplates', { count: templates.length })}
              </h2>
              <button
                type="button"
                className="template-all-close"
                onClick={() => setShowAllOpen(false)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="template-gallery-toolbar">
              <div className="template-gallery-search-wrap">
                <svg className="template-gallery-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  type="search"
                  className="template-gallery-search"
                  placeholder={t('template.searchPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="template-gallery-sort">
                <select
                  className="template-gallery-sort-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortOption)}
                >
                  <option value="newest">{t('template.sortNewest')}</option>
                  <option value="oldest">{t('template.sortOldest')}</option>
                  <option value="alphabetical">{t('template.sortAlphabetical')}</option>
                </select>
              </div>
            </div>
            {sortedAndFiltered.length > 0 ? (
              <div className="template-gallery-grid">
                {sortedAndFiltered.map(renderCard)}
              </div>
            ) : (
              <EmptyState hasSearch={search.trim().length > 0} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
