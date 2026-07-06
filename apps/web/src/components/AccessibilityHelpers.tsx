import { useEffect, useRef, useState } from 'react';
import { useI18n, useT } from '../i18n';

export interface SkipLinkProps {
  targetId?: string;
}

/**
 * Skip to main content link for keyboard users.
 * Renders a visually hidden link that becomes visible on focus.
 */
export function SkipLink({ targetId = 'main-content' }: SkipLinkProps) {
  const t = useT();
  return (
    <a href={`#${targetId}`} className="skip-link">
      {t('a11y.skipToContent')}
    </a>
  );
}

/**
 * Live region for announcing dynamic content changes to screen readers.
 * Use role="alert" for important/time-sensitive messages.
 * Use role="status" for non-urgent status updates.
 */
export interface LiveRegionProps {
  children: React.ReactNode;
  politeness?: 'polite' | 'assertive';
  className?: string;
}

export function LiveRegion({ children, politeness = 'polite', className }: LiveRegionProps) {
  return (
    <div
      role="status"
      aria-live={politeness}
      aria-atomic="true"
      className={className}
    >
      {children}
    </div>
  );
}

/**
 * Announcement hook for programmatic announcements.
 * Returns a function to announce messages to screen readers.
 */
export function useAnnounce() {
  const [announcement, setAnnouncement] = useState('');
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = (message: string, politeness: 'polite' | 'assertive' = 'polite') => {
    // Clear any pending announcement
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set empty string first to ensure re-announcement of same message
    setAnnouncement('');

    // Use setTimeout to ensure the DOM updates before announcing
    timeoutRef.current = setTimeout(() => {
      setAnnouncement(message);
    }, 50);

    // Clear after screen reader has time to announce (5 seconds)
    timeoutRef.current = setTimeout(() => {
      setAnnouncement('');
    }, 5000);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return { announce, announcement };
}

/**
 * AnnouncementLiveRegion - combines LiveRegion with the announce hook.
 */
export function AnnouncementLiveRegion() {
  const { announce, announcement } = useAnnounce();

  // Expose announce globally for components that need it
  useEffect(() => {
    (window as unknown as { __announce?: typeof announce }).__announce = announce;
    return () => {
      delete (window as unknown as { __announce?: typeof announce }).__announce;
    };
  }, [announce]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {announcement}
    </div>
  );
}

/**
 * Focus trap hook for modal dialogs.
 * Traps focus within a container element.
 */
export function useFocusTrap(isActive: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isActive) return;

    // Store the previously focused element
    previousFocusRef.current = document.activeElement as HTMLElement;

    const container = containerRef.current;
    if (!container) return;

    // Get all focusable elements within the container
    const getFocusableElements = () => {
      const selector = [
        'button:not([disabled])',
        'input:not([disabled])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        'a[href]',
        '[tabindex]:not([tabindex="-1"])',
      ].join(', ');
      return Array.from(container.querySelectorAll<HTMLElement>(selector));
    };

    // Focus the first focusable element or the container itself
    const focusableElements = getFocusableElements();
    if (focusableElements.length > 0) {
      focusableElements[0]?.focus();
    } else {
      container.focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      const focusableElements = getFocusableElements();
      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0]!;
      const lastElement = focusableElements[focusableElements.length - 1]!;

      // Shift + Tab on first element -> wrap to last
      if (e.shiftKey && document.activeElement === firstElement) {
        e.preventDefault();
        lastElement.focus();
        return;
      }

      // Tab on last element -> wrap to first
      if (!e.shiftKey && document.activeElement === lastElement) {
        e.preventDefault();
        firstElement.focus();
        return;
      }
    };

    container.addEventListener('keydown', handleKeyDown);

    return () => {
      container.removeEventListener('keydown', handleKeyDown);
      // Restore focus to the previously focused element
      previousFocusRef.current?.focus();
    };
  }, [isActive]);

  return containerRef;
}

/**
 * Hook to handle Escape key to close overlays.
 */
export function useEscapeKey(onEscape: () => void, isActive: boolean) {
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onEscape();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onEscape, isActive]);
}
