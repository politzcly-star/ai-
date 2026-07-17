// Global search modal (Cmd+K) that searches across projects, templates,
// skills, and actions. Follows the same Cmd+K keyboard shortcut pattern
// as QuickSwitcher.tsx but searches across all app resources.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n';
import { navigate } from '../router';
import type { Project, ProjectTemplate, SkillSummary } from '../types';

export interface GlobalSearchResult {
  id: string;
  type: 'project' | 'template' | 'skill' | 'action' | 'faq';
  title: string;
  subtitle?: string;
  icon?: string;
  category?: string;
  action: () => void;
}

interface Props {
  projects: Project[];
  templates: ProjectTemplate[];
  skills: SkillSummary[];
  onClose: () => void;
  onOpenSettings?: () => void;
}

interface Section {
  id: string;
  label: string;
  results: GlobalSearchResult[];
}

export function GlobalSearch({ projects, templates, skills, onClose, onOpenSettings }: Props) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Recent searches stored in localStorage
  const RECENT_KEY = 'globalSearch:recent';
  const [recentSearches, setRecentSearches] = useState<GlobalSearchResult[]>(() => {
    try {
      const stored = localStorage.getItem(RECENT_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const saveRecentSearch = useCallback((result: GlobalSearchResult) => {
    setRecentSearches((prev) => {
      const filtered = prev.filter((r) => r.id !== result.id || r.type !== result.type);
      const next = [result, ...filtered].slice(0, 5);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // localStorage unavailable
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      // localStorage unavailable
    }
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Build search results based on query
  const sections = useMemo((): Section[] => {
    const q = query.trim().toLowerCase();

    const scoreMatch = (text: string, lowerText: string = text.toLowerCase()): number => {
      if (!q) return 0;
      if (lowerText === q) return 1000;
      if (lowerText.startsWith(q)) return 500;
      if (lowerText.includes(q)) return 250;
      return 0;
    };

    const projectResults: GlobalSearchResult[] = projects
      .map((p) => ({
        id: p.id,
        type: 'project' as const,
        title: p.name,
        subtitle: p.updatedAt
          ? `${t('common.time')}: ${formatTime(p.updatedAt)}`
          : undefined,
        icon: '📁',
        action: () => {
          saveRecentSearch({ id: p.id, type: 'project', title: p.name, action: () => navigate({ kind: 'project', projectId: p.id, fileName: null }) });
          navigate({ kind: 'project', projectId: p.id, fileName: null });
        },
        score: scoreMatch(p.name),
      }))
      .filter((r) => r.score > 0 || !q)
      .sort((a, b) => b.score - a.score)
      .slice(0, q ? 8 : 4)
      .map((r) => ({ ...r, action: () => { saveRecentSearch(r); r.action(); } }));

    const templateResults: GlobalSearchResult[] = templates
      .map((tpl) => ({
        id: tpl.id,
        type: 'template' as const,
        title: tpl.name,
        subtitle: tpl.description,
        icon: '📋',
        action: () => {
          saveRecentSearch({ id: tpl.id, type: 'template', title: tpl.name, action: () => navigate({ kind: 'projects' }) });
          navigate({ kind: 'projects' });
        },
        score: Math.max(
          scoreMatch(tpl.name),
          scoreMatch(tpl.description ?? ''),
        ),
      }))
      .filter((r) => r.score > 0 || !q)
      .sort((a, b) => b.score - a.score)
      .slice(0, q ? 6 : 3)
      .map((r) => ({ ...r, action: () => { saveRecentSearch(r); r.action(); } }));

    const skillResults: GlobalSearchResult[] = skills
      .map((s) => ({
        id: s.id,
        type: 'skill' as const,
        title: s.name,
        subtitle: s.description,
        icon: '⚡',
        category: s.mode,
        action: () => {
          saveRecentSearch({ id: s.id, type: 'skill', title: s.name, action: () => navigate({ kind: 'projects' }) });
          navigate({ kind: 'projects' });
        },
        score: Math.max(
          scoreMatch(s.name),
          scoreMatch(s.description ?? ''),
        ),
      }))
      .filter((r) => r.score > 0 || !q)
      .sort((a, b) => b.score - a.score)
      .slice(0, q ? 6 : 3)
      .map((r) => ({ ...r, action: () => { saveRecentSearch(r); r.action(); } }));

    // Static actions
    const actionResults: GlobalSearchResult[] = [
      {
        id: 'action-settings',
        type: 'action' as const,
        title: t('settings.title'),
        subtitle: t('settings.subtitle'),
        icon: '⚙️',
        action: () => {
          saveRecentSearch({ id: 'action-settings', type: 'action', title: t('settings.title'), action: onOpenSettings ?? (() => navigate({ kind: 'projects' })) });
          onOpenSettings?.();
        },
        score: q ? scoreMatch(t('settings.title')) + scoreMatch(t('settings.subtitle')) : (100),
      },
      {
        id: 'action-new-project',
        type: 'action' as const,
        title: t('newproj.titlePrototype'),
        subtitle: t('newproj.titleLiveArtifact'),
        icon: '✨',
        action: () => {
          saveRecentSearch({ id: 'action-new-project', type: 'action', title: t('newproj.titlePrototype'), action: () => navigate({ kind: 'projects' }) });
          navigate({ kind: 'projects' });
        },
        score: q ? scoreMatch(t('newproj.titlePrototype')) + scoreMatch(t('newproj.titleLiveArtifact')) : (50),
      },
    ].filter((r) => r.score > 0 || !q);

    // FAQ items
    const faqResults: GlobalSearchResult[] = q ? [
      { id: 'faq-points', type: 'faq' as const, title: t('faq.pointsHowTitle'), icon: '❓', action: () => navigate({ kind: 'projects' }), score: scoreMatch(t('faq.pointsHowTitle')) },
      { id: 'faq-refund', type: 'faq' as const, title: t('faq.refundTitle'), icon: '❓', action: () => navigate({ kind: 'projects' }), score: scoreMatch(t('faq.refundTitle')) },
    ]
      .filter((r) => r.score > 0)
      .slice(0, 3)
      .map((r) => ({ ...r, action: () => { saveRecentSearch(r); r.action(); } })) : [];

    const result: Section[] = [];

    // Show recent searches when no query
    if (!q && recentSearches.length > 0) {
      result.push({ id: 'recent', label: t('globalSearch.recent'), results: recentSearches });
    }

    if (projectResults.length > 0) {
      result.push({ id: 'projects', label: t('globalSearch.projects'), results: projectResults });
    }
    if (templateResults.length > 0) {
      result.push({ id: 'templates', label: t('globalSearch.templates'), results: templateResults });
    }
    if (skillResults.length > 0) {
      result.push({ id: 'skills', label: t('globalSearch.skills'), results: skillResults });
    }
    if (actionResults.length > 0) {
      result.push({ id: 'actions', label: t('globalSearch.actions'), results: actionResults });
    }
    if (faqResults.length > 0) {
      result.push({ id: 'faq', label: t('globalSearch.help'), results: faqResults });
    }

    return result;
  }, [query, projects, templates, skills, recentSearches, t, onOpenSettings, saveRecentSearch]);

  // Flatten for keyboard navigation
  const flatResults = useMemo(() => {
    const items: GlobalSearchResult[] = [];
    for (const section of sections) {
      items.push(...section.results);
    }
    return items;
  }, [sections]);

  // Reset cursor when results change
  useEffect(() => {
    setCursor(0);
  }, [query]);

  // Keep highlighted item in view
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLDivElement>(`[data-idx="${cursor}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') {
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatResults.length === 0) return;
      setCursor((c) => (c + 1) % flatResults.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatResults.length === 0) return;
      setCursor((c) => (c - 1 + flatResults.length) % flatResults.length);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const hit = flatResults[cursor];
      if (hit) hit.action();
      onClose();
    }
  }, [flatResults, cursor, onClose]);

  // Compute global index for cursor
  const getGlobalIndex = useCallback((sectionIdx: number, itemIdx: number): number => {
    let idx = 0;
    for (let i = 0; i < sectionIdx; i++) {
      idx += sections[i]?.results.length ?? 0;
    }
    return idx + itemIdx;
  }, [sections]);

  const hasQuery = query.trim().length > 0;
  const totalResults = flatResults.length;

  return (
    <div className="gs-overlay" onMouseDown={onClose} role="dialog" aria-modal="true" aria-label={t('globalSearch.title')}>
      <div className="gs-palette" onMouseDown={(e) => e.stopPropagation()}>
        <div className="gs-input-container">
          <span className="gs-search-icon" aria-hidden="true">🔍</span>
          <input
            ref={inputRef}
            className="gs-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('globalSearch.placeholder')}
            spellCheck={false}
            aria-label={t('globalSearch.placeholder')}
            autoComplete="off"
          />
          {hasQuery && (
            <span className="gs-result-count">{totalResults} {t('globalSearch.results')}</span>
          )}
        </div>

        <div className="gs-list" ref={listRef} role="listbox">
          {sections.length === 0 ? (
            <div className="gs-empty">
              <div className="gs-empty-icon">🔍</div>
              <div className="gs-empty-title">{t('globalSearch.noResults')}</div>
              <div className="gs-empty-hint">{t('globalSearch.noResultsHint')}</div>
            </div>
          ) : (
            sections.map((section, sectionIdx) => (
              <div key={section.id} className="gs-section">
                <div className="gs-section-header">
                  {section.label}
                  <span className="gs-section-count">{section.results.length}</span>
                </div>
                {section.results.map((result, itemIdx) => {
                  const globalIdx = getGlobalIndex(sectionIdx, itemIdx);
                  return (
                    <div
                      key={`${result.type}-${result.id}`}
                      data-idx={globalIdx}
                      role="option"
                      aria-selected={globalIdx === cursor}
                      className={`gs-result-item ${globalIdx === cursor ? 'gs-result-item-active' : ''}`}
                      onMouseEnter={() => setCursor(globalIdx)}
                      onClick={() => {
                        result.action();
                        onClose();
                      }}
                    >
                      <span className="gs-result-icon" aria-hidden="true">{result.icon || '📄'}</span>
                      <div className="gs-result-content">
                        <div className="gs-result-title">{result.title}</div>
                        {result.subtitle && (
                          <div className="gs-result-subtitle">{result.subtitle}</div>
                        )}
                      </div>
                      {result.category && (
                        <span className="gs-result-badge">{result.category}</span>
                      )}
                      <span className="gs-result-type">{t(`globalSearch.type.${result.type}`)}</span>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="gs-footer">
          {recentSearches.length > 0 && !hasQuery && (
            <button className="gs-footer-clear" onClick={clearRecentSearches}>
              {t('globalSearch.clearRecent')}
            </button>
          )}
          <span className="gs-footer-shortcuts">
            <span><kbd>↑</kbd><kbd>↓</kbd> {t('quickSwitcher.navigate')}</span>
            <span><kbd>↵</kbd> {t('quickSwitcher.open')}</span>
            <span><kbd>esc</kbd> {t('quickSwitcher.close')}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function formatTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
