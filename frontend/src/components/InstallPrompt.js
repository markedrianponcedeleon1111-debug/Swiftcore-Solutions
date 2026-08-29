import { useEffect, useState } from 'react';

const DISMISS_KEY = 'swiftcore_install_dismissed';

function isIos() {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !window.MSStream;
}

function isAndroid() {
  if (typeof window === 'undefined') return false;
  return /android/i.test(window.navigator.userAgent);
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [showBrowserHint, setShowBrowserHint] = useState(false);
  const [dismissed, setDismissed] = useState(true); // default hidden until checked, avoids a flash

  useEffect(() => {
    if (isStandalone() || localStorage.getItem(DISMISS_KEY)) return;
    setDismissed(false);

    if (isIos()) {
      setShowIosHint(true);
      return;
    }

    // Firefox and some desktop/mobile browsers do not emit
    // beforeinstallprompt. Show their menu-based instructions only after the
    // native prompt had a chance to arrive.
    const fallbackTimer = window.setTimeout(() => setShowBrowserHint(true), 1200);

    // Chrome/Edge/Android fire this instead of showing their own UI,
    // so we can offer a custom, on-brand install banner.
    function handleBeforeInstallPrompt(e) {
      e.preventDefault();
      window.clearTimeout(fallbackTimer);
      setShowBrowserHint(false);
      setDeferredPrompt(e);
    }
    function handleAppInstalled() {
      setDismissed(true);
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  function handleDismiss() {
    setDismissed(true);
    localStorage.setItem(DISMISS_KEY, '1');
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    handleDismiss();
  }

  if (dismissed || (!deferredPrompt && !showIosHint && !showBrowserHint)) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-white shadow-lg border border-gray-100 rounded-xl px-4 py-3 flex items-center gap-3 max-w-sm w-[calc(100%-2rem)]">
      <div className="h-9 w-9 rounded-lg bg-brand text-white flex items-center justify-center font-bold text-sm shrink-0">
        S
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-800">Install Swiftcore Solutions</p>
        <p className="text-xs text-gray-500">
          {showIosHint
            ? 'Tap the Share icon, then "Add to Home Screen".'
            : deferredPrompt
              ? 'Add it for quick access and an app-like window.'
              : isAndroid()
                ? 'Open your browser menu, then choose "Install app" or "Add to Home screen".'
                : 'Open your browser menu, then choose "Install Swiftcore Solutions" or "Install app".'}
        </p>
      </div>
      {!showIosHint && (
        <button onClick={handleInstall} className="text-xs font-semibold text-brand shrink-0">
          Install
        </button>
      )}
      <button onClick={handleDismiss} className="text-gray-300 hover:text-gray-500 shrink-0" aria-label="Dismiss">
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
