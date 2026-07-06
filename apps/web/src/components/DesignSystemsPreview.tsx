'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DesignSystemSummary } from '@taolong/contracts';
import { isLoggedIn } from '../api/auth';
import { getDSFavorites, getDSRecent, toggleDSFavorite } from '../api/design-systems-favorites';

interface Props {
  className?: string;
  fetchRemote?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  Starter: '起步',
  'AI & LLM': 'AI 与大模型',
  'Developer Tools': '开发者工具',
  'Productivity & SaaS': '效率与 SaaS',
  'Backend & Data': '后端与数据',
  'Design & Creative': '设计与创意',
  'Fintech & Crypto': '金融与加密',
  'E-Commerce & Retail': '电商与零售',
  'Media & Consumer': '媒体与消费',
  Automotive: '汽车',
  Uncategorized: '未分类',
};

function localizeCategory(c: string): string {
  return CATEGORY_LABELS[c] ?? c;
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; items: DesignSystemSummary[] }
  | { kind: 'error'; message: string };

type DsFilter = 'all' | 'favorites' | 'recent';

const CATEGORY_ORDER = [
  'Starter',
  'AI & LLM',
  'Developer Tools',
  'Productivity & SaaS',
  'Backend & Data',
  'Design & Creative',
  'Fintech & Crypto',
  'E-Commerce & Retail',
  'Media & Consumer',
  'Automotive',
];

const PUBLIC_DESIGN_SYSTEMS: DesignSystemSummary[] = [
  {
    id: 'public-brand-launch',
    title: '品牌发布',
    category: 'Design & Creative',
    summary: '适合新品首发、活动主视觉和社媒套图，强调清晰层级与统一色彩。',
    swatches: ['#fff7ed', '#fed7aa', '#111827', '#f97316'],
    surface: 'image',
    source: 'built-in',
  },
  {
    id: 'public-product-page',
    title: '产品官网',
    category: 'Productivity & SaaS',
    summary: '用于 SaaS、工具和服务介绍页，突出卖点、流程和行动入口。',
    swatches: ['#f8fafc', '#cbd5e1', '#0f172a', '#0ea5e9'],
    surface: 'web',
    source: 'built-in',
  },
  {
    id: 'public-data-report',
    title: '数据汇报',
    category: 'Backend & Data',
    summary: '面向经营看板、周报和复盘材料，让指标、洞察和建议更易读。',
    swatches: ['#f7fee7', '#d9f99d', '#1f2937', '#65a30d'],
    surface: 'web',
    source: 'built-in',
  },
  {
    id: 'public-mobile-prototype',
    title: '移动原型',
    category: 'Media & Consumer',
    summary: '适合 App 首页、引导页和活动页，快速生成可演示的移动端视觉。',
    swatches: ['#fdf2f8', '#fbcfe8', '#18181b', '#db2777'],
    surface: 'web',
    source: 'built-in',
  },
  {
    id: 'public-email-campaign',
    title: '营销邮件',
    category: 'E-Commerce & Retail',
    summary: '覆盖会员召回、优惠活动和新品推荐，保持邮件内容紧凑清晰。',
    swatches: ['#ecfeff', '#a5f3fc', '#164e63', '#0891b2'],
    surface: 'image',
    source: 'built-in',
  },
  {
    id: 'public-deck-story',
    title: '提案演示',
    category: 'Productivity & SaaS',
    summary: '把方案、路线图和关键结论整理成统一风格的演示稿页面。',
    swatches: ['#faf5ff', '#e9d5ff', '#27272a', '#7c3aed'],
    surface: 'image',
    source: 'built-in',
  },
];

function pickFeaturedOrAll(items: DesignSystemSummary[]): DesignSystemSummary[] {
  return items.slice(0, 6);
}

