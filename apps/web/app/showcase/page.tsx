'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { listShowcase, type ShowcaseSubmission } from '../../src/api/showcase';
import { ShowcaseSubmitDialog } from '../../src/components/ShowcaseSubmitDialog';
import { HomeHeader, HomeFooter } from '../../src/components/HomeLayout';
import { useAuth } from '../../src/state/auth';
import { listProjects } from '../../src/state/projects';
import type { Project } from '../../src/types';
import styles from './showcase.module.css';

const CATEGORIES = [
  { id: 'all', label: '全部作品', icon: '🎨' },
  { id: 'landing', label: '落地页', icon: '🌐' },
  { id: 'poster', label: '海报', icon: '📄' },
  { id: 'ppt', label: 'PPT', icon: '📊' },
  { id: 'logo', label: 'Logo', icon: '✨' },
  { id: 'social', label: '社交媒体', icon: '📱' },
];

export default function ShowcasePage() {
  const router = useRouter();
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<ShowcaseSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [lightboxImage, setLightboxImage] = useState<ShowcaseSubmission | null>(null);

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

  const handleImageClick = (e: React.MouseEvent, submission: ShowcaseSubmission) => {
    e.stopPropagation();
    setLightboxImage(submission);
  };

  const closeLightbox = () => {
    setLightboxImage(null);
  };

  const filteredSubmissions = activeCategory === 'all' 
    ? submissions 
    : submissions.filter(s => s.category === activeCategory);

  const totalWorks = submissions.length;
  const totalAuthors = new Set(submissions.map(s => s.userId)).size;

  return (
    <div className="home-shell">
      <HomeHeader currentPath="/showcase" />

      <main className={styles.main}>
        <div className={styles.heroSection}>
          <div className={styles.heroBadge}>
            <span className={styles.heroBadgeIcon}>🏆</span>
            <span>社区作品展示</span>
          </div>
          <h1 className={styles.title}>社区作品墙</h1>
          <div className={styles.heroActions}>
            <button className={styles.submitButton} onClick={handleOpenSubmit}>
              <span>✨</span>
              投稿作品
            </button>
            <button className={styles.browseButton} onClick={() => document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' })}>
              <span>👀</span>
              浏览作品
            </button>
          </div>
        </div>

        <div className={styles.statsSection}>
          <div className={styles.statItem}>
            <span className={styles.statNumber}>{totalWorks}</span>
            <span className={styles.statLabel}>精选作品</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statNumber}>{totalAuthors}</span>
            <span className={styles.statLabel}>创作者</span>
          </div>
          <div className={styles.statItem}>
            <span className={styles.statNumber}>124+</span>
            <span className={styles.statLabel}>设计技能</span>
          </div>
        </div>

        <div className={styles.filterSection} id="gallery">
          <div className={styles.filterTabs}>
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                className={`${styles.filterTab} ${activeCategory === cat.id ? styles.active : ''}`}
                onClick={() => setActiveCategory(cat.id)}
              >
                <span>{cat.icon}</span>
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>
          {loading ? (
            <div className={styles.loading}>
              <div className={styles.loadingSpinner} />
              <span>加载中...</span>
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className={styles.empty}>
              <div className={styles.emptyIcon}>🏆</div>
              <h2 className={styles.emptyTitle}>还没有作品</h2>
              <p className={styles.emptyText}>成为第一个投稿的用户，分享你的创意作品</p>
              <button className={styles.submitButton} onClick={handleOpenSubmit}>
                <span>✨</span>
                立即投稿
              </button>
            </div>
          ) : (
            <ul className={styles.galleryGrid}>
              {filteredSubmissions.map((submission) => (
                <li 
                  key={submission.id} 
                  className={styles.card}
                  onClick={() => handleCardClick(submission)}
                >
                  <div className={styles.cardImage}>
                    {submission.imageUrl ? (
                      <>
                        <img src={submission.imageUrl} alt={submission.title} />
                        <div className={styles.cardOverlay}>
                          <button 
                            className={styles.viewButton}
                            onClick={(e) => handleImageClick(e, submission)}
                          >
                            预览大图
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className={styles.cardPlaceholder}>
                        <span className={styles.cardPlaceholderIcon}>🎨</span>
                      </div>
                    )}
                  </div>
                  <div className={styles.cardBody}>
                    <h3 className={styles.cardTitle}>{submission.title}</h3>
                    <p className={styles.cardDescription}>{submission.description}</p>
                    <div className={styles.cardMeta}>
                      <div className={styles.cardAuthor}>
                        <div className={styles.cardAvatar}>
                          {submission.userName?.charAt(0) || 'U'}
                        </div>
                        <span>{submission.userName}</span>
                      </div>
                      <div className={styles.cardTags}>
                        <span className={styles.cardTag}>
                          {CATEGORIES.find(c => c.id === submission.category)?.label || '其他'}
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <ShowcaseSubmitDialog
          open={showSubmitDialog}
          projects={projects}
          onClose={() => setShowSubmitDialog(false)}
          onSuccess={handleSubmitSuccess}
        />

        {lightboxImage && (
          <div className={styles.lightbox} onClick={closeLightbox}>
            <div className={styles.lightboxBackdrop} />
            <div className={styles.lightboxContent} onClick={e => e.stopPropagation()}>
              <img 
                src={lightboxImage.imageUrl ?? ''}
                alt={lightboxImage.title}
                className={styles.lightboxImage}
              />
              <button className={styles.lightboxClose} onClick={closeLightbox}>✕</button>
              <div className={styles.lightboxInfo}>
                <div className={styles.lightboxTitle}>{lightboxImage.title}</div>
                <div className={styles.lightboxAuthor}>by {lightboxImage.userName}</div>
              </div>
            </div>
          </div>
        )}
      </main>

      <HomeFooter />
    </div>
  );
}
