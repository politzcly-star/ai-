import { useT } from '../i18n';
import { navigate } from '../router';
import { useRoute } from '../router';
import { Icon } from './Icon';

/**
 * Mobile navigation bar component.
 * Fixed at bottom on mobile screens, hidden on tablet and desktop.
 */
export function MobileNav() {
  const t = useT();
  const route = useRoute();

  const isOnProjects = route.kind === 'projects' || route.kind === 'home';
  const isOnProject = route.kind === 'project';

  function handleProjectsClick() {
    navigate({ kind: 'projects' });
  }

  function handleCreateClick() {
    // Navigate to projects page with new project panel open
    navigate({ kind: 'projects' });
    // Dispatch custom event to open new project panel
    window.dispatchEvent(new CustomEvent('taolong:open-new-project'));
  }

  function handleSettingsClick() {
    // Dispatch custom event to open settings
    window.dispatchEvent(new CustomEvent('taolong:open-settings'));
  }

  return (
    <nav className="mobile-nav" aria-label={t('mobileNav.aria')}>
      <button
        type="button"
        className={`mobile-nav-item ${isOnProjects ? 'active' : ''}`}
        onClick={handleProjectsClick}
        aria-current={isOnProjects ? 'page' : undefined}
      >
        <Icon name="folder" size={22} />
        <span className="mobile-nav-label">{t('mobileNav.projects')}</span>
      </button>

      <button
        type="button"
        className="mobile-nav-item"
        onClick={handleCreateClick}
        aria-label={t('mobileNav.create')}
      >
        <Icon name="plus" size={22} />
        <span className="mobile-nav-label">{t('mobileNav.create')}</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${isOnProject ? '' : ''}`}
        onClick={handleSettingsClick}
        aria-label={t('mobileNav.settings')}
      >
        <Icon name="settings" size={22} />
        <span className="mobile-nav-label">{t('mobileNav.settings')}</span>
      </button>
    </nav>
  );
}