function StarIcon({ filled }: { filled: boolean }) {
  return filled ? (
    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

interface DsCardProps {
  ds: DesignSystemSummary;
  isFavorited: boolean;
  hideFavorite?: boolean;
  onToggleFavorite: (dsId: string, currentlyFavorited: boolean) => void;
  onHoverEnter: () => void;
  onHoverLeave: () => void;
}

function DsCard({ ds, isFavorited, hideFavorite = false, onToggleFavorite, onHoverEnter, onHoverLeave }: DsCardProps) {
  const handleFavoriteClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onToggleFavorite(ds.id, isFavorited);
    },
    [ds.id, isFavorited, onToggleFavorite],
  );

  return (
    <div
      className="home-ds-card"
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
    >
      <div className="home-ds-thumb">
        {ds.swatches && ds.swatches.length > 0 ? (
          <div className="home-ds-swatches">
            {ds.swatches.map((c, i) => (
              <span key={i} style={{ background: c }} title={c} />
            ))}
          </div>
        ) : (
          <div className="home-ds-thumb-placeholder">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="28" height="28">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
        )}
      </div>
      <div className="home-ds-meta">
        <div className="home-ds-title-row">
          <span className="home-ds-title">{ds.title}</span>
          <div className="home-ds-actions">
            <span className="home-ds-category">{localizeCategory(ds.category)}</span>
            {!hideFavorite ? (
              <button
                type="button"
                className={`home-ds-star${isFavorited ? ' home-ds-star--active' : ''}`}
                onClick={handleFavoriteClick}
                aria-label={isFavorited ? '取消收藏' : '添加收藏'}
                title={isFavorited ? '取消收藏' : '收藏'}
              >
                <StarIcon filled={isFavorited} />
              </button>
            ) : null}
          </div>
        </div>
        {ds.summary ? (
          <p className="home-ds-summary">{ds.summary}</p>
        ) : null}
      </div>
    </div>
  );
}

function DsSkeletonCard() {
  return (
    <div className="home-ds-card home-ds-card-skeleton" aria-hidden="true">
      <div className="home-ds-thumb" />
      <div className="home-ds-meta">
        <div className="home-ds-skeleton-line home-ds-skeleton-medium" />
        <div className="home-ds-skeleton-line home-ds-skeleton-short" />
      </div>
    </div>
  );
}

interface AllDsDialogProps {
  items: DesignSystemSummary[];
  favoriteIds: Set<string>;
  recentIds: string[];
  onClose: () => void;
  onToggleFavorite: (dsId: string, currentlyFavorited: boolean) => void;
}

