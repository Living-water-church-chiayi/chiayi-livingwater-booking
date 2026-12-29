import { useEffect, useState } from 'react';
import { bookingUpdateUrl } from '../utils/bookingVersion';

// LINE and other in-app browsers can restore a page without a service worker.
export function useBookingUpdate() {
  const [updateUrl, setUpdateUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let pending: AbortController | undefined;
    const check = async () => {
      if (document.hidden || !navigator.onLine) return;
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      try {
        const response = await fetch(import.meta.env.BASE_URL + 'version.json', {
          cache: 'no-store', signal: controller.signal,
        });
        if (!response.ok) return;
        const version = await response.json();
        if (!controller.signal.aborted) {
          setUpdateUrl(bookingUpdateUrl(version, import.meta.url, window.location.href));
        }
      } catch {
        // Offline, interrupted and incomplete deployments must not block the calendar.
      }
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) void check();
    };
    void check();
    window.addEventListener('pageshow', restore);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      pending?.abort();
      window.removeEventListener('pageshow', restore);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, []);
  return updateUrl;
}
