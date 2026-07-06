import { useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import { HelpCenter } from './HelpCenter';
import { OnboardingGuide, isOnboardingCompleted } from './OnboardingGuide';

interface Props {
  actions?: ReactNode;
  children?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
}

export const APP_CHROME_FILE_ACTIONS_ID = 'app-chrome-file-actions';

function BrandMark() {
  return <img className="brand-mark-img" src="/logo.svg" alt="" aria-hidden="true" />;
}

export function AppChromeHeader({ actions, children, onBack, backLabel }: Props) {
  const t = useT();
  const [helpOpen, setHelpOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const resolvedBackLabel = backLabel ?? t('project.backToProjects');

  const handleHelpClick = () => {
    // If onboarding not completed, show onboarding; otherwise show help center
    if (!isOnboardingCompleted()) {
      setOnboardingOpen(true);
    } else {
      setHelpOpen(true);
    }
  };

  return (
    <>
      <header className="app-chrome-header">
        <div className="app-chrome-traffic-space" aria-hidden />
        <div className="app-chrome-brand" aria-label={t('app.brand')}>
          <span className="app-chrome-mark" aria-hidden>
            <BrandMark />
          </span>
          <span className="app-chrome-name">{t('app.brand')}</span>
        </div>
        {onBack ? (
          <button
            type="button"
            className="app-chrome-back"
            onClick={onBack}
            title={resolvedBackLabel}
            aria-label={resolvedBackLabel}
          >
            <Icon name="arrow-left" size={15} />
          </button>
        ) : null}
        {children ? <div className="app-chrome-content">{children}</div> : null}
        <div className="app-chrome-drag" aria-hidden />
        <div id={APP_CHROME_FILE_ACTIONS_ID} className="app-chrome-file-actions" />
        <button
          type="button"
          className="app-chrome-help"
          onClick={handleHelpClick}
          title={t('help.title')}
          aria-label={t('help.title')}
        >
          <Icon name="help" size={16} />
        </button>
        {actions ? <div className="app-chrome-actions">{actions}</div> : null}
      </header>
      <HelpCenter isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
      <OnboardingGuide
        isOpen={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        onComplete={() => setHelpOpen(true)}
      />
    </>
  );
}

export function SettingsIconButton({
  onClick,
  title,
  ariaLabel,
}: {
  onClick: () => void;
  title: string;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      className="settings-icon-btn"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
    >
      <Icon name="settings" size={17} />
    </button>
  );
}

