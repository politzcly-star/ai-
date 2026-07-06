import { useEffect, useState } from 'react';

/**
 * Hook to detect if we're on a mobile viewport.
 * Returns true when viewport width is 767px or less.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 767;
  });

  useEffect(() => {
    function handleResize() {
      setIsMobile(window.innerWidth <= 767);
    }

    window.addEventListener('resize', handleResize, { passive: true });
    handleResize();

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isMobile;
}

/**
 * Hook to detect if we're on a tablet viewport.
 * Returns true when viewport width is between 768px and 1279px.
 */
export function useIsTablet(): boolean {
  const [isTablet, setIsTablet] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768 && window.innerWidth <= 1279;
  });

  useEffect(() => {
    function handleResize() {
      const width = window.innerWidth;
      setIsTablet(width >= 768 && width <= 1279);
    }

    window.addEventListener('resize', handleResize, { passive: true });
    handleResize();

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isTablet;
}
