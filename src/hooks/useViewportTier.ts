import { useState, useEffect } from 'react';

export type ViewportTier = 'mobile' | 'tablet' | 'desktop';

function getViewportTier(): ViewportTier {
  if (typeof window === 'undefined') return 'desktop';

  const width = window.innerWidth;
  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  if (width < 640) {
    return 'mobile';
  }

  // Unfolded foldables (e.g. Pixel 10 Pro Fold) & tablets have width >= 768px
  // and either sit below 1280px or report a coarse touch primary pointer
  if (width < 1280 || isCoarsePointer) {
    return 'tablet';
  }

  return 'desktop';
}

export function useViewportTier(): ViewportTier {
  const [tier, setTier] = useState<ViewportTier>(getViewportTier);

  useEffect(() => {
    const updateTier = () => setTier(getViewportTier());

    updateTier();
    window.addEventListener('resize', updateTier);

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;

    mediaQuery?.addEventListener?.('change', updateTier);

    return () => {
      window.removeEventListener('resize', updateTier);
      mediaQuery?.removeEventListener?.('change', updateTier);
    };
  }, []);

  return tier;
}