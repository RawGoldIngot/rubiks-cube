import { useRegisterSW } from 'virtual:pwa-register/react';

export function ReloadPrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      console.log('SW registered:', r);
    },
    onRegisterError(error) {
      console.error('SW registration error:', error);
    },
  });

  const close = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
  };

  if (!offlineReady && !needRefresh) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 p-4 flex items-center justify-between bg-[#1e293b] text-white rounded-lg">
      <div className="flex items-center gap-2">
        <div>
          {offlineReady
            ? 'Did you know you can play with the cube offline?'
            : 'I just updated this app; please reload'}
        </div>
        {needRefresh && (
          <button
            onClick={() => updateServiceWorker(true)}
            className="pointer-events-auto rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 cursor-pointer motion-safe:transition hover:bg-indigo-400 active:scale-95"
          >
            Reload
          </button>
        )}
      </div>
      <button
        onClick={close}
        className="pointer-events-auto rounded-lg p-1.5 text-slate-400 motion-safe:transition hover:bg-white/10 hover:text-white"
      >
        &#x2715;
      </button>
    </div>
  );
}
