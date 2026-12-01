import React, { useEffect, useState, useCallback } from 'react';

export const SwUpdateBanner: React.FC = () => {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let refreshing = false;

    // Reload cleanly once the new service worker takes control
    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    const trackRegistration = (reg: ServiceWorkerRegistration) => {
      // 1. A new worker is already waiting when the page loads
      if (reg.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(reg.waiting);
      }

      // 2. A new worker finishes installing while the user is browsing
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            setWaitingWorker(newWorker);
          }
        });
      });
    };

    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg) trackRegistration(reg);
    });

    // Check for a fresh sw.js whenever a mobile user switches back to this tab
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        navigator.serviceWorker.getRegistration().then((reg) => reg?.update());
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const handleApplyUpdate = useCallback(() => {
    if (!waitingWorker) return;
    setIsUpdating(true);
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }, [waitingWorker]);

  if (!waitingWorker) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 100000,
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        padding: '10px 18px',
        background: 'rgba(10, 10, 10, 0.92)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        border: '1px solid rgba(255, 129, 10, 0.65)',
        borderRadius: '8px',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.85)',
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#e5e5e5',
        letterSpacing: '1px',
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ color: '#ff810a' }}>// NEW_BUILD_READY</span>
      <button
        type="button"
        onClick={handleApplyUpdate}
        disabled={isUpdating}
        style={{
          background: '#ff810a',
          color: '#0a0a0a',
          border: 'none',
          borderRadius: '4px',
          padding: '6px 12px',
          fontFamily: 'monospace',
          fontSize: '11px',
          fontWeight: 700,
          letterSpacing: '1.5px',
          cursor: isUpdating ? 'wait' : 'pointer',
        }}
      >
        {isUpdating ? 'UPDATING...' : 'UPDATE'}
      </button>
    </div>
  );
};