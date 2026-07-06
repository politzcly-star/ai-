'use client';

import { useState } from 'react';

// FAQ is hardcoded by [home_spec.copy.faq]. We use <details>/<summary>
// for native, JS-free expand/collapse — works without hydration and
// keeps the bundle small. Only one entry tracks a counter so an opened
// item can be visually marked.

interface Props {
  className?: string;
}

interface QA {
  q: string;
  a: string;
}

const FAQ: ReadonlyArray<QA> = [
  {
    q: '不会设计能用吗?',
    a: '能。你只管写一句话,平台配齐 AI 模型,自己理解要点、自己出稿。',
  },
  {
    q: '生成的设计稿归谁?',
    a: '归你。注册后下载的 PNG / SVG / PDF / HTML 源码都可商用。',
  },
  {
    q: '积分怎么算?',
    a: '按生成次数扣。预览阶段不计费,满意再扣。充值档位以后端当前开放的接口为准,详见工作台充值页。',
  },
  {
    q: '能退款吗?',
    a: '未使用的积分支持 7 天内原路退款;已使用部分不退。',
  },
  {
    q: '数据安全吗?',
    a: '账号用邮箱 + 令牌双重验证;设计稿存在你的工作目录下,容器外的 named volume,平台不读取你未公开的内容。',
  },
  {
    q: '支持哪些支付方式?',
    a: '支付宝、微信。两种都走实时回调,到账后积分自动到账。',
  },
  {
    q: '可以邀请好友得积分吗?',
    a: '可以。每邀请一位新用户,你和好友都拿一笔积分,无上限。',
  },
  {
    q: '需要自己配 API Key 吗?',
    a: '不需要。平台统一配 AI 模型,0 API Key。你只管用,模型调优是平台的事。',
  },
];

export function FAQSection({ className }: Props) {
  // Track open index only for visual highlight; the open/close state
  // itself lives in the <details> element via the browser.
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section className={`home-faq ${className ?? ''}`.trim()}>
      <h2 className="home-faq-title">常见问题</h2>
      <p className="home-faq-sub">没写到的,看 <a className="home-faq-link" href="/projects">工作台帮助中心</a>。</p>
      <ul className="home-faq-list">
        {FAQ.map((qa, idx) => (
          <li
            className={`home-faq-item ${openIndex === idx ? 'is-open' : ''}`.trim()}
            key={qa.q}
          >
            <details
              onToggle={(e) => {
                const isOpen = (e.currentTarget as HTMLDetailsElement).open;
                setOpenIndex(isOpen ? idx : null);
              }}
            >
              <summary className="home-faq-q">{qa.q}</summary>
              <p className="home-faq-a">{qa.a}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
