'use client';

import { useState } from 'react';
import { useT } from '../i18n';
import type { Dict } from '../i18n/types';
import styles from './FAQAccordion.module.css';

export interface FAQItem {
  id: string;
  questionKey: string;
  answerKey: string;
}

export interface FAQCategory {
  id: string;
  titleKey: string;
  icon: string;
  items: FAQItem[];
}

interface FAQAccordionProps {
  categories: FAQCategory[];
}

export function FAQAccordion({ categories }: FAQAccordionProps) {
  const t = useT();
  const [openItems, setOpenItems] = useState<Set<string>>(new Set());
  const [activeCategory, setActiveCategory] = useState<string>('');

  const toggleItem = (itemId: string) => {
    setOpenItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  const currentCategory = activeCategory
    ? categories.find((c) => c.id === activeCategory)
    : categories[0];

  return (
    <div className={styles.accordion}>
      <div className={styles.categoryTabs}>
        {categories.map((category, index) => (
          <button
            key={category.id}
            type="button"
            className={`${styles.categoryTab} ${(activeCategory === category.id || (!activeCategory && index === 0)) ? styles.active : ''}`}
            onClick={() => setActiveCategory(category.id)}
          >
            <span className={styles.categoryIcon}>{category.icon}</span>
            <span className={styles.categoryName}>{t(category.titleKey as keyof Dict)}</span>
            <span className={styles.categoryCount}>({category.items.length})</span>
          </button>
        ))}
      </div>

      <div className={styles.faqItems}>
        {currentCategory?.items.map((item) => (
          <div
            key={item.id}
            className={`${styles.faqItem} ${openItems.has(item.id) ? styles.isOpen : ''}`}
          >
            <button
              type="button"
              className={styles.faqQuestion}
              onClick={() => toggleItem(item.id)}
              aria-expanded={openItems.has(item.id)}
            >
              <span className={styles.faqQuestionText}>
                <span className={styles.faqQuestionIcon}>❓</span>
                {t(item.questionKey as keyof Dict)}
              </span>
              <span className={styles.faqChevron}>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </span>
            </button>
            <div className={styles.faqAnswerWrapper}>
              <div className={styles.faqAnswer}>
                {t(item.answerKey as keyof Dict)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const DEFAULT_FAQ_CATEGORIES: FAQCategory[] = [
  {
    id: 'points',
    titleKey: 'faq.category.points',
    icon: '💰',
    items: [
      {
        id: 'points-1',
        questionKey: 'faq.pointsHowTitle',
        answerKey: 'faq.pointsHowAnswer',
      },
      {
        id: 'points-2',
        questionKey: 'faq.pointsExpiryTitle',
        answerKey: 'faq.pointsExpiryAnswer',
      },
      {
        id: 'points-3',
        questionKey: 'faq.pointsPurchaseTitle',
        answerKey: 'faq.pointsPurchaseAnswer',
      },
      {
        id: 'points-4',
        questionKey: 'faq.refundTitle',
        answerKey: 'faq.refundAnswer',
      },
      {
        id: 'points-5',
        questionKey: 'faq.paymentNotReceivedTitle',
        answerKey: 'faq.paymentNotReceivedAnswer',
      },
      {
        id: 'points-6',
        questionKey: 'faq.paymentMethodsTitle',
        answerKey: 'faq.paymentMethodsAnswer',
      },
      {
        id: 'points-7',
        questionKey: 'faq.invoiceTitle',
        answerKey: 'faq.invoiceAnswer',
      },
      {
        id: 'points-8',
        questionKey: 'faq.pointsCostTitle',
        answerKey: 'faq.pointsCostAnswer',
      },
      {
        id: 'points-9',
        questionKey: 'faq.freeCreditsTitle',
        answerKey: 'faq.freeCreditsAnswer',
      },
      {
        id: 'points-10',
        questionKey: 'faq.pointsBalanceTitle',
        answerKey: 'faq.pointsBalanceAnswer',
      },
    ],
  },
  {
    id: 'account',
    titleKey: 'faq.category.account',
    icon: '👤',
    items: [
      {
        id: 'account-1',
        questionKey: 'faq.registerTitle',
        answerKey: 'faq.registerAnswer',
      },
      {
        id: 'account-2',
        questionKey: 'faq.forgotPasswordTitle',
        answerKey: 'faq.forgotPasswordAnswer',
      },
      {
        id: 'account-3',
        questionKey: 'faq.changeEmailTitle',
        answerKey: 'faq.changeEmailAnswer',
      },
      {
        id: 'account-4',
        questionKey: 'faq.deleteAccountTitle',
        answerKey: 'faq.deleteAccountAnswer',
      },
      {
        id: 'account-5',
        questionKey: 'faq.accountSecurityTitle',
        answerKey: 'faq.accountSecurityAnswer',
      },
      {
        id: 'account-6',
        questionKey: 'faq.multipleDevicesTitle',
        answerKey: 'faq.multipleDevicesAnswer',
      },
    ],
  },
  {
    id: 'usage',
    titleKey: 'faq.category.usage',
    icon: '📝',
    items: [
      {
        id: 'usage-1',
        questionKey: 'faq.noDesignSkillTitle',
        answerKey: 'faq.noDesignSkillAnswer',
      },
      {
        id: 'usage-2',
        questionKey: 'faq.supportedFormatsTitle',
        answerKey: 'faq.supportedFormatsAnswer',
      },
      {
        id: 'usage-3',
        questionKey: 'faq.apiKeyTitle',
        answerKey: 'faq.apiKeyAnswer',
      },
      {
        id: 'usage-4',
        questionKey: 'faq.shareDesignTitle',
        answerKey: 'faq.shareDesignAnswer',
      },
      {
        id: 'usage-5',
        questionKey: 'faq.versionRollbackTitle',
        answerKey: 'faq.versionRollbackAnswer',
      },
      {
        id: 'usage-6',
        questionKey: 'faq.devicePreviewTitle',
        answerKey: 'faq.devicePreviewAnswer',
      },
      {
        id: 'usage-7',
        questionKey: 'faq.commentFeatureTitle',
        answerKey: 'faq.commentFeatureAnswer',
      },
      {
        id: 'usage-8',
        questionKey: 'faq.designOwnershipTitle',
        answerKey: 'faq.designOwnershipAnswer',
      },
      {
        id: 'usage-9',
        questionKey: 'faq.skillsCountTitle',
        answerKey: 'faq.skillsCountAnswer',
      },
      {
        id: 'usage-10',
        questionKey: 'faq.customSkillTitle',
        answerKey: 'faq.customSkillAnswer',
      },
      {
        id: 'usage-11',
        questionKey: 'faq.outputQualityTitle',
        answerKey: 'faq.outputQualityAnswer',
      },
    ],
  },
  {
    id: 'privacy',
    titleKey: 'faq.category.privacy',
    icon: '🔒',
    items: [
      {
        id: 'privacy-1',
        questionKey: 'faq.copyrightTitle',
        answerKey: 'faq.copyrightAnswer',
      },
      {
        id: 'privacy-2',
        questionKey: 'faq.dataUsageTitle',
        answerKey: 'faq.dataUsageAnswer',
      },
      {
        id: 'privacy-3',
        questionKey: 'faq.aiTrainingTitle',
        answerKey: 'faq.aiTrainingAnswer',
      },
      {
        id: 'privacy-4',
        questionKey: 'faq.dataSecurityTitle',
        answerKey: 'faq.dataSecurityAnswer',
      },
      {
        id: 'privacy-5',
        questionKey: 'faq.privacyPolicyTitle',
        answerKey: 'faq.privacyPolicyAnswer',
      },
    ],
  },
  {
    id: 'support',
    titleKey: 'faq.category.support',
    icon: '💬',
    items: [
      {
        id: 'support-1',
        questionKey: 'faq.pageLoadSlowTitle',
        answerKey: 'faq.pageLoadSlowAnswer',
      },
      {
        id: 'support-2',
        questionKey: 'faq.generationFailedTitle',
        answerKey: 'faq.generationFailedAnswer',
      },
      {
        id: 'support-3',
        questionKey: 'faq.contactSupportTitle',
        answerKey: 'faq.contactSupportAnswer',
      },
      {
        id: 'support-4',
        questionKey: 'faq.feedbackTitle',
        answerKey: 'faq.feedbackAnswer',
      },
      {
        id: 'support-5',
        questionKey: 'faq.bugReportTitle',
        answerKey: 'faq.bugReportAnswer',
      },
    ],
  },
];
