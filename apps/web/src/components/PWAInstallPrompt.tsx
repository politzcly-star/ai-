import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

function isBeforeInstallPromptEvent(event: Event): event is BeforeInstallPromptEvent {
  return 'prompt' in event;
}

function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const userAgent = window.navigator.userAgent.toLowerCase();
  const isMobile = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
  const isSmallScreen = window.innerWidth < 768;
  return isMobile || isSmallScreen;
}

export function PWAInstallPrompt() {
  const { t } = useI18n();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if already installed
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
    const isInstalledInNavigator = (window.navigator as typeof window.navigator & { standalone?: boolean }).standalone;

    if (isStandalone || isInstalledInNavigator === true) {
      setIsInstalled(true);
      return;
    }

    // Check if user previously dismissed
    const dismissed = localStorage.getItem('pwa-install-dismissed');
    if (dismissed) {
      setIsDismissed(true);
      return;
    }

    // Only show on mobile/tablet
    if (!isMobileDevice()) {
      return;
    }

    // Listen for the beforeinstallprompt event
    const handleBeforeInstallPrompt = (event: Event) => {
      if (isBeforeInstallPromptEvent(event)) {
        event.preventDefault();
        setDeferredPrompt(event);
        setIsVisible(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Detect if app was installed
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsVisible(false);
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      setIsVisible(false);
    }
    setDeferredPrompt(null);
  }, [deferredPrompt]);

  const handleDismiss = useCallback(() => {
    setIsVisible(false);
    setIsDismissed(true);
    localStorage.setItem('pwa-install-dismissed', 'true');
    // Re-show after 7 days
    setTimeout(() => {
      localStorage.removeItem('pwa-install-dismissed');
      setIsDismissed(false);
    }, 7 * 24 * 60 * 60 * 1000);
  }, []);

  if (!isVisible || isDismissed || isInstalled || !deferredPrompt) {
    return null;
  }

  return (
    <div className='pwa-install-prompt' role='region' aria-label={t('pwa.installTitle')}>
      <div className='pwa-install-prompt-icon'>
        <svg width='40' height='40' viewBox='0 0 192 192' fill='none' xmlns='http://www.w3.org/2000/svg'>
          <rect width='192' height='192' fill='#ff6107' rx='24' />
          <text x='96' y='120' fontFamily='Arial, sans-serif' fontSize='80' fontWeight='bold' fill='#ffffff' textAnchor='middle'>淘</text>
        </svg>
      </div>
      <div className='pwa-install-prompt-content'>
        <p className='pwa-install-prompt-text'>{t('pwa.installDesc')}</p>
      </div>
      <div className='pwa-install-prompt-actions'>
        <button
          className='pwa-install-prompt-btn'
          onClick={handleInstall}
          type='button'
        >
          {t('pwa.install')}
        </button>
        <button
          className='pwa-install-prompt-dismiss'
          onClick={handleDismiss}
          type='button'
          aria-label={t('pwa.dismiss')}
        >
          <svg width='20' height='20' viewBox='0 0 20 20' fill='currentColor'>
            <path d='M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z' />
          </svg>
        </button>
      </div>
    </div>
  );
}
