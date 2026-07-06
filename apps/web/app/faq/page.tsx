import { FAQAccordion, DEFAULT_FAQ_CATEGORIES } from '../../src/components/FAQAccordion';
import { HomeHeader, HomeFooter } from '../../src/components/HomeLayout';
import styles from './faq.module.css';

export const metadata = {
  title: '帮助中心 - 常见问题',
  description: '了解淘龙平台的积分规则、充值退款、隐私政策和常见问题',
};

const QUICK_LINKS = [
  {
    icon: '💰',
    title: '积分充值',
    desc: '了解积分获取方式',
    href: '#credits',
  },
  {
    icon: '🔒',
    title: '隐私安全',
    desc: '数据安全与隐私保护',
    href: '#privacy',
  },
  {
    icon: '📝',
    title: '使用指南',
    desc: '快速上手教程',
    href: '#usage',
  },
  {
    icon: '💬',
    title: '联系客服',
    desc: '7×24 小时支持',
    href: '#contact',
  },
];

export default function FAQPage() {
  return (
    <div className="home-shell">
      <HomeHeader currentPath="/faq" />

      <main className={styles.main}>
        <div className={styles.heroSection}>
          <div className={styles.heroIcon}>
            <svg
              className="icon"
              viewBox="0 0 1024 1024"
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              width="1024"
              height="1024"
              aria-hidden="true"
            >
              <path
                d="M887.456923 331.598922C867.952667 146.308492 707.042557 2.464607 516.876064 0.026575 307.205315-2.411457 134.105045 163.374716 134.105045 368.169401c0 134.091758 73.140959 253.555324 190.166494 319.382188l7.314096 75.578991c2.438032 14.628192 14.628192 24.38032 29.256383 24.380319h299.877932c14.628192 0 26.818352-12.19016 29.256383-24.380319l7.314096-75.578991c131.653726-70.702927 204.794685-207.232717 190.166494-355.952667zM321.833507 360.855305c0 17.066224-14.628192 29.256384-29.256384 29.256384s-29.256384-12.19016-29.256383-29.256384c0-9.752128 0-17.066224 2.438031-26.818351 2.438032-17.066224 17.066224-26.818352 34.132448-26.818352 17.066224 2.438032 29.256384 17.066224 26.818352 31.694416-2.438032 9.752128-4.876064 14.628192-4.876064 21.942287z m190.166493-185.290429c-70.702927 0-134.091758 36.570479-165.786174 97.521279-4.876064 9.752128-14.628192 14.628192-26.818351 14.628191-4.876064 0-9.752128 0-14.628192-2.438032-14.628192-7.314096-19.504256-24.38032-12.19016-39.008511 43.884575-78.017023 126.777662-126.777662 219.422877-126.777662 17.066224 0 29.256384 12.19016 29.256384 29.256383s-12.19016 26.818352-29.256384 26.818352zM343.775794 833.833507c-2.438032 9.752128-2.438032 17.066224-2.438032 26.818351 0 90.207183 75.578991 163.348142 168.224206 163.348142 92.645215 0 168.224206-73.140959 168.224206-163.348142 0-9.752128 0-19.504256-2.438032-26.818351H343.775794z"
                fill="#F5B53A"
              />
            </svg>
          </div>
          <h1 className={styles.title}>帮助中心</h1>
        </div>

        <div className={styles.quickLinks}>
          {QUICK_LINKS.map((link) => (
            <a key={link.href} href={link.href} className={styles.quickLink}>
              <div className={styles.quickLinkIcon}>{link.icon}</div>
              <div className={styles.quickLinkText}>
                <div className={styles.quickLinkTitle}>{link.title}</div>
                <div className={styles.quickLinkDesc}>{link.desc}</div>
              </div>
            </a>
          ))}
        </div>

        <div className={styles.content}>
          <FAQAccordion categories={DEFAULT_FAQ_CATEGORIES} />
        </div>

      </main>

      <HomeFooter />
    </div>
  );
}
