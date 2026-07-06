import { useState } from 'react';
import Link from 'next/link';

export interface TutorialCardProps {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  duration: number;
  category: string;
  featured?: boolean;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    getting_started: '入门',
    skills: '技能教程',
    design_systems: '设计系统',
    export_share: '导出分享',
    tips: '技巧提示',
  };
  return labels[category] ?? category;
}

export function TutorialCard({
  id,
  title,
  description,
  thumbnailUrl,
  duration,
  category,
  featured = false,
}: TutorialCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  if (featured) {
    return (
      <Link href={`/tutorials/${id}`} className="tutorial-card tutorial-card-featured">
        <div className="tutorial-card-thumb">
          {thumbnailUrl ? (
            <img src={thumbnailUrl} alt={title} className="tutorial-card-image" />
          ) : (
            <div className="tutorial-card-placeholder" />
          )}
          <div className="tutorial-card-overlay">
            <div className="tutorial-play-button tutorial-play-button-large">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          </div>
          <span className="tutorial-duration-badge">{formatDuration(duration)}</span>
        </div>
        <div className="tutorial-card-content">
          <span className="tutorial-category-badge">{getCategoryLabel(category)}</span>
          <h3 className="tutorial-card-title">{title}</h3>
          <p className="tutorial-card-desc">{description}</p>
          <button className="tutorial-watch-btn">
            <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
              <path d="M8 5v14l11-7z" />
            </svg>
            观看教程
          </button>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/tutorials/${id}`}
      className="tutorial-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="tutorial-card-thumb">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt={title} className="tutorial-card-image" />
        ) : (
          <div className="tutorial-card-placeholder" />
        )}
        <div className={`tutorial-card-overlay ${isHovered ? 'visible' : ''}`}>
          <div className="tutorial-play-button">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
        <span className="tutorial-duration-badge">{formatDuration(duration)}</span>
        <span className="tutorial-category-badge tutorial-category-small">{getCategoryLabel(category)}</span>
      </div>
      <div className="tutorial-card-content">
        <h4 className="tutorial-card-title">{title}</h4>
        <p className="tutorial-card-desc">{description}</p>
      </div>
    </Link>
  );
}
