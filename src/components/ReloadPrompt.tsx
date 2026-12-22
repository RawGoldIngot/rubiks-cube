import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

// Check every five minutes
const UPDATE_INTERVAL_MS = 5 * 60 * 1000;

export function ReloadPrompt() {
  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (r) setRegistration(r);
    },
    onRegisterError(error) {
      console.error('SW registration error:', error);
    },
  });

  useEffect(() => {
    if (!registration) return;

    const checkForUpdates = () => {
      if (registration.installing || !navigator.onLine) return;
      registration.update().catch((err) => {
        console.error('SW update check failed:', err);
      });
    };

    // Poll periodically while application is open
    const intervalId = setInterval(checkForUpdates, UPDATE_INTERVAL_MS);

    // Check immediately when the application/tab becomes active
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [registration]);

  if (!needRefresh) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex items-center justify-between gap-4 rounded-lg bg-[#1e293b] p-4 text-white shadow-lg">
      <div className="flex items-center gap-3">
        <span>I just updated this app; please reload</span>
        <button
          onClick={() => updateServiceWorker(true)}
          className="pointer-events-auto cursor-pointer rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 motion-safe:transition hover:bg-indigo-400 active:scale-95"
        >
          Reload
        </button>
      </div>
      <button
        onClick={() => setNeedRefresh(false)}
        aria-label="Close"
        className="pointer-events-auto rounded-lg p-1.5 text-slate-400 motion-safe:transition hover:bg-white/10 hover:text-white"
      >
        &#x2715;
      </button>
    </div>
  );
}
