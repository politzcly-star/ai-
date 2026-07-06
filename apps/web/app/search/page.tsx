'use client';

import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { globalSearch, type SearchResponse, type SearchResult, getRecentSearches, addRecentSearch } from '../../src/api/search';
import { useT } from '../../src/i18n';
import styles from './search.module.css';

type CategoryType = 'all' | 'projects' | 'templates' | 'skills' | 'artifacts';

function getIconForType(type: string): string {
  switch (type) {
    case 'project': return '📁';
    case 'template': return '📋';
    case 'skill': return '⚡';
    case 'artifact': return '🎨';
    default: return '📄';
  }
}

function SearchContent({ fallback }: { fallback: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<CategoryType>('all');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    getRecentSearches().then(setRecentSearches);
  }, []);

  const performSearch = useCallback(async (searchQuery: string, category?: CategoryType) => {
    if (!searchQuery.trim()) {
      setResults(null);
      return;
    }

    setLoading(true);
    try {
      const types = category && category !== 'all' ? [category] : undefined;
      const response = await globalSearch(searchQuery, { types, limit: 50 });
      setResults(response);

      if (searchQuery.trim()) {
        await addRecentSearch(searchQuery.trim());
        const updated = await getRecentSearches();
        setRecentSearches(updated);
      }

      const params = new URLSearchParams();
      params.set('q', searchQuery);
      if (category && category !== 'all') {
        params.set('type', category);
      }
      router.push(`/search?${params.toString()}`, { scroll: false });
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (initialQuery) {
      performSearch(initialQuery, activeTab);
    }
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setQuery(inputValue);
    performSearch(inputValue, activeTab);
  };

  const handleTabChange = (tab: CategoryType) => {
    setActiveTab(tab);
    if (query) {
      performSearch(query, tab);
    }
  };

  const handleRecentClick = (term: string) => {
    setInputValue(term);
    setQuery(term);
    performSearch(term, activeTab);
  };

  const handleResultClick = (item: SearchResult) => {
    switch (item.type) {
      case 'project':
        router.push(`/project/${item.id}`);
        break;
      case 'template':
        router.push('/projects?tab=templates');
        break;
      case 'skill':
        router.push('/projects?tab=skills');
        break;
      case 'artifact':
        router.push(`/project/${item.id}`);
        break;
    }
  };

  const renderResults = () => {
    if (!results) return null;

    const { results: r, total } = results;

    const tabs: { id: CategoryType; label: string; count: number }[] = [
      { id: 'all', label: t('search.all') || 'All', count: total.projects + total.templates + total.skills + total.artifacts },
      { id: 'projects', label: t('search.projects') || 'Projects', count: total.projects },
      { id: 'templates', label: t('search.templates') || 'Templates', count: total.templates },
      { id: 'skills', label: t('search.skills') || 'Skills', count: total.skills },
      { id: 'artifacts', label: t('search.artifacts') || 'Artifacts', count: total.artifacts },
    ];

    const displayTabs = activeTab === 'all'
      ? tabs
      : tabs.filter(tab => tab.id === activeTab);

    const allItems = activeTab === 'all'
      ? [...r.projects, ...r.templates, ...r.skills, ...r.artifacts]
      : activeTab === 'projects' ? r.projects
      : activeTab === 'templates' ? r.templates
      : activeTab === 'skills' ? r.skills
      : r.artifacts;

    const hasResults = displayTabs.some(tab => tab.id === 'all' || tab.count > 0);

    if (!hasResults && !loading) {
      return (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>🔍</div>
          <h2 className={styles.emptyTitle}>{t('search.noResults') || 'No results found'}</h2>
          <p className={styles.emptyHint}>
            {t('search.noResultsHint') || 'Try different keywords or browse categories'}
          </p>
        </div>
      );
    }

    return (
      <div className={styles.results}>
        {displayTabs.map((tab) => {
          const items = tab.id === 'all' ? allItems : [];
          if (tab.id !== 'all' && activeTab !== tab.id) return null;
          if (!loading && (tab.id === 'all' ? allItems : activeTab === 'projects' ? r.projects : activeTab === 'templates' ? r.templates : activeTab === 'skills' ? r.skills : r.artifacts).length === 0) return null;

          const tabItems = tab.id === 'all' ? allItems
            : activeTab === 'projects' ? r.projects
            : activeTab === 'templates' ? r.templates
            : activeTab === 'skills' ? r.skills
            : r.artifacts;

          return (
            <section key={tab.id} className={styles.section}>
              <h2 className={styles.sectionTitle}>
                {tab.label}
                <span className={styles.sectionCount}>{tab.count}</span>
              </h2>
              <div className={styles.itemList}>
                {tabItems.map((item) => (
                  <button
                    key={`${item.type}-${item.id}`}
                    className={styles.item}
                    onClick={() => handleResultClick(item)}
                  >
                    <span className={styles.itemIcon}>
                      {getIconForType(item.type)}
                    </span>
                    <div className={styles.itemContent}>
                      <div className={styles.itemTitle}>{item.name}</div>
                      {item.description && (
                        <div className={styles.itemDescription}>{item.description}</div>
                      )}
                      {item.category && (
                        <div className={styles.itemCategory}>{item.category}</div>
                      )}
                    </div>
                    <span className={styles.itemType}>{item.type}</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <header className={styles.header}>
        <h1 className={styles.title}>{t('search.searchPageTitle') || 'Search'}</h1>

        <form onSubmit={handleSearch} className={styles.searchForm}>
          <div className={styles.inputWrapper}>
            <span className={styles.searchIcon}>🔍</span>
            <input
              type="text"
              className={styles.searchInput}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={t('search.placeholder') || 'Search projects, templates, skills...'}
              autoFocus
            />
          </div>
          <button type="submit" className={styles.searchButton}>
            {t('common.search') || 'Search'}
          </button>
        </form>

        {recentSearches.length > 0 && !query && (
          <div className={styles.recentSearches}>
            <h3 className={styles.recentTitle}>{t('search.recentSearches') || 'Recent Searches'}</h3>
            <div className={styles.recentList}>
              {recentSearches.map((term) => (
                <button
                  key={term}
                  className={styles.recentItem}
                  onClick={() => handleRecentClick(term)}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        <nav className={styles.tabs}>
          {(['all', 'projects', 'templates', 'skills', 'artifacts'] as CategoryType[]).map((tab) => (
            <button
              key={tab}
              className={`${styles.tab} ${activeTab === tab ? styles.tabActive : ''}`}
              onClick={() => handleTabChange(tab)}
            >
              {t(`search.${tab}`) || tab}
            </button>
          ))}
        </nav>
      </header>

      <main className={styles.main}>
        {loading ? (
          <div className={styles.loading}>
            <div className={styles.loadingSpinner} />
            <span>{t('common.loading') || 'Loading...'}</span>
          </div>
        ) : (
          renderResults()
        )}
      </main>
    </>
  );
}

export default function SearchPage() {
  return (
    <div className={styles.container}>
      <Suspense fallback={null}>
        <SearchContent fallback={null} />
      </Suspense>
    </div>
  );
}
