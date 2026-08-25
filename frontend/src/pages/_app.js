import { useEffect } from 'react';
import '@/styles/globals.css';
import { AuthProvider } from '@/lib/authContext';
import { ToastProvider } from '@/lib/toastContext';
import InstallPrompt from '@/components/InstallPrompt';

export default function App({ Component, pageProps }) {
  useEffect(() => {
    // Registered once, globally — the service worker only caches the
    // static app shell (see public/sw.js); it never touches API or
    // socket traffic, so this has no effect on live chat data.
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return (
    <AuthProvider>
      <ToastProvider>
        <Component {...pageProps} />
        <InstallPrompt />
      </ToastProvider>
    </AuthProvider>
  );
}
