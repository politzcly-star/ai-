import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { I18nProvider } from '../src/i18n';
import { AuthProvider } from '../src/state/auth';
import { PointsProvider } from '../src/state/points';
import { UsageProvider } from '../src/state/usage';
import '../src/index.css';

export const metadata: Metadata = {
  title: {
    default: '淘龙 · 一句话，专业出图',
    template: '%s · 淘龙',
  },
  description: '邮箱注册，充值积分。一句话出可下载设计稿。Logo / 落地页 / 海报 / PPT / 视频，平台统一配 AI 模型，你只管用。',
  keywords: ['AI 设计', 'Logo', '落地页', '海报', 'PPT', 'AI 自动出图', '设计自动化', '积分制', '一句话出图'],
  applicationName: '淘龙',
  authors: [{ name: '淘龙' }],
  creator: '淘龙',
  publisher: '淘龙',
  formatDetection: { telephone: false, email: false, address: false },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ai.taolong.com'),
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    url: '/',
    siteName: '淘龙',
    title: '淘龙 · 一句话，专业出图',
    description: '邮箱注册，充值积分。一句话出可下载设计稿。Logo / 落地页 / 海报 / PPT / 视频，平台统一配 AI 模型。',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: '淘龙 · 一句话，专业出图' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '淘龙 · 一句话，专业出图',
    description: '邮箱注册，充值积分。一句话出可下载设计稿。',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  icons: {
    icon: '/app-icon.svg',
    apple: '/apple-touch-icon.png',
    // Safari pinned-tab mask icon — Next.js's Metadata API doesn't have a
    // dedicated `mask` field, so we surface it via the generic `other`
    // bucket which renders as a raw <link rel="mask-icon" ...>.
    other: [
      { rel: 'mask-icon', url: '/app-icon.svg', color: '#363636' },
      { rel: 'manifest', url: '/manifest.json' },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: '#F4EFE6',
};

/**
 * Inline script that runs before React hydrates to apply the saved theme
 * preference without a flash of unstyled content. It reads the same
 * localStorage key used by `state/config.ts` and sets `data-theme` on
 * `<html>` immediately — before any CSS or React paint.
 * Keep the accent variable mix ratios in sync with `accentVars()` in
 * `src/state/appearance.ts`; this script cannot import application modules.
 */
const themeInitScript = `(function(){try{var c=JSON.parse(localStorage.getItem('open-design:config')||'{}');var t=c.theme;var v=c.configMigrationVersion;if(t==='dark'){document.documentElement.setAttribute('data-theme','dark')}else if(t==='system'&&v>=2){document.documentElement.removeAttribute('data-theme')}else{document.documentElement.setAttribute('data-theme','light')}var a=typeof c.accentColor==='string'&&/^#[0-9a-fA-F]{6}$/.test(c.accentColor.trim())?c.accentColor.trim().toLowerCase():'';if(a){var s=document.documentElement.style;s.setProperty('--accent',a);s.setProperty('--accent-strong','color-mix(in srgb, '+a+' 86%, var(--text-strong))');s.setProperty('--accent-soft','color-mix(in srgb, '+a+' 22%, var(--bg-panel))');s.setProperty('--accent-tint','color-mix(in srgb, '+a+' 12%, var(--bg-panel))');s.setProperty('--accent-hover','color-mix(in srgb, '+a+' 90%, var(--text-strong))');}}catch(e){}})();`;

const chatwootScript = `(function(d,t){var BASE_URL="https://yun800.com";var g=d.createElement(t),s=d.getElementsByTagName(t)[0];g.src=BASE_URL+"/packs/js/sdk.js";g.async=true;s.parentNode.insertBefore(g,s);g.onload=function(){window.chatwootSDK.run({websiteToken:"kG9t6ZgxoUbjLeBY4RWs7fPG",baseUrl:BASE_URL});};})(document,"script");`;
const baiduAnalyticsScript = `var _hmt=_hmt||[];(function(){var hm=document.createElement("script");hm.src="https://hm.baidu.com/hm.js?386df4a5fb2e086823d170584e1ae0f7";var s=document.getElementsByTagName("script")[0];s.parentNode.insertBefore(hm,s);})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang='zh-CN' suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-sync-scripts */}
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: intentional theme-init inline script to prevent FOUC */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: Chatwoot customer-service widget supplied by site owner */}
        <script dangerouslySetInnerHTML={{ __html: chatwootScript }} />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: Baidu analytics snippet supplied by site owner */}
        <script dangerouslySetInnerHTML={{ __html: baiduAnalyticsScript }} />
      </head>
      <body suppressHydrationWarning>
        <I18nProvider>
          <AuthProvider>
            <PointsProvider>
              <UsageProvider>{children}</UsageProvider>
            </PointsProvider>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
