'use client';

import { createSearchJourney } from '@/lib/search-journey';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useReportWebVitals } from 'next/web-vitals';
import { analyticsStorage, automatedAgent, isMeasuredPath, markSearchIntent, measurableHost, newAnalyticsId, observeActiveReading, safeAnalyticsTerm } from '@/lib/operational-analytics';
import {
  initializeAnalyticsQueue,
  isGoogleAnalyticsLoaded,
  trackEvent,
  trackPageViewBeforeGoogleLoads,
} from '@/lib/analytics';

type OperationalEvent = {
  eventType: string;
  listingId?: string;
  listingSlug?: string;
  originSearchId?: string;
  linkActions?: boolean;
  searchTerm?: string;
  village?: string;
  category?: string;
  resultCount?: number;
  searchKind?: 'intent' | 'navigation' | 'suggestion';
  contact?: string;
  vehicle?: string;
  destination?: string;
};

type Attribution = {
  referrer: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmContent: string;
};

type ReportWebVitalsCallback = Parameters<typeof useReportWebVitals>[0];

const reportWebVital: ReportWebVitalsCallback = (metric) => {
  if (typeof window === 'undefined') return;

  const metricName = metric.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 16);
  const rating = metric.rating.replace(/[^a-z0-9]+/g, '_').slice(0, 24);
  if (!metricName || !rating) return;

  const scale = metric.name === 'CLS' ? 1000 : 1;
  trackEvent(`web_vital_${metricName}_${rating}`, {
    value: Math.round(metric.value * scale),
    metric_delta: Math.round(metric.delta * scale),
    metric_id: metric.id.slice(0, 80),
    navigation_type: metric.navigationType,
    non_interaction: true,
  });
};

function classifyLink(href: string) {
  const value = href.trim().toLowerCase();
  if (value.startsWith('tel:')) return 'phone_click';
  if (value.includes('wa.me/') || value.includes('api.whatsapp.com/') || value.includes('whatsapp.com/send')) return 'whatsapp_click';
  if (value.includes('google.com/maps') || value.includes('maps.google.') || value.includes('maps.app.goo.gl') || value.includes('goo.gl/maps')) return 'maps_click';
  return '';
}

function parseJsonBody(body: BodyInit | null | undefined) {
  if (typeof body !== 'string') return {} as Record<string, unknown>;
  try {
    const value = JSON.parse(body);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : {} as Record<string, unknown>;
  } catch {
    return {} as Record<string, unknown>;
  }
}

function stringParam(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 80) : '';
}

