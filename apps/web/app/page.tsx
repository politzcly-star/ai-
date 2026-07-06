'use client';

import { useAuth } from '../src/state/auth';
import { HowItWorks } from '../src/components/HowItWorks';
import { DesignSystemsPreview } from '../src/components/DesignSystemsPreview';
import { VideoSection } from '../src/components/VideoSection';
import { ShowcaseSection } from '../src/components/ShowcaseSection';
import { HomeHeader, HomeFooter, HomePartners } from '../src/components/HomeLayout';

// Credit package cards
function PricingPackages() {
  const { user } = useAuth();

  const creditPackages = [
    { points: 100, price: 10, label: '体验充值', popular: false },
    { points: 500, price: 50, label: '常用充值', popular: true },
    { points: 10000, price: 1000, label: '团队储备', popular: false },
  ];

  return (
    <div className="home-pricing-grid">
      {creditPackages.map((pkg) => (
        <div key={pkg.points} className={`home-pricing-card${pkg.popular ? ' home-pricing-card-popular' : ''}`}>
          {pkg.popular && <span className="home-pricing-badge">最受欢迎</span>}
          <span className="home-pricing-package-label">{pkg.label}</span>
          <div className="home-pricing-card-points">
            <span className="home-pricing-points-num">{pkg.points.toLocaleString()}</span>
            <span className="home-pricing-points-unit">积分</span>
          </div>
          <div className="home-pricing-card-price">
            <span className="home-pricing-price-currency">¥</span>
            <span className="home-pricing-price-amount">{pkg.price}</span>
          </div>
          <button type="button" className="home-pricing-cta-btn" onClick={() => { window.location.href = '/projects'; }}>
            {user ? '进入工作台充值' : '登录后充值'}
          </button>
        </div>
      ))}
    </div>
  );
}

// Skills preview cards
function SkillsSection() {
  const skills = [
    { name: '品牌发布邮件', desc: '产品发布、会员召回、活动转化，一次生成完整邮件视觉。', category: '营销', image: '/home/skill-email-marketing.png' },
    { name: '经营数据看板', desc: '把指标、图表和行动建议整理成可汇报的实时仪表盘。', category: '看板', image: '/home/skill-live-dashboard.png' },
    { name: '社媒连图', desc: '小红书、朋友圈、活动预热，多页内容自动排版。', category: '内容', image: '/home/skill-social-carousel.png' },
    { name: '游戏化 App', desc: '移动端任务、成就、等级体系，快速生成可演示原型。', category: '原型', image: '/home/skill-gamified-app.png' },
    { name: '候补页 / 等待名单', desc: '新品上线前的收集页、卖点和 CTA 一次到位。', category: '落地页', image: '/home/skill-waitlist-page.png' },
    { name: '移动端引导', desc: '三屏 onboarding、权益说明和登录入口，适合 App 首发。', category: '移动端', image: '/home/skill-mobile-onboarding.png' },
  ];

  return (
    <section className="home-skills-section">
      <div className="home-skills-header">
        <h2 className="home-skills-title">124 个内置技能</h2>
        <p className="home-skills-subtitle">从 Logo、PPT、落地页到视频，直接选择场景开始生成。</p>
      </div>

      <div className="home-skills-grid">
        {skills.map((skill) => (
          <div key={skill.name} className="home-skill-card">
            <div className="home-skill-preview">
              <img src={skill.image} alt={skill.name} loading="lazy" />
            </div>
            <div className="home-skill-info">
              <h4 className="home-skill-name">{skill.name}</h4>
              <p className="home-skill-desc">{skill.desc}</p>
              <span className="home-skill-tag">{skill.category}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const { user } = useAuth();

  return (
    <>
      <div className="home-shell">
        <HomeHeader currentPath="/" />

        <main className="home-main">
          {/* Hero 区域 */}
          <section className="home-hero">
            <div className="home-hero-badge">AI 驱动的设计工具</div>
            <h1 className="home-headline">一句话，<span className="highlight">专业出图</span></h1>
            <div className="home-hero-cta">
              {user ? (
                <a className="home-cta home-cta-primary home-cta-large" href="/projects">
                  进入工作台 →
                </a>
              ) : (
                <a className="home-cta home-cta-primary home-cta-large" href="/projects?login=1">
                  立即开始 →
                </a>
              )}
              <a className="home-cta home-cta-secondary" href="/showcase">
                看作品
              </a>
            </div>
            <div className="home-hero-trust">
              <span>✓ AI生成</span>
              <span>✓ 在线编辑</span>
              <span>✓ 自由导出</span>
            </div>
          </section>

          <HowItWorks />
          <VideoSection />
          <ShowcaseSection fetchRemote={false} />
          <SkillsSection />
          <DesignSystemsPreview fetchRemote={false} />

          {/* 积分套餐 */}
          <section className="home-pricing">
            <div className="home-pricing-inner">
              <h2 className="home-pricing-title">积分充值</h2>
              <PricingPackages />
            </div>
          </section>

          <HomePartners />
        </main>

        <HomeFooter />
      </div>
    </>
  );
}
