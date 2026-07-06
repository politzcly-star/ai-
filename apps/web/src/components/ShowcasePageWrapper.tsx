'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { listShowcase, type ShowcaseSubmission } from '../api/showcase';
import { useT } from '../i18n';
import { ShowcaseSubmitDialog } from './ShowcaseSubmitDialog';
import { useAuth } from '../state/auth';
import { listProjects } from '../state/projects';
import type { Project } from '../types';
import { Icon } from './Icon';

export function ShowcasePageWrapper() {
  const t = useT();
  const router = useRouter();
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<ShowcaseSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listShowcase(50, 0);
      setSubmissions(response.submissions);
    } catch (err) {
      console.error('Failed to load showcase:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProjects = useCallback(async () => {
    const list = await listProjects();
    setProjects(list);
  }, []);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  useEffect(() => {
    if (showSubmitDialog) {
      loadProjects();
    }
  }, [showSubmitDialog, loadProjects]);

  const handleOpenSubmit = () => {
    if (!user) {
      router.push('/projects?login=true');
      return;
    }
    loadProjects().then(() => setShowSubmitDialog(true));
  };

  const handleSubmitSuccess = () => {
    loadSubmissions();
  };

  const handleCardClick = (submission: ShowcaseSubmission) => {
    router.push(`/projects/${encodeURIComponent(submission.projectId)}`);
  };

  const handleBack = () => {
    router.push('/projects');
  };

  return (
    <div className="showcase-page">
      <header className="showcase-page-header">
        <button className="showcase-page-back" onClick={handleBack}>
          <Icon name="arrow-left" size={16} />
          {t('common.back')}
        </button>
        <h1 className="showcase-page-title">{t('showcase.title')}</h1>
        <p className="showcase-page-subtitle">{t('showcase.subtitle')}</p>
        <button className="primary" onClick={handleOpenSubmit}>
          {t('showcase.submitYourWork')}
        </button>
      </header>

      <main className="showcase-page-main">
        {loading ? (
          <div className="showcase-page-loading">
            <div className="showcase-page-spinner" />
          </div>
        ) : submissions.length === 0 ? (
          <div className="showcase-page-empty">
            <div className="showcase-page-empty-icon">🏆</div>
            <h2 className="showcase-page-empty-title">{t('showcase.emptyTitle')}</h2>
            <p className="showcase-page-empty-text">{t('showcase.emptyText')}</p>
            <button className="primary" onClick={handleOpenSubmit}>
              {t('showcase.beFirst')}
            </button>
          </div>
        ) : (
          <ul className="showcase-page-grid">
            {submissions.map((submission) => (
              <li key={submission.id} className="showcase-card">
                <button
                  className="showcase-card-button"
                  onClick={() => handleCardClick(submission)}
                >
                  <div className="showcase-card-image">
                    {submission.imageUrl ? (
                      <img src={submission.imageUrl} alt={submission.title} />
                    ) : (
                      <div className="showcase-card-placeholder">
                        <span className="showcase-card-placeholder-icon">🎨</span>
                      </div>
                    )}
                  </div>
                  <div className="showcase-card-body">
                    <h3 className="showcase-card-title">{submission.title}</h3>
                    <p className="showcase-card-description">{submission.description}</p>
                    <div className="showcase-card-meta">
                      <span className="showcase-card-author">{submission.userName}</span>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      <ShowcaseSubmitDialog
        open={showSubmitDialog}
        projects={projects}
        onClose={() => setShowSubmitDialog(false)}
        onSuccess={handleSubmitSuccess}
      />
    </div>
  );
}