function AllDsDialog({ items, favoriteIds, recentIds, onClose, onToggleFavorite }: AllDsDialogProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [filter, setFilter] = useState<DsFilter>('all');

  const categories = useMemo(() => {
    const cats = new Set<string>();
    for (const s of items) cats.add(s.category || 'Uncategorized');
    const ordered: string[] = [];
    for (const c of CATEGORY_ORDER) if (cats.has(c)) ordered.push(c);
    for (const c of [...cats].sort()) if (!ordered.includes(c)) ordered.push(c);
    return ['All', ...ordered];
  }, [items]);

  const filtered = useMemo(() => {
    let base = items;
    if (filter === 'favorites') {
      base = base.filter((s) => favoriteIds.has(s.id));
    } else if (filter === 'recent') {
      const recentSet = new Set(recentIds);
      base = base.filter((s) => recentSet.has(s.id));
      // sort by recency
      const idOrder = new Map(recentIds.map((id, idx) => [id, idx]));
      base = [...base].sort((a, b) => (idOrder.get(a.id) ?? Infinity) - (idOrder.get(b.id) ?? Infinity));
    }
    const q = search.toLowerCase();
    return base.filter((s) => {
      if (category !== 'All' && (s.category || 'Uncategorized') !== category) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        localizeCategory(s.category).toLowerCase().includes(q)
      );
    });
  }, [items, search, category, filter, favoriteIds, recentIds]);

  return (
    <div
      className="home-ds-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="home-ds-dialog">
        <div className="home-ds-dialog-header">
          <h2 className="home-ds-dialog-title">
            {items.length} 个设计系统
          </h2>
          <button
            type="button"
            className="home-ds-dialog-close"
            onClick={onClose}
            aria-label="关闭"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="home-ds-toolbar">
          <div className="home-ds-search-wrap">
            <svg className="home-ds-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              className="home-ds-search"
              placeholder="搜索设计系统…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>
          <div className="home-ds-filter-tabs">
            <button
              type="button"
              className={`home-ds-filter-tab${filter === 'all' ? ' active' : ''}`}
              onClick={() => setFilter('all')}
            >
              全部
            </button>
            <button
              type="button"
              className={`home-ds-filter-tab${filter === 'favorites' ? ' active' : ''}`}
              onClick={() => setFilter('favorites')}
            >
              <svg viewBox="0 0 24 24" fill="currentColor" width="13" height="13" style={{ marginRight: 4 }}>
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
              收藏
            </button>
            <button
              type="button"
              className={`home-ds-filter-tab${filter === 'recent' ? ' active' : ''}`}
              onClick={() => setFilter('recent')}
            >
              最近
            </button>
          </div>
          {filter === 'all' && (
            <div className="home-ds-categories">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`home-ds-category-btn${category === c ? ' active' : ''}`}
                  onClick={() => setCategory(c)}
                >
                  {c === 'All' ? '全部' : localizeCategory(c)}
                </button>
              ))}
            </div>
          )}
        </div>

        {filtered.length > 0 ? (
          <div className="home-ds-grid">
            {filtered.map((ds) => (
              <div key={ds.id} className="home-ds-card">
                <div className="home-ds-thumb">
                  {ds.swatches && ds.swatches.length > 0 ? (
                    <div className="home-ds-swatches">
                      {ds.swatches.map((c, i) => (
                        <span key={i} style={{ background: c }} />
                      ))}
                    </div>
                  ) : (
                    <div className="home-ds-thumb-placeholder">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="28" height="28">
                        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                      </svg>
                    </div>
                  )}
                </div>
                <div className="home-ds-meta">
                  <div className="home-ds-title-row">
                    <span className="home-ds-title">{ds.title}</span>
                    <div className="home-ds-actions">
                      <span className="home-ds-category">{localizeCategory(ds.category)}</span>
                      <button
                        type="button"
                        className={`home-ds-star${favoriteIds.has(ds.id) ? ' home-ds-star--active' : ''}`}
                        onClick={() => onToggleFavorite(ds.id, favoriteIds.has(ds.id))}
                        aria-label={favoriteIds.has(ds.id) ? '取消收藏' : '添加收藏'}
                        title={favoriteIds.has(ds.id) ? '取消收藏' : '收藏'}
                      >
                        <StarIcon filled={favoriteIds.has(ds.id)} />
                      </button>
                    </div>
                  </div>
                  {ds.summary ? (
                    <p className="home-ds-summary">{ds.summary}</p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="home-ds-empty">
            {filter === 'favorites' ? '暂无收藏的设计系统。' : filter === 'recent' ? '暂无最近使用的设计系统。' : '没有找到匹配的设计系统。'}
          </p>
        )}
      </div>
    </div>
  );
}

export function DesignSystemsPreview({ className, fetchRemote = true }: Props) {
  const [state, setState] = useState<LoadState>({ kind: 'ready', items: PUBLIC_DESIGN_SYSTEMS });
  const [search, setSearch] = useState('');
  const [showAllOpen, setShowAllOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [filter, setFilter] = useState<DsFilter>('all');
  const isPublicStatic = !fetchRemote;

  useEffect(() => {
    if (!fetchRemote || !isLoggedIn()) return;

    let cancelled = false;
    (async () => {
      try {
        setState({ kind: 'loading' });
        const resp = await fetch('/api/design-systems');
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const json = (await resp.json()) as { designSystems?: DesignSystemSummary[] };
        if (cancelled) return;
        const items = Array.isArray(json.designSystems) ? json.designSystems : [];
        setState({ kind: 'ready', items });
      } catch {
        if (cancelled) return;
        setState({
          kind: 'ready',
          items: PUBLIC_DESIGN_SYSTEMS,
        });
      }
    })();
    return () => { cancelled = true; };
  }, [fetchRemote]);

  useEffect(() => {
    if (!fetchRemote || !isLoggedIn()) return;
    let cancelled = false;
    (async () => {
      try {
        const [fav, recent] = await Promise.all([getDSFavorites(), getDSRecent()]);
        if (cancelled) return;
        setFavoriteIds(new Set(fav));
        setRecentIds(recent);
      } catch {
        // non-critical
      }
    })();
    return () => { cancelled = true; };
  }, [fetchRemote]);

  const handleToggleFavorite = useCallback(
    async (dsId: string, currentlyFavorited: boolean) => {
      if (!isLoggedIn()) return;
      const newFavorited = !currentlyFavorited;
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (newFavorited) next.add(dsId);
        else next.delete(dsId);
        return next;
      });
      try {
        await toggleDSFavorite(dsId, currentlyFavorited);
      } catch {
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          if (currentlyFavorited) next.add(dsId);
          else next.delete(dsId);
          return next;
        });
      }
    },
    [],
  );

  const featured = useMemo(
    () => (state.kind === 'ready' ? pickFeaturedOrAll(state.items) : []),
    [state],
  );

  const filteredFeatured = useMemo(() => {
    if (state.kind !== 'ready') return [];
    if (isPublicStatic) return featured;
    let base = featured;
    if (filter === 'favorites') {
      base = base.filter((s) => favoriteIds.has(s.id));
    } else if (filter === 'recent') {
      const recentSet = new Set(recentIds);
      base = base.filter((s) => recentSet.has(s.id));
      const idOrder = new Map(recentIds.map((id, idx) => [id, idx]));
      base = [...base].sort((a, b) => (idOrder.get(a.id) ?? Infinity) - (idOrder.get(b.id) ?? Infinity));
    }
    if (!search.trim()) return base;
    const q = search.toLowerCase();
    return base.filter((s) =>
      s.title.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q),
    );
  }, [state, search, filter, featured, favoriteIds, recentIds, isPublicStatic]);

  return (
    <section className={`home-ds${className ? ' ' + className : ''}`}>
      <h2 className="home-ds-title-main">品牌设计，先定视觉系统</h2>
      <p className="home-ds-sub">
        {isPublicStatic
          ? '先选一套品牌视觉方向，再把 Logo、海报、落地页和演示稿交给 AI 统一出稿。'
          : state.kind === 'ready'
            ? `${state.items.length} 个品牌视觉系统可直接套用，从 Logo 到页面保持同一套调性。`
            : '129+ 个品牌视觉系统可直接套用，从 Logo 到页面保持同一套调性。'}
      </p>

      {!isPublicStatic ? (
      <div className="home-ds-search-row">
        <div className="home-ds-search-wrap">
          <svg className="home-ds-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            className="home-ds-search"
            placeholder="搜索设计系统…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      ) : null}

      {state.kind === 'ready' && !isPublicStatic && (
        <div className="home-ds-filter-tabs">
          <button
            type="button"
            className={`home-ds-filter-tab${filter === 'all' ? ' active' : ''}`}
            onClick={() => setFilter('all')}
          >
            全部
          </button>
          <button
            type="button"
            className={`home-ds-filter-tab${filter === 'favorites' ? ' active' : ''}`}
            onClick={() => setFilter('favorites')}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" width="13" height="13" style={{ marginRight: 4 }}>
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            收藏
          </button>
          <button
            type="button"
            className={`home-ds-filter-tab${filter === 'recent' ? ' active' : ''}`}
            onClick={() => setFilter('recent')}
          >
            最近
          </button>
        </div>
      )}

      {state.kind === 'ready' ? (
        <>
          {filteredFeatured.length > 0 ? (
            <div className="home-ds-grid">
              {filteredFeatured.map((ds) => (
                <DsCard
                  key={ds.id}
                  ds={ds}
                  isFavorited={favoriteIds.has(ds.id)}
                  hideFavorite={isPublicStatic}
                  onToggleFavorite={handleToggleFavorite}
                  onHoverEnter={() => {}}
                  onHoverLeave={() => {}}
                />
              ))}
            </div>
          ) : (
            <p className="home-ds-empty">
              {filter === 'favorites'
                ? '暂无收藏的设计系统。'
                : filter === 'recent'
                  ? '暂无最近使用的设计系统。'
                  : '没有找到匹配的设计系统。'}
            </p>
          )}
          {isPublicStatic ? (
            <a className="home-cta home-cta-primary home-ds-cta" href="/projects?login=1">
              立即开始品牌设计
            </a>
          ) : filter === 'all' && !search.trim() ? (
            <button
              type="button"
              className="home-cta home-cta-secondary home-ds-cta"
              onClick={() => setShowAllOpen(true)}
            >
              进入品牌设计库
            </button>
          ) : null}
        </>
      ) : null}

      {state.kind === 'loading' ? (
        <div className="home-ds-grid">
          <DsSkeletonCard />
          <DsSkeletonCard />
          <DsSkeletonCard />
          <DsSkeletonCard />
          <DsSkeletonCard />
          <DsSkeletonCard />
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <p className="home-ds-empty">
          暂时拉不到设计系统列表 ({state.message})。注册后到工作台继续选择。
        </p>
      ) : null}

      {!isPublicStatic && showAllOpen && state.kind === 'ready' && (
        <AllDsDialog
          items={state.items}
          favoriteIds={favoriteIds}
          recentIds={recentIds}
          onClose={() => setShowAllOpen(false)}
          onToggleFavorite={handleToggleFavorite}
        />
      )}
    </section>
  );
}
