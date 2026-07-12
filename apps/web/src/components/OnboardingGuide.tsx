'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useT } from '../i18n';

export interface OnboardingStep {
  id: string;
  titleKey: string;
  descriptionKey: string;
  icon: React.ReactNode;
}

interface OnboardingGuideProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
}

const STORAGE_KEY = 'taolong_onboarding_completed';

const STEPS: OnboardingStep[] = [
  {
    id: 'register',
    titleKey: 'onboarding.step1Title',
    descriptionKey: 'onboarding.step1Desc',
    icon: (
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
        <line x1="19" y1="8" x2="19" y2="14" />
        <line x1="22" y1="11" x2="16" y2="11" />
      </svg>
    ),
  },
  {
    id: 'recharge',
    titleKey: 'onboarding.step2Title',
    descriptionKey: 'onboarding.step2Desc',
    icon: (
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
        <line x1="1" y1="10" x2="23" y2="10" />
        <line x1="5" y1="15" x2="9" y2="15" />
      </svg>
    ),
  },
  {
    id: 'pick-skill',
    titleKey: 'onboarding.step3Title',
    descriptionKey: 'onboarding.step3Desc',
    icon: (
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
  {
    id: 'describe',
    titleKey: 'onboarding.step4Title',
    descriptionKey: 'onboarding.step4Desc',
    icon: (
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <line x1="9" y1="9" x2="15" y2="9" />
        <line x1="9" y1="13" x2="12" y2="13" />
      </svg>
    ),
  },
  {
    id: 'get-design',
    titleKey: 'onboarding.step5Title',
    descriptionKey: 'onboarding.step5Desc',
    icon: (
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    ),
  },
];

export function isOnboardingCompleted(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(STORAGE_KEY) === 'true';
}

export function markOnboardingCompleted(): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, 'true');
}

export function OnboardingGuide({ isOpen, onClose, onComplete }: OnboardingGuideProps) {
  const t = useT();
  const [currentStep, setCurrentStep] = useState(0);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(0);
      setIsClosing(false);
    }
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 200);
  }, [onClose]);

  const handleNext = useCallback(() => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      markOnboardingCompleted();
      onComplete?.();
      handleClose();
    }
  }, [currentStep, onComplete, handleClose]);

  const handlePrevious = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  }, [currentStep]);

  const handleSkip = useCallback(() => {
    markOnboardingCompleted();
    onComplete?.();
    handleClose();
  }, [onComplete, handleClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrevious();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, handleClose, handleNext, handlePrevious]);

  if (!isOpen) return null;

  const step = STEPS[currentStep];
  const progress = ((currentStep + 1) / STEPS.length) * 100;
  const isLastStep = currentStep === STEPS.length - 1;

  return (
    <div className={`onboarding-backdrop ${isClosing ? 'closing' : ''}`} onClick={handleClose}>
      <div
        className="onboarding-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="onboarding-progress">
          <div className="onboarding-progress-bar" style={{ width: `${progress}%` }} />
        </div>

        <button
          type="button"
          className="onboarding-close"
          onClick={handleClose}
          aria-label={t('common.close')}
        >
          ✕
        </button>

        <div className="onboarding-content">
          <div className="onboarding-icon">{STEPS[currentStep]?.icon}</div>
          <div className="onboarding-step-indicator">
            {t('onboarding.stepOf', { current: currentStep + 1, total: STEPS.length })}
          </div>
          <h2 id="onboarding-title" className="onboarding-title">
            {t(STEPS[currentStep]!.titleKey as Parameters<typeof t>[0])}
          </h2>
          <p className="onboarding-description">{t(STEPS[currentStep]!.descriptionKey as Parameters<typeof t>[0])}</p>
        </div>

        <div className="onboarding-dots">
          {STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`onboarding-dot ${idx === currentStep ? 'active' : ''} ${idx < currentStep ? 'completed' : ''}`}
              onClick={() => setCurrentStep(idx)}
              aria-label={t('onboarding.goToStep', { step: idx + 1 })}
              aria-current={idx === currentStep ? 'step' : undefined}
            />
          ))}
        </div>

        <div className="onboarding-actions">
          <button type="button" className="ghost onboarding-skip" onClick={handleSkip}>
            {t('onboarding.skip')}
          </button>
          <div className="onboarding-nav">
            {currentStep > 0 && (
              <button type="button" className="ghost onboarding-prev" onClick={handlePrevious}>
                {t('onboarding.previous')}
              </button>
            )}
            <button type="button" className="primary onboarding-next" onClick={handleNext}>
              {isLastStep ? t('onboarding.done') : t('onboarding.next')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
