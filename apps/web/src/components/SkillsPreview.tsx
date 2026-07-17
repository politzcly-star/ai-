'use client';

import { useEffect, useMemo, useState } from 'react';

interface SkillSummary {
  id: string;
  name: string;
  description: string;
  mode: string;
  scenario: string;
  featured: number | null;
  imageUrl?: string;
  thumbnailUrl?: string;
}

interface Props {
  className?: string;
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; items: SkillSummary[] }
  | { kind: 'error'; message: string };

const FALLBACK_SKILLS: ReadonlyArray<SkillSummary & { imageUrl: string }> = [
  {
    id: 'waitlist-page',
    name: '活动落地页',
    description: '适合首发预约、产品发布和投放承接页。',
    mode: 'prototype',
    scenario: '落地页',
    featured: 6,
    imageUrl: '/home/skill-waitlist-page.png',
  },
  {
    id: 'social-carousel',
    name: '社媒轮播图',
    description: '把卖点拆成多页图文，适配朋友圈和小红书。',
    mode: 'image',
    scenario: '社媒',
    featured: 5,
    imageUrl: '/home/skill-social-carousel.png',
  },
  {
    id: 'live-dashboard',
    name: '数据看板',
    description: '将运营指标整理成可汇报、可复盘的仪表盘。',
    mode: 'prototype',
    scenario: '数据',
    featured: 4,
    imageUrl: '/home/skill-live-dashboard.png',
  },
  {
    id: 'email-marketing',
    name: '营销邮件',
    description: '快速生成活动邮件、通知邮件和转化型模板。',
    mode: 'template',
    scenario: '邮件',
    featured: 3,
    imageUrl: '/home/skill-email-marketing.png',
  },
  {
    id: 'mobile-onboarding',
    name: '移动端引导',
    description: '为 App 首次使用、权限说明和功能引导起稿。',
    mode: 'prototype',
    scenario: '移动端',
    featured: 2,
    imageUrl: '/home/skill-mobile-onboarding.png',
  },
  {
    id: 'gamified-app',
    name: '游戏化页面',
    description: '适合积分任务、会员成长和活动互动页面。',
    mode: 'prototype',
    scenario: '互动',
    featured: 1,
    imageUrl: '/home/skill-gamified-app.png',
  },
];

const FALLBACK_IMAGES = FALLBACK_SKILLS.map((item) => item.imageUrl);

function pickFeaturedOrFallback(items: SkillSummary[]): SkillSummary[] {
  const featured = items
    .filter((skill) => typeof skill.featured === 'number')
    .sort((a, b) => (b.featured ?? 0) - (a.featured ?? 0))
    .slice(0, 6);

  return featured.length > 0 ? featured : [...FALLBACK_SKILLS];
}

function imageForSkill(skill: SkillSummary, index: number): string {
  return skill.thumbnailUrl || skill.imageUrl || FALLBACK_IMAGES[index % FALLBACK_IMAGES.length] || FALLBACK_SKILLS[0]!.imageUrl;
}

export function SkillsPreview({ className }: Props) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch('/api/skills');
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const json = (await resp.json()) as { skills?: SkillSummary[] };
        if (cancelled) return;
        setState({ kind: 'ready', items: Array.isArray(json.skills) ? json.skills : [] });
      } catch (err) {
        if (cancelled) return;
        setState({
          kind: 'error',
          message: err instanceof Error ? err.message : 'fetch failed',
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleSkills = useMemo(() => {
    if (state.kind !== 'ready') return FALLBACK_SKILLS;
    return pickFeaturedOrFallback(state.items);
  }, [state]);

  return (
    <section className={`home-skills ${className ?? ''}`.trim()}>
      <h2 className="home-skills-title">124 个内置技能</h2>
      <p className="home-skills-sub">
        从 Logo、PPT、落地页到视频，直接选择场景开始生成。
      </p>

      {state.kind === 'loading' ? (
        <div className="home-skills-loading" aria-hidden="true">
          {FALLBACK_SKILLS.slice(0, 6).map((skill) => (
            <div key={skill.id} className="home-skills-skeleton" />
          ))}
        </div>
      ) : (
        <ul className="home-skills-grid">
          {visibleSkills.map((skill, index) => (
            <li className="home-skills-card" key={skill.id}>
              <div className="home-skill-preview">
                <img
                  src={imageForSkill(skill, index)}
                  alt={skill.name}
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.src = FALLBACK_IMAGES[index % FALLBACK_IMAGES.length] || FALLBACK_SKILLS[0]!.imageUrl;
                  }}
                />
              </div>
              <span className="home-skills-mode">{skill.scenario || skill.mode}</span>
              <h3 className="home-skills-name">{skill.name}</h3>
              <p className="home-skills-desc">{skill.description}</p>
            </li>
          ))}
        </ul>
      )}

      {state.kind === 'error' ? (
        <p className="home-skills-empty">
          技能列表暂时无法刷新，已展示内置示例。
        </p>
      ) : null}
    </section>
  );
}
