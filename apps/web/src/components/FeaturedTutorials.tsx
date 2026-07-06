'use client';

import { useState, useEffect } from 'react';
import { TutorialCard, type TutorialCardProps } from './TutorialCard';

interface FeaturedTutorialsResponse {
  tutorials: TutorialCardProps[];
}

export function FeaturedTutorials() {
  const [tutorials, setTutorials] = useState<TutorialCardProps[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const response = await fetch('/api/tutorials/featured');
        if (response.ok) {
          const data: FeaturedTutorialsResponse = await response.json();
          setTutorials(data.tutorials);
        }
      } catch (err) {
        console.error('Failed to fetch featured tutorials:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchFeatured();
  }, []);

  if (loading) {
    return (
      <section className="featured-tutorials">
        <h2 className="section-title">帮助与教程</h2>
        <div className="featured-tutorials-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="featured-tutorial-skeleton">
              <div className="skeleton-thumb" />
              <div className="skeleton-content">
                <div className="skeleton-title" />
                <div className="skeleton-desc" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (tutorials.length === 0) {
    return null;
  }

  return (
    <section className="featured-tutorials">
      <div className="section-header">
        <h2 className="section-title">帮助与教程</h2>
      </div>
      <div className="featured-tutorials-grid">
        {tutorials.slice(0, 3).map((tutorial) => (
          <TutorialCard
            key={tutorial.id}
            id={tutorial.id}
            title={tutorial.title}
            description={tutorial.description}
            thumbnailUrl={tutorial.thumbnailUrl}
            duration={tutorial.duration}
            category={tutorial.category}
          />
        ))}
      </div>
    </section>
  );
}
