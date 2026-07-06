'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useT } from '../i18n';
import { OnboardingGuide } from './OnboardingGuide';
import { isOnboardingCompleted } from './OnboardingGuide';
import type { Dict } from '../i18n/types';
import { DEFAULT_FAQ_CATEGORIES } from './FAQAccordion';

interface HelpCenterProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FilteredFAQItem {
  id: string;
  question: string;
  answer: string;
  categoryTitle: string;
}

export function HelpCenter({ isOpen, onClose }: HelpCenterProps) {
  const t = useT('help' as keyof Dict);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce search input (300ms)
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchQuery]);

  // Filter FAQ items based on search query
  const filteredFAQs = useMemo((): FilteredFAQItem[] => {
    if (!debouncedQuery.trim()) return [];

    const query = debouncedQuery.toLowerCase();
    const results: FilteredFAQItem[] = [];

    for (const category of DEFAULT_FAQ_CATEGORIES) {
      const categoryTitle = t(category.titleKey as keyof Dict) || category.titleKey;
      for (const item of category.items) {
        const question = t(item.questionKey as keyof Dict) || item.questionKey;
        const answer = t(item.answerKey as keyof Dict) || item.answerKey;
        if (
          question.toLowerCase().includes(query) ||
          answer.toLowerCase().includes(query)
        ) {
          results.push({
            id: item.id,
            question,
            answer,
            categoryTitle,
          });
        }
      }
    }
    return results;
  }, [debouncedQuery, t]);

  // Highlight matching text
  const highlightText = (text: string, query: string) => {
    if (!query.trim()) return text;
    const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <mark key={i} className="help-center-highlight">{part}</mark>
      ) : (
        part
      )
    );
  };

  const handleOpenFAQ = useCallback(() => {
    window.location.href = '/faq';
  }, []);

  const clearSearch = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setExpandedId(null);
    searchInputRef.current?.focus();
  };

  if (!isOpen) return null;

  return (
    <div className="help-center-backdrop" onClick={onClose}>
      <div
        className="help-center"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-center-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="help-center-header">
          <h2 id="help-center-title" className="help-center-title">{t('title' as keyof Dict)}</h2>
          <button
            type="button"
            className="help-center-close"
            onClick={onClose}
            aria-label={t('close' as keyof Dict) || 'Close'}
          >
            ✕
          </button>
        </header>

        {/* Search Bar */}
        <div className="help-center-search">
          <div className="help-center-search-wrapper">
            <svg
              className="help-center-search-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              className="help-center-search-input"
              placeholder={t('searchPlaceholder' as keyof Dict)}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={t('searchLabel' as keyof Dict)}
            />
            {searchQuery && (
              <button
                type="button"
                className="help-center-search-clear"
                onClick={clearSearch}
                aria-label={t('clearSearch' as keyof Dict)}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
          {debouncedQuery && (
            <p className="help-center-search-results">
              {t('searchResults' as keyof Dict, { count: filteredFAQs.length })}
            </p>
          )}
        </div>

        {/* Search Results */}
        {debouncedQuery ? (
          <div className="help-center-content help-center-search-results-list">
            {filteredFAQs.length === 0 ? (
              <div className="help-center-empty">
                <p>{t('noResults' as keyof Dict)}</p>
                <p className="help-center-empty-hint">
                  {t('contactSupportHint' as keyof Dict)}
                </p>
              </div>
            ) : (
              filteredFAQs.map((faq) => (
                <div key={faq.id} className="help-center-faq-item">
                  <button
                    type="button"
                    className="help-center-faq-question"
                    onClick={() => setExpandedId(expandedId === faq.id ? null : faq.id)}
                    aria-expanded={expandedId === faq.id}
                  >
                    <span className="help-center-faq-category">{faq.categoryTitle}</span>
                    <span className="help-center-faq-question-text">
                      {highlightText(faq.question, debouncedQuery)}
                    </span>
                    <span className="help-center-faq-icon" aria-hidden>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points={expandedId === faq.id ? "6 15 12 9 18 15" : "6 9 12 15 18 9"} />
                      </svg>
                    </span>
                  </button>
                  {expandedId === faq.id && (
                    <div className="help-center-faq-answer">
                      {highlightText(faq.answer, debouncedQuery)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            <div className="help-center-content">
              <button type="button" className="help-center-item" onClick={onClose}>
                <span className="help-center-icon" aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </span>
                <span className="help-center-item-text">
                  <span className="help-center-item-title">{t('tourGuide' as keyof Dict)}</span>
                  <span className="help-center-item-desc">{t('tourGuideDesc' as keyof Dict)}</span>
                </span>
                <span className="help-center-arrow" aria-hidden>›</span>
              </button>

              <button type="button" className="help-center-item" onClick={handleOpenFAQ}>
                <span className="help-center-icon" aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                    <polyline points="10 9 9 9 8 9" />
                  </svg>
                </span>
                <span className="help-center-item-text">
                  <span className="help-center-item-title">{t('faq' as keyof Dict)}</span>
                  <span className="help-center-item-desc">{t('faqDesc' as keyof Dict)}</span>
                </span>
                <span className="help-center-arrow" aria-hidden>›</span>
              </button>

              <a href="/faq" className="help-center-item">
                <span className="help-center-icon" aria-hidden>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                </span>
                <span className="help-center-item-text">
                  <span className="help-center-item-title">{t('faqPage' as keyof Dict)}</span>
                  <span className="help-center-item-desc">{t('faqPageDesc' as keyof Dict)}</span>
                </span>
                <span className="help-center-arrow" aria-hidden>›</span>
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function useHelpCenter() {
  const t = useT();

  const handleHelpClick = useCallback(() => {
    // Check if onboarding has been completed
    if (!isOnboardingCompleted()) {
      // Could trigger onboarding here or show help center first
      // For now, just open help center
    }
  }, []);

  return { handleHelpClick };
}
