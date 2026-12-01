import { useState, useEffect } from 'react';

export type ViewportTier = 'mobile' | 'tablet' | 'desktop';

function getViewportTier(): ViewportTier {
  if (typeof window === 'undefined') return 'desktop';

  const width = window.innerWidth;
  const isTouchDevice =
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(any-pointer: coarse)').matches);

  // 1. Candy-bar phones (portrait 360px - 440px)
  if (width < 600) {
    return 'mobile';
  }

  // 2. Unfolded foldables (Pixel 10 Pro Fold), tablets, or DevTools touch simulation
  if (isTouchDevice || width < 1280) {
    return 'tablet';
  }

  // 3. Large non-touch desktop monitors
  return 'desktop';
}

export function useViewportTier(): ViewportTier {
  const [tier, setTier] = useState<ViewportTier>(getViewportTier);

  useEffect(() => {
    const updateTier = () => setTier(getViewportTier());

    updateTier();
    window.addEventListener('resize', updateTier);

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(any-pointer: coarse)')
        : null;
    mq?.addEventListener?.('change', updateTier);

    return () => {
      window.removeEventListener('resize', updateTier);
      mq?.removeEventListener?.('change', updateTier);
    };
  }, []);

  return tier;
}