/** Storage can be unavailable in privacy modes. Keep a stable in-memory fallback. */
const memory = new Map<string, string>();
export function analyticsStorage(kind: 'localStorage' | 'sessionStorage', key: string, value?: string) {
  if (value !== undefined) memory.set(key, value);
  try {
    if (value !== undefined) window[kind].setItem(key, value);
    return window[kind].getItem(key) || memory.get(key) || '';
  } catch { return memory.get(key) || ''; }
}

export function isMeasuredPath(path: string) {
  if (!path.startsWith('/') || /[?#\\]/.test(path)) return false;
  try {
    const decoded = decodeURIComponent(path);
    if (decoded.startsWith('//') || /[?#\\]|[\u0000-\u001f]/.test(decoded)) return false;
    return !/^\/(?:admin|api)(?:\/|$)/i.test(new URL(decoded, 'https://usayrat.online').pathname);
  } catch { return false; }
}

export function newAnalyticsId() {
  return crypto.randomUUID();
}

export const automatedAgent = /bot|crawl|spider|headlesschrome|playwright|puppeteer|lighthouse|pagespeed|facebookexternalhit|whatsapp\/|preview|vercel-screenshot|pingdom|synthetic|prerender|monitoring|curl\/|wget\/|python-requests|go-http-client/i;

export function measurableHost(host: string) {
  return host === 'usayrat.online' || host === 'www.usayrat.online';
}

export function safeAnalyticsTerm(raw: unknown) {
  if (typeof raw !== 'string') return '';
  const value = raw.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().replace(/\s+/g, ' ');
  if (/[@:/]/.test(value) || value.replace(/[^\p{Nd}]/gu, '').length >= 7) return '';
  return value.slice(0, 120);
}

const intentKey = 'osayrat:search-intent-v1';

// Match the exact next destination once, including across native GET form submits.
export function markSearchIntent(href: string, trusted: boolean) {
  if (!trusted || document.visibilityState !== 'visible') return;
  const url = new URL(href, window.location.origin);
  const query = safeAnalyticsTerm(url.searchParams.get('q'));
  if (url.origin !== window.location.origin || !/^\/directory(?:\/|$)/.test(url.pathname)
    || !query || url.searchParams.has('page')) return;
  analyticsStorage('sessionStorage', intentKey, JSON.stringify([url.pathname, query, Date.now()]));
}

export function takeSearchIntent() {
  const pending = analyticsStorage('sessionStorage', intentKey);
  if (!pending) return false;
  analyticsStorage('sessionStorage', intentKey, '');
  try {
    const [path, query, at] = JSON.parse(pending);
    const age = Date.now() - at;
    return path === window.location.pathname && query === safeAnalyticsTerm(new URLSearchParams(window.location.search).get('q'))
      && age >= 0 && age < 30_000;
  } catch { return false; }
}

export type SuggestionScope = { query: string; village: string; contact: string; resultCount: number };

export function recordSuggestion(scope: SuggestionScope | undefined, trusted: boolean, selectionHref: string) {
  if (!trusted || !scope || scope.resultCount < 1 || document.visibilityState !== 'visible') return;
  window.dispatchEvent(new CustomEvent('osayrat:directory-search-result', {
    detail: { ...scope, category: 'all', searchKind: 'suggestion', selectionHref },
  }));
}

// A timer alone, browser-generated scroll restoration and background time do not qualify.
export function observeActiveReading(qualified: () => void) {
  let elapsed = 0;
  let started: number | null = null;
  let interacted = false;
  let timer: number | undefined;
  const inputs = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
  function stop() {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', visibility);
    for (const type of inputs) document.removeEventListener(type, interact, true);
  }
  function check() {
    if (started === null || document.visibilityState !== 'visible' || !interacted) return;
    window.clearTimeout(timer);
    const remaining = 10_000 - (elapsed + performance.now() - started);
    if (remaining > 0) { timer = window.setTimeout(check, Math.ceil(remaining)); return; }
    stop();
    qualified();
  }
  function visibility() {
    if (started !== null) elapsed += performance.now() - started;
    started = document.visibilityState === 'visible' ? performance.now() : null;
    window.clearTimeout(timer);
    check();
  }
  function interact(event: Event) {
    if (interacted || !event.isTrusted || started === null || document.visibilityState !== 'visible') return;
    interacted = true;
    check();
  }
  document.addEventListener('visibilitychange', visibility);
  for (const type of inputs) document.addEventListener(type, interact, { passive: true, capture: true });
  visibility();
  return stop;
}
