'use client';

import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { createShowcaseSubmission } from '../api/showcase';
import type { Project } from '../types';
import { useFocusTrap, useEscapeKey } from './AccessibilityHelpers';

interface Props {
  open: boolean;
  projects: Project[];
  onClose: () => void;
  onSuccess?: () => void;
}

export function ShowcaseSubmitDialog({ open, projects, onClose, onSuccess }: Props) {
  const t = useT();
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const focusTrapRef = useFocusTrap(open);
  useEscapeKey(onClose, open);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setSelectedProject(null);
      setTitle('');
      setDescription('');
      setImageUrl('');
      setError('');
      setSubmitting(false);
    }
  }, [open]);

  // Pre-fill title when project is selected
  useEffect(() => {
    if (selectedProject && !title) {
      setTitle(selectedProject.name);
    }
  }, [selectedProject, title]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) {
      setError(t('showcase.selectProject'));
      return;
    }
    if (!title.trim() || !description.trim()) {
      setError(t('showcase.fillRequired'));
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await createShowcaseSubmission({
        projectId: selectedProject.id,
        title: title.trim(),
        description: description.trim(),
        imageUrl: imageUrl.trim() || undefined,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('showcase.submitFailed'));
    } finally {
      setSubmitting(false);
    }
  }, [selectedProject, title, description, imageUrl, t, onSuccess, onClose]);

  if (!open) return null;

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog showcase-submit-dialog"
        ref={focusTrapRef}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="showcase-submit-title"
      >
        <div className="dialog-header">
          <h2 id="showcase-submit-title" className="dialog-title">{t('showcase.submitYourWork')}</h2>
          <button
            className="dialog-close"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="dialog-body">
            <div className="field">
              <label className="field-label">{t('showcase.selectProject')} *</label>
              <select
                className="field-input"
                value={selectedProject?.id ?? ''}
                onChange={(e) => {
                  const project = projects.find((p) => p.id === e.target.value);
                  setSelectedProject(project ?? null);
                }}
                required
              >
                <option value="">{t('showcase.selectProjectPlaceholder')}</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="field-label">{t('showcase.titleLabel')} *</label>
              <input
                type="text"
                className="field-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('showcase.titlePlaceholder')}
                maxLength={100}
                required
              />
            </div>

            <div className="field">
              <label className="field-label">{t('showcase.descriptionLabel')} *</label>
              <textarea
                className="field-input field-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('showcase.descriptionPlaceholder')}
                rows={4}
                maxLength={500}
                required
              />
              <span className="field-hint">{description.length}/500</span>
            </div>

            <div className="field">
              <label className="field-label">{t('showcase.imageUrl')}</label>
              <input
                type="url"
                className="field-input"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder={t('showcase.imageUrlPlaceholder')}
              />
              <span className="field-hint">{t('showcase.imageUrlHint')}</span>
            </div>

            {error && (
              <div className="dialog-error">{error}</div>
            )}
          </div>

          <div className="dialog-footer">
            <button type="button" className="ghost" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="primary" disabled={submitting}>
              {submitting ? t('common.loading') : t('showcase.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
