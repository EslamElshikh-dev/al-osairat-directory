import { analyticsStorage } from './operational-analytics';

const transferKey = 'osayrat:selected-search-result';
const windowMs = 10 * 60_000;
export const eventUuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

type Search = { id: string; at: number };
type Result = Search & { path: string };

function current(search: Search) {
  const age = Date.now() - search.at;
  return eventUuid.test(search.id) && age >= 0 && age < windowMs;
}

function listingPath(href: string) {
  try {
    const url = new URL(href, window.location.origin);
    const path = decodeURIComponent(url.pathname).replace(/\/$/, '');
    if (url.origin === window.location.origin && /^\/listing\/[^/?#\\]+$/.test(path)) return path;
  } catch { /* Ignore malformed destinations. */ }
}

// Retain a results URL only in the mounted tracker. A full navigation needs
// just the search UUID, timestamp and exact public listing path, used once.
export function createSearchJourney() {
  let results: Result | undefined;
  let detail: Result | undefined;
  const here = () => window.location.pathname + window.location.search;

  function select(search: Search, href: string) {
    const path = listingPath(href);
    if (!path || !current(search)) return;
    analyticsStorage('sessionStorage', transferKey, JSON.stringify({
      id: search.id, at: search.at, selected: Date.now(), path,
    }));
  }

  return {
    start(id?: string, suggestionHref?: string) {
      results = undefined;
      analyticsStorage('sessionStorage', transferKey, '');
      if (!id) return;
      const search = { id, at: Date.now() };
      if (suggestionHref) select(search, suggestionHref);
      else results = { ...search, path: here() };
    },
    choose(href: string) {
      if (results?.path === here()) select(results, href);
    },
    arrive() {
      results = undefined;
      detail = undefined;
      const raw = analyticsStorage('sessionStorage', transferKey);
      if (!raw) return;
      analyticsStorage('sessionStorage', transferKey, '');
      try {
        const next = JSON.parse(raw);
        const age = Date.now() - next.selected;
        const path = listingPath(window.location.pathname);
        if (path && next.path === path && age >= 0 && age < 30_000 && current(next)) {
          detail = { id: next.id, at: next.at, path };
          return detail.id;
        }
      } catch { /* An expired selection must never interrupt navigation. */ }
    },
    fromResults() {
      if (results && results.path === here() && current(results)) return results.id;
    },
    fromDetail() {
      if (detail && detail.path === listingPath(window.location.pathname) && current(detail)) return detail.id;
    },
  };
}
