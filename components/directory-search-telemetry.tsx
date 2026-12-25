'use client';

import { useEffect } from 'react';
import { analyticsStorage, safeAnalyticsTerm, takeSearchIntent } from '@/lib/operational-analytics';

type DirectorySearchTelemetryProps = {
  query: string;
  village: string;
  category: string;
  resultCount: number;
  pathname: string;
  page: number;
  contact: string;
  vehicle: string;
  destination: string;
};

const DEDUPE_WINDOW_MS = 3_000;
const STORAGE_KEY = 'osayrat:last-directory-search-result';

export function DirectorySearchTelemetry({
  query, village, category, resultCount, pathname, page, contact, vehicle, destination,
}: DirectorySearchTelemetryProps) {
  useEffect(() => {
    const cleanQuery = safeAnalyticsTerm(query);
    if (page > 1 || (query.trim() && !cleanQuery) || !Number.isInteger(resultCount) || resultCount < 0) return;
    if (!cleanQuery && village === 'all' && contact === 'all' && vehicle === 'all' && destination === 'all') return;
    const signature = JSON.stringify([pathname,cleanQuery,village,category,contact,vehicle,destination,resultCount]);
    let timer: number | undefined;
    let sent = false;

    function schedule() {
      if (sent || document.visibilityState !== 'visible') return;
      window.clearTimeout(timer);
      // Persist the signature only after dispatch, never on a cancelled render.
      timer = window.setTimeout(() => {
        if (document.visibilityState !== 'visible' || window.location.pathname !== pathname) return;
        const searchKind = takeSearchIntent() ? 'intent' : 'navigation';
        try {
          const previous = JSON.parse(analyticsStorage('sessionStorage', STORAGE_KEY) || '{}');
          if (previous.signature === signature && previous.searchKind === searchKind
            && Date.now() - previous.at < DEDUPE_WINDOW_MS) return;
        } catch { /* Expired storage. */ }
        window.dispatchEvent(new CustomEvent('osayrat:directory-search-result', {
          detail: { query: cleanQuery, village, category, resultCount, contact, vehicle, destination, searchKind },
        }));
        sent = true;
        analyticsStorage('sessionStorage', STORAGE_KEY, JSON.stringify({signature, searchKind, at:Date.now()}));
      }, 0);
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', schedule); };
  }, [category, pathname, query, resultCount, village, page, contact, vehicle, destination]);

  return null;
}
