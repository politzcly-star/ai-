'use client';

import { useEffect, useMemo, useState } from 'react';
import { isLoggedIn } from '../api/auth';
import { listShowcase, type ShowcaseSubmission } from '../api/showcase';

interface Props {
  className?: string;
  fetchRemote?: boolean;
}

interface CarouselItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  fallbackImageUrl: string;
  href?: string;
  author?: string;
}

const FALLBACK_ITEMS: ReadonlyArray<CarouselItem> = [
  {
    id: 'entry-view',
    title: '项目入口',
    description: '把需求、风格和输出类型放在同一个起点。',
    imageUrl: '/home/showcase-entry-view.png',
    fallbackImageUrl: '/home/showcase-entry-view.png',
  },
  {
    id: 'preview-iframe',
    title: '实时预览',
    description: '生成后直接看效果，继续追问或细调。',
    imageUrl: '/home/showcase-preview-iframe.png',
    fallbackImageUrl: '/home/showcase-preview-iframe.png',
  },
  {
    id: 'magazine-deck',
    title: '杂志风 PPT',
    description: '演示稿、发布会、分享材料都能快速起稿。',
    imageUrl: '/home/showcase-magazine-deck.png',
    fallbackImageUrl: '/home/showcase-magazine-deck.png',
  },
  {
    id: 'mobile-app',
    title: '移动端原型',
    description: '从一句话生成可展示的 App 页面。',
    imageUrl: '/home/showcase-mobile-app.png',
    fallbackImageUrl: '/home/showcase-mobile-app.png',
  },
];

function toCarouselItem(submission: ShowcaseSubmission, index: number): CarouselItem {
  const fallback = FALLBACK_ITEMS[index % FALLBACK_ITEMS.length] ?? FALLBACK_ITEMS[0]!;
  return {
    id: submission.id,
    title: submission.title || fallback.title,
    description: submission.description || fallback.description,
    imageUrl: submission.imageUrl || fallback.imageUrl,
    fallbackImageUrl: fallback.imageUrl,
    href: `/projects/${encodeURIComponent(submission.projectId)}`,
    author: submission.userName,
  };
}

export function ShowcaseSection({ className, fetchRemote = true }: Props) {
  const [submissions, setSubmissions] = useState<ShowcaseSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!fetchRemote || !isLoggedIn()) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    listShowcase(8, 0)
      .then((res) => {
        if (cancelled) return;
        setSubmissions(res.submissions);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchRemote]);

  const items = useMemo(
    () => (submissions.length > 0 ? submissions.map(toCarouselItem) : [...FALLBACK_ITEMS]),
    [submissions],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % items.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [items.length]);

  const move = (delta: number) => {
    setActiveIndex((current) => (current + delta + items.length) % items.length);
  };

  if (loading) {
    return (
      <section className={`home-showcase ${className ?? ''}`.trim()}>
        <div className="home-showcase-loading">
          <div className="home-showcase-spinner" />
        </div>
      </section>
    );
  }

  return (
    <section className={`home-showcase ${className ?? ''}`.trim()} aria-label="作品轮播">
      <div className="home-showcase-carousel">
        <button
          type="button"
          className="home-showcase-control home-showcase-control-prev"
          onClick={() => move(-1)}
          aria-label="上一张作品"
        >
          <span aria-hidden="true">‹</span>
        </button>
        <div className="home-showcase-viewport">
          <ul
            className="home-showcase-track"
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {items.map((item) => {
              const media = (
                <>
                  <div className="home-showcase-card-image">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      onError={(event) => {
                        const img = event.currentTarget;
                        if (!img.src.endsWith(item.fallbackImageUrl)) img.src = item.fallbackImageUrl;
                      }}
                    />
                  </div>
                  <div className="home-showcase-card-body">
                    <h3 className="home-showcase-card-title">{item.title}</h3>
                    <p className="home-showcase-card-desc">{item.description}</p>
                    {item.author ? <span className="home-showcase-card-author">{item.author}</span> : null}
                  </div>
                </>
              );

              return (
                <li className="home-showcase-slide" key={item.id}>
                  {item.href ? (
                    <a href={item.href} className="home-showcase-card home-showcase-card-link">
                      {media}
                    </a>
                  ) : (
                    <div className="home-showcase-card">{media}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <button
          type="button"
          className="home-showcase-control home-showcase-control-next"
          onClick={() => move(1)}
          aria-label="下一张作品"
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <div className="home-showcase-dots" aria-label="作品轮播分页">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={`home-showcase-dot${index === activeIndex ? ' active' : ''}`}
            onClick={() => setActiveIndex(index)}
            aria-label={`查看第 ${index + 1} 张作品`}
            aria-current={index === activeIndex ? 'true' : undefined}
          />
        ))}
      </div>
    </section>
  );
}