function createClientId() {
  return typeof crypto?.randomUUID === 'function'
    ? crypto.randomUUID().replace(/-/g, '')
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 18)}`;
}

function operationalSessionId() {
  if (typeof window === 'undefined') return '';
  const key = 'osayrat:analytics-session';
  const existing = analyticsStorage('sessionStorage', key);
  const lastActive = Number(analyticsStorage('sessionStorage', `${key}:active`));
  analyticsStorage('sessionStorage', `${key}:active`, String(Date.now()));
  if (existing && /^[A-Za-z0-9_-]{8,80}$/.test(existing) && Date.now() - lastActive < 30 * 60_000) return existing;
  const created = createClientId();
  analyticsStorage('sessionStorage', key, created);
  return created;
}

function operationalVisitorId() {
  if (typeof window === 'undefined') return '';
  const key = 'osayrat:analytics-visitor';
  const existing = analyticsStorage('localStorage', key);
  if (existing && /^[A-Za-z0-9_-]{8,80}$/.test(existing)) return existing;
  const created = createClientId();
  analyticsStorage('localStorage', key, created);
  return created;
}

function referringPage() {
  try { return document.referrer ? new URL(document.referrer) : null; } catch { return null; }
}

function getAttribution(): Attribution {
  if (typeof window === 'undefined') {
    return { referrer: '', utmSource: '', utmMedium: '', utmCampaign: '', utmTerm: '', utmContent: '' };
  }

  const key = 'osayrat:analytics-attribution';
  const existing = analyticsStorage('sessionStorage', key);
  if (existing) {
    try {
      const parsed = JSON.parse(existing) as Attribution;
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // Rebuild corrupt attribution below.
    }
  }

  const params = new URLSearchParams(window.location.search);
  const created: Attribution = {
    referrer: referringPage()?.origin ?? '',
    utmSource: safeAnalyticsTerm(params.get('utm_source')),
    utmMedium: safeAnalyticsTerm(params.get('utm_medium')),
    utmCampaign: safeAnalyticsTerm(params.get('utm_campaign')),
    utmTerm: safeAnalyticsTerm(params.get('utm_term')),
    utmContent: safeAnalyticsTerm(params.get('utm_content')),
  };
  analyticsStorage('sessionStorage', key, JSON.stringify(created));
  return created;
}

function sendOperationalEvent(event: OperationalEvent) {
  if (typeof window === 'undefined') return;
  if (!isMeasuredPath(window.location.pathname)) return;
  if (document.visibilityState !== 'visible' || !measurableHost(window.location.hostname)) return;
  if (navigator.webdriver || automatedAgent.test(navigator.userAgent)) return;
  if (Number(analyticsStorage('sessionStorage','osayrat:admin-until')) > Date.now()) return;
  const sessionId = operationalSessionId();
  const visitorId = operationalVisitorId();
  if (!sessionId || !visitorId) return;
  const attribution = getAttribution();
  if (event.eventType === 'engaged_visit') {
    const key = 'osayrat:active-session';
    if (analyticsStorage('sessionStorage', key) === sessionId) return;
    analyticsStorage('sessionStorage', key, sessionId);
  }

  const eventId = newAnalyticsId();
  void window.fetch('/api/analytics/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'same-origin',
    keepalive: true,
    body: JSON.stringify({
      ...event,
      eventId,
      sessionId,
      visitorId,
      sourcePath: window.location.pathname,
      pageUrl: `${window.location.origin}${window.location.pathname}`,
      ...attribution,
    }),
  }).catch(() => null);
  return eventId;
}

function listingSlugFromPath(pathname: string) {
  if (!pathname.startsWith('/listing/')) return '';
  try { return decodeURIComponent(pathname.split('/')[2] || '').slice(0, 180); } catch { return ''; }
}

function trackMutation(path: string, body: Record<string, unknown>) {
  if (path === '/api/auth/register') {
    trackEvent('sign_up', { method: 'password' }, { immediate: true });
    return;
  }
  if (path === '/api/auth/login') {
    trackEvent('login', { method: 'password' }, { immediate: true });
    return;
  }
  if (path === '/api/auth/oauth-complete') {
    trackEvent('login', { method: 'google' }, { immediate: true });
    return;
  }
  if (path === '/api/business-submissions') {
    trackEvent('business_submission', {
      category: stringParam(body.category),
      village: stringParam(body.village),
    }, { immediate: true });
    return;
  }
  if (path === '/api/ownership-claims') {
    trackEvent('ownership_claim', {
      relationship: stringParam(body.relationship),
      proof_method: stringParam(body.proofMethod),
    }, { immediate: true });
    return;
  }
  if (path === '/api/listing-reports') {
    trackEvent('listing_report', {
      report_type: stringParam(body.reportType),
    }, { immediate: true });
    return;
  }
  if (path === '/api/favorites') {
    const action = stringParam(body.action);
    const listingId = stringParam(body.listingId);
    if (action === 'add') {
      trackEvent('favorite_add', { content_type: 'directory_listing' }, { immediate: true });
      if (listingId) sendOperationalEvent({ eventType: 'favorite_add', listingId });
    }
    if (action === 'remove') {
      trackEvent('favorite_remove', { content_type: 'directory_listing' }, { immediate: true });
      if (listingId) sendOperationalEvent({ eventType: 'favorite_remove', listingId });
    }
  }
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  const [journey] = useState(createSearchJourney);
  const previousPageUrl = useRef<string | null>(null);
  const lastMeasuredPath = useRef('');

  useReportWebVitals(reportWebVital);

  useEffect(() => {
    initializeAnalyticsQueue();
    operationalVisitorId();
    operationalSessionId();
    getAttribution();
    previousPageUrl.current = window.location.href;
  }, []);

  useEffect(() => {
    const referrer = referringPage();
    if (/^\/admin(?:\/|$)/.test(pathname) || (referrer?.origin === window.location.origin
      && /^\/admin(?:\/|$)/.test(referrer.pathname))) {
      analyticsStorage('sessionStorage', 'osayrat:admin-until', String(Date.now() + 30 * 60_000));
    }
    const currentUrl = window.location.href;
    const previousUrl = previousPageUrl.current;
    const listingSlug = listingSlugFromPath(pathname);

    if (previousUrl && previousUrl !== currentUrl) {
      if (isGoogleAnalyticsLoaded()) {
        trackEvent('page_view', {
          page_location: currentUrl,
          page_title: document.title,
          page_referrer: previousUrl,
        });
      } else {
        trackPageViewBeforeGoogleLoads(previousUrl);
      }
    }
    previousPageUrl.current = currentUrl;

    const measure = () => {
      if (document.visibilityState !== 'visible' || lastMeasuredPath.current === pathname) return;
      lastMeasuredPath.current = pathname;
      const originSearchId = journey.arrive();
      sendOperationalEvent({ eventType: 'page_view', ...(listingSlug ? { listingSlug } : {}) });
      if (listingSlug) {
        trackEvent('view_listing', { content_type: 'directory_listing' });
        sendOperationalEvent({ eventType: 'view_listing', listingSlug, originSearchId });
      }
    };
    measure();
    document.addEventListener('visibilitychange', measure);
    const stopReading = isMeasuredPath(pathname)
      ? observeActiveReading(() => sendOperationalEvent({ eventType: 'engaged_visit' }))
      : undefined;
    return () => { document.removeEventListener('visibilitychange', measure); stopReading?.(); };
  }, [journey, pathname]);

  useEffect(() => {
    const originalFetch = window.fetch.bind(window);

    const trackedFetch: typeof window.fetch = async (input, init) => {
      const response = await originalFetch(input, init);
      const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();

      if (method === 'POST' && response.ok) {
        try {
          const rawUrl = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
          const path = new URL(rawUrl, window.location.origin).pathname;
          if (path !== '/api/analytics/events') trackMutation(path, parseJsonBody(init?.body));
        } catch {
          // Analytics must never interfere with a successful product action.
        }
      }

      return response;
    };

    window.fetch = trackedFetch;

    function rememberForm(event: SubmitEvent) {
      const form = event.target;
      if (!event.isTrusted || !(form instanceof HTMLFormElement) || form.method !== 'get') return;
      const q = new FormData(form).get('q');
      if (typeof q !== 'string') return;
      const url = new URL(form.action);
      url.searchParams.set('q', q);
      markSearchIntent(url.href, true);
    }

    function handleClick(event: MouseEvent) {
      if (!event.isTrusted) return;
      const target = event.target as Element | null;
      const link = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && link.closest('.smart-compass, .explorer, [data-locality-search], [data-directory-search]')) {
        markSearchIntent(link.href, event.isTrusted);
      }

      const result = link.closest('[data-directory-results] [data-analytics-listing-id]');
      if (result && link.origin === window.location.origin && link.pathname.startsWith('/listing/')
        && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
        && (!link.target || link.target === '_self') && event.button === 0) {
        journey.choose(link.href);
      }

      const newsDetail = stringParam(link.dataset.newsDetail);
      if (newsDetail) {
        trackEvent('news_detail_open', {
          news_id: newsDetail,
          topic: stringParam(link.dataset.newsTopic),
          village: stringParam(link.dataset.newsVillage),
          transport_type: 'beacon',
        }, { immediate: true });
        return;
      }

      const newsSource = stringParam(link.dataset.newsSource);
      if (newsSource) {
        trackEvent('news_source_click', {
          source: newsSource,
          topic: stringParam(link.dataset.newsTopic),
          village: stringParam(link.dataset.newsVillage),
          transport_type: 'beacon',
        }, { immediate: true });
        return;
      }

      const eventName = classifyLink(link.getAttribute('href') || '');
      if (!eventName) return;

      const listingId = link.closest<HTMLElement>('[data-analytics-listing-id]')?.dataset.analyticsListingId;
      const listingSlug = listingId ? '' : listingSlugFromPath(pathname);
      trackEvent(eventName, {
        content_type: listingId || listingSlug ? 'directory_listing' : 'site',
        transport_type: 'beacon',
      }, { immediate: true });
      sendOperationalEvent({
        eventType: eventName,
        originSearchId: result ? journey.fromResults()
          : listingSlug && link.closest('[data-search-detail]') ? journey.fromDetail() : undefined,
        ...(listingId ? { listingId } : {}),
        ...(listingSlug ? { listingSlug } : {}),
      });
    }

    function handleDirectorySearchResult(event: Event) {
      const detail = (event as CustomEvent<{
        query?: string;
        selectionHref?: string;
        village?: string;
        category?: string;
        resultCount?: number;
        searchKind?: OperationalEvent['searchKind'];
        contact?: string;
        vehicle?: string;
        destination?: string;
      }>).detail;
      if (!detail) return;

      const query = safeAnalyticsTerm(detail.query);
      if (detail.query && !query) return;
      const village = String(detail.village || 'all').trim().slice(0, 100) || 'all';
      const category = String(detail.category || 'all').trim().slice(0, 100) || 'all';
      const resultCount = detail.resultCount;
      if (typeof resultCount !== 'number' || !Number.isInteger(resultCount) || resultCount < 0) return;

      if (!query && village === 'all' && ![detail.vehicle,detail.contact,detail.destination].some(value => value && value !== 'all')) return;

      const suggestion = detail.searchKind === 'suggestion';
      const linkActions = query.length >= 2 && resultCount > 0
        && (detail.searchKind === 'intent' || (suggestion && Boolean(detail.selectionHref)));
      const searchId = sendOperationalEvent({
        eventType: 'directory_search',
        linkActions,
        searchTerm: query,
        village,
        category,
        resultCount,
        searchKind: detail.searchKind || 'navigation',
        contact: detail.contact, vehicle: detail.vehicle, destination: detail.destination,
      });

      journey.start(linkActions ? searchId : undefined, suggestion ? detail.selectionHref : undefined);

      if (!query || detail.searchKind === 'navigation') return;
      trackEvent('directory_search', {
        has_query: Boolean(query),
        query_length: Math.min(query.length, 200),
        village_filter: village === 'all' ? 'all' : village.slice(0, 80),
        category_scope: category,
        result_count: Number.isFinite(resultCount) ? Math.max(0, Math.trunc(resultCount)) : 0,
        transport_type: 'beacon',
      }, { immediate: true });
    }

    document.addEventListener('submit', rememberForm, true);
    document.addEventListener('click', handleClick, true);
    window.addEventListener('osayrat:directory-search-result', handleDirectorySearchResult);
    return () => {
      if (window.fetch === trackedFetch) window.fetch = originalFetch;
      document.removeEventListener('submit', rememberForm, true);
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('osayrat:directory-search-result', handleDirectorySearchResult);
    };
  }, [journey, pathname]);

  return null;
}
