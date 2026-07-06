'use client';

import { HomeHeader, HomeFooter } from '../../../src/components/HomeLayout';
import styles from './legal.module.css';

export default function PrivacyPolicyPage() {
  return (
    <div className="home-shell">
      <HomeHeader currentPath="/faq/privacy" />

      <main className={styles.main}>
        <div className={styles.container}>
          <div className={styles.header}>
            <h1 className={styles.title}>隐私政策</h1>
            <p className={styles.lastUpdated}>最后更新：2026年6月1日</p>
          </div>

          <div className={styles.content}>
            <section className={styles.section}>
              <h2>信息收集与使用</h2>
              <p>淘龙（"我们"、"我们的"或"淘龙"）尊重您的隐私权。本隐私政策说明了当您使用淘龙服务时，我们如何收集、使用、存储和保护您的个人信息。</p>
              <p>当您注册淘龙账户时，我们可能收集您的电子邮件地址、昵称和密码等账户信息。当您使用我们的服务时，我们还会收集您使用服务的相关数据，包括但不限于设计方案、文件内容和操作日志。</p>
            </section>

            <section className={styles.section}>
              <h2>信息的使用</h2>
              <p>我们收集的信息将用于：</p>
              <ul>
                <li>提供、维护和改进我们的服务</li>
                <li>处理您的账户注册和身份验证</li>
                <li>处理积分充值和支付</li>
                <li>向您发送服务相关的通知</li>
                <li>回应您的客户服务请求</li>
                <li>分析服务使用情况以改进用户体验</li>
              </ul>
            </section>

            <section className={styles.section}>
              <h2>信息共享与披露</h2>
              <p>我们承诺不会出售、交易或转让您的个人信息给第三方。以下情况除外：</p>
              <ul>
                <li>经您明确同意</li>
                <li>为提供服务所必需（如支付处理）</li>
                <li>遵守法律义务或政府要求</li>
                <li>保护我们的合法权益、您的安全或他人的安全</li>
              </ul>
            </section>

            <section className={styles.section}>
              <h2>数据安全</h2>
              <p>我们采用行业标准的安全措施来保护您的个人信息，包括数据加密、访问控制和定期安全审计。您账户中的密码使用加密存储，我们无法看到您的明文密码。</p>
              <p>您的设计作品存储在容器外的 Docker named volume 中，平台不会读取您未公开的内容。</p>
            </section>

            <section className={styles.section}>
              <h2>Cookies 与追踪</h2>
              <p>我们使用 Cookies 来保持您的登录状态和记住您的偏好设置。您可以通过浏览器设置禁用 Cookies，但这可能影响某些服务功能。</p>
            </section>

            <section className={styles.section}>
              <h2>您的权利</h2>
              <p>您有权：</p>
              <ul>
                <li>访问您的个人信息</li>
                <li>更正不准确的信息</li>
                <li>删除您的个人信息和账户</li>
                <li>导出您的数据</li>
                <li>撤回同意（在法律允许的范围内）</li>
              </ul>
              <p>如需行使上述权利，请联系我们：<a href="mailto:ceo@taolong.com">ceo@taolong.com</a></p>
            </section>

            <section className={styles.section}>
              <h2>儿童隐私</h2>
              <p>我们的服务不面向13岁以下的儿童。我们不会故意收集未成年人的个人信息。</p>
            </section>

            <section className={styles.section}>
              <h2>政策变更</h2>
              <p>我们可能会不时更新本隐私政策。重大变更将在本页面公布，并更新"最后更新"日期。继续使用服务即表示您同意修订后的政策。</p>
            </section>

            <section className={styles.section}>
              <h2>联系我们</h2>
              <p>如果您对本隐私政策有任何疑问或顾虑，请联系我们：</p>
              <p>电子邮件：<a href="mailto:ceo@taolong.com">ceo@taolong.com</a></p>
            </section>
          </div>
        </div>
      </main>

      <HomeFooter />
    </div>
  );
}
