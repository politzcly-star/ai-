'use client';

import { HomeHeader, HomeFooter } from '../../../src/components/HomeLayout';
import styles from './legal.module.css';

export default function TermsOfServicePage() {
  return (
    <div className="home-shell">
      <HomeHeader currentPath="/faq/terms" />

      <main className={styles.main}>
        <div className={styles.container}>
          <div className={styles.header}>
            <h1 className={styles.title}>用户协议</h1>
            <p className={styles.lastUpdated}>最后更新：2026年6月1日</p>
          </div>

          <div className={styles.content}>
            <section className={styles.section}>
              <h2>概述</h2>
              <p>欢迎使用淘龙服务。本用户协议（"协议"）规定了您访问和使用淘龙（"淘龙"、"我们"或"我们的"）网站、产品和服务的条款和条件。通过注册账户或使用我们的服务，您同意受本协议的约束。</p>
            </section>

            <section className={styles.section}>
              <h2>服务说明</h2>
              <p>淘龙是一个 AI 驱动的在线设计工具，为用户提供生成设计方案的能力。我们的服务包括但不限于：</p>
              <ul>
                <li>AI 生成设计方案</li>
                <li>设计模板和素材库</li>
                <li>设计项目管理</li>
                <li>设计方案导出和下载</li>
                <li>积分系统和充值服务</li>
              </ul>
              <p>我们保留随时修改、暂停或终止服务（或其中任何部分）的权利。</p>
            </section>

            <section className={styles.section}>
              <h2>账户注册</h2>
              <p>要使用我们的服务，您需要注册一个账户。您同意：</p>
              <ul>
                <li>提供准确、完整的注册信息</li>
                <li>及时更新您的信息以保持其准确性</li>
                <li>对您的账户安全负责，包括保护您的密码</li>
                <li>对在您账户下发生的所有活动负责</li>
              </ul>
              <p>您必须年满13岁才能注册账户。</p>
            </section>

            <section className={styles.section}>
              <h2>积分与付费</h2>
              <p>我们的服务采用积分制：</p>
              <ul>
                <li>积分用于支付设计生成等服务的费用</li>
                <li>积分可以充值购买，具体价格以充值页面显示为准</li>
                <li>未使用的积分可在充值后7天内申请退款</li>
                <li>积分不设置有效期，可长期使用</li>
              </ul>
            </section>

            <section className={styles.section}>
              <h2>知识产权</h2>
              <p><strong>您的内容：</strong>您保留对您在使用服务过程中创建的内容的所有权。您授予我们使用、存储和处理您内容的必要权利，以提供和改进服务。</p>
              <p><strong>AI 生成内容：</strong>通过我们的 AI 功能生成的设计方案，您拥有完整的使用权。您可以将生成的内容用于个人或商业目的。</p>
              <p><strong>平台内容：</strong>我们平台上的模板、设计系统和工具受知识产权保护，未经授权不得复制或分发。</p>
            </section>

            <section className={styles.section}>
              <h2>可接受使用</h2>
              <p>您同意不使用我们的服务：</p>
              <ul>
                <li>违反任何适用的法律或法规</li>
                <li>侵犯他人的知识产权或隐私权</li>
                <li>包含恶意软件、病毒或有害代码</li>
                <li>用于垃圾邮件或未经请求的商业信息</li>
                <li>尝试未经授权访问我们的系统或他人账户</li>
                <li>进行任何可能损害服务安全或可用性的活动</li>
              </ul>
            </section>

            <section className={styles.section}>
              <h2>免责声明</h2>
              <p>服务按"原样"提供，不提供任何明示或暗示的保证。我们不保证服务将满足您的特定需求，也不保证服务将 uninterrupted（不间断）、安全或无错误。</p>
              <p>我们不对任何间接、偶然、特殊或后果性损害负责，包括但不限于利润损失、数据损失或业务中断。</p>
            </section>

            <section className={styles.section}>
              <h2>账户终止</h2>
              <p>您可以随时通过联系我们终止您的账户。我们可以出于以下原因暂停或终止您的账户：</p>
              <ul>
                <li>违反本协议</li>
                <li>涉嫌欺诈或非法活动</li>
                <li>长时间不活跃（超过12个月）</li>
              </ul>
              <p>账户终止后，您将无法访问您的内容和积分。</p>
            </section>

            <section className={styles.section}>
              <h2>协议变更</h2>
              <p>我们保留随时修改本协议的权利。重大变更将提前通知您。继续使用服务即表示您接受修订后的协议。</p>
            </section>

            <section className={styles.section}>
              <h2>联系我们</h2>
              <p>如果您对本协议有任何问题，请联系我们：</p>
              <p>电子邮件：<a href="mailto:ceo@taolong.com">ceo@taolong.com</a></p>
            </section>
          </div>
        </div>
      </main>

      <HomeFooter />
    </div>
  );
}
