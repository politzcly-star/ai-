'use client';

import { useEffect, useState } from 'react';
import { listTestimonials, listCompanyLogos, type Testimonial, type CompanyLogo } from '../api/testimonials';
import { useT } from '../i18n';

interface Props {
  className?: string;
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="testimonial-stars" aria-label={`${rating} stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          className={`testimonial-star ${star <= rating ? 'filled' : 'empty'}`}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill={star <= rating ? '#f59e0b' : 'none'}
          stroke="#f59e0b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  );
}

function TestimonialCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <li className="testimonial-card">
      <div className="testimonial-quote-mark" aria-hidden="true">"</div>
      <blockquote className="testimonial-quote">
        {testimonial.quote}
      </blockquote>
      {testimonial.rating && <StarRating rating={testimonial.rating} />}
      <div className="testimonial-author">
        {testimonial.authorAvatarUrl ? (
          <img
            className="testimonial-avatar"
            src={testimonial.authorAvatarUrl}
            alt={testimonial.authorName}
            loading="lazy"
          />
        ) : (
          <div className="testimonial-avatar-placeholder">
            {testimonial.authorName.charAt(0)}
          </div>
        )}
        <div className="testimonial-author-info">
          <span className="testimonial-author-name">{testimonial.authorName}</span>
          {(testimonial.authorTitle || testimonial.authorCompany) && (
            <span className="testimonial-author-meta">
              {testimonial.authorTitle}
              {testimonial.authorTitle && testimonial.authorCompany && ' · '}
              {testimonial.authorCompany}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

function CompanyLogoItem({ logo }: { logo: CompanyLogo }) {
  const content = (
    <div className="testimonial-logo-item">
      {logo.logoUrl.endsWith('.svg') ? (
        <img src={logo.logoUrl} alt={logo.companyName} loading="lazy" />
      ) : (
        <span className="testimonial-logo-text">{logo.companyName}</span>
      )}
    </div>
  );

  if (logo.websiteUrl) {
    return (
      <a
        href={logo.websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="testimonial-logo-link"
      >
        {content}
      </a>
    );
  }

  return content;
}

export function TestimonialSection({ className }: Props) {
  const t = useT();
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [logos, setLogos] = useState<CompanyLogo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([listTestimonials(), listCompanyLogos()])
      .then(([testimonialRes, logosRes]) => {
        setTestimonials(testimonialRes.testimonials);
        setLogos(logosRes.logos);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <section className={`testimonial-section ${className ?? ''}`.trim()}>
        <div className="testimonial-container">
          <div className="testimonial-header">
            <h2 className="testimonial-title">{t('testimonial.title') || '用户怎么说'}</h2>
            <p className="testimonial-subtitle">{t('testimonial.subtitle') || '来自真实用户的反馈'}</p>
          </div>
          <div className="testimonial-loading">
            <div className="testimonial-spinner" />
          </div>
        </div>
      </section>
    );
  }

  if (testimonials.length === 0 && logos.length === 0) {
    return null;
  }

  return (
    <section className={`testimonial-section ${className ?? ''}`.trim()}>
      <div className="testimonial-container">
        {logos.length > 0 && (
          <div className="testimonial-trusted-by">
            <span className="testimonial-trusted-by-label">
              {t('testimonial.trustedBy') || '他们都在用'}
            </span>
            <div className="testimonial-logos">
              {logos.map((logo) => (
                <CompanyLogoItem key={logo.id} logo={logo} />
              ))}
            </div>
          </div>
        )}

        {testimonials.length > 0 && (
          <>
            <div className="testimonial-header">
              <h2 className="testimonial-title">
                {t('testimonial.title') || '用户怎么说'}
              </h2>
              <p className="testimonial-subtitle">
                {t('testimonial.subtitle') || '来自真实用户的反馈'}
              </p>
            </div>
            <ul className="testimonial-grid">
              {testimonials.map((testimonial) => (
                <TestimonialCard key={testimonial.id} testimonial={testimonial} />
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
