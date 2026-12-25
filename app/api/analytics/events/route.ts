import { NextResponse } from 'next/server';
import { eventUuid } from '@/lib/search-journey';
import { categories, listings, villageBySlug, villages } from '@/lib/data';
import { getPublishedListingById, getPublishedListingBySlug } from '@/lib/published-listings';
import {
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  sameOrigin,
} from '@/lib/auth/supabase-rest';
import { normalizeRouteSlug } from '@/lib/site';
import { normalizeDirectoryContact } from '@/lib/directory-query';
import { normalizeTransportDestinationFilter, normalizeTransportVehicleFilter } from '@/lib/transport-filters';
import { automatedAgent, isMeasuredPath, measurableHost, safeAnalyticsTerm } from '@/lib/operational-analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const allowedEvents = new Set([
  'page_view',
  'engaged_visit',
  'directory_search',
  'view_listing',
  'phone_click',
  'whatsapp_click',
  'maps_click',
  'favorite_add',
  'favorite_remove',
]);

const listingOptionalEvents = new Set([
  'page_view',
  'engaged_visit',
  'directory_search',
  'phone_click',
  'whatsapp_click',
  'maps_click',
]);

const villageNames = new Set(villages.map(item => item.name));
const categoryIds = new Set<string>(categories.map((item) => item.id));

type ResolvedListing = {
  listingId: string;
  listingSlug: string;
  village: string;
  category: string;
};

function emptyListing(listingSlug = ''): ResolvedListing {
  return { listingId: '', listingSlug, village: '', category: '' };
}

function clean(value: unknown, maxLength: number) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function safeUrl(value: unknown, maxLength = 500) {
  const raw = clean(value, maxLength);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

function decodeSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function inferPathContext(sourcePath: string) {
  const parts = sourcePath.split('/').filter(Boolean).map(decodeSegment);
  let village = '';
  let category = '';

  if (parts[0] === 'directory' && parts[1] && categoryIds.has(parts[1] as never)) {
    category = parts[1];
  }

  if (parts[0] === 'villages' && parts[1]) {
    const villageInfo = villageBySlug[normalizeRouteSlug(parts[1])];
    village = villageInfo?.name || '';
    if (parts[2] && categoryIds.has(parts[2] as never)) category = parts[2];
  }

  if (parts[0] === 'emergency') category = 'emergency';
  if (parts[0] === 'transport') category = 'transport';

  return { village, category };
}

async function resolveListing(eventType: string, listingId: string, listingSlug: string): Promise<ResolvedListing> {
  if (listingId) {
    const staticListing = listings.find((item) => item.id === listingId);
    if (staticListing) {
      return {
        listingId: staticListing.id,
        listingSlug: staticListing.slug,
        village: staticListing.village,
        category: staticListing.category,
      };
    }

    const publishedById = await getPublishedListingById(listingId).catch(() => null);
    if (publishedById) {
      return {
        listingId: publishedById.id,
        listingSlug: publishedById.slug,
        village: publishedById.village,
        category: publishedById.category,
      };
    }
  }

  if (!listingSlug || eventType === 'directory_search') return emptyListing(listingSlug);

  const normalizedSlug = normalizeRouteSlug(listingSlug);
  const staticListing = listings.find((item) => item.slug === normalizedSlug);
  if (staticListing) {
    return {
      listingId: staticListing.id,
      listingSlug: staticListing.slug,
      village: staticListing.village,
      category: staticListing.category,
    };
  }

  const published = await getPublishedListingBySlug(normalizedSlug).catch(() => null);
  return published
    ? {
        listingId: published.id,
        listingSlug: published.slug,
        village: published.village,
        category: published.category,
      }
    : emptyListing(normalizedSlug);
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'طلب غير مسموح.' }, { status: 403 });
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'same-site') {
    return NextResponse.json({ error: 'طلب غير مسموح.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const eventType = clean(body?.eventType, 40);
  const sessionId = clean(body?.sessionId, 80);
  const visitorId = clean(body?.visitorId, 80);
  if (
    !allowedEvents.has(eventType)
    || !/^[A-Za-z0-9_-]{8,80}$/.test(sessionId)
    || !/^[A-Za-z0-9_-]{8,80}$/.test(visitorId)
  ) {
    return NextResponse.json({ error: 'حدث غير صالح.' }, { status: 400 });
  }

  const url = new URL(request.url);
  const agent = request.headers.get('user-agent') || '';
  const purpose = request.headers.get('sec-purpose') || request.headers.get('purpose') || '';
  if (!measurableHost(url.hostname) || process.env.VERCEL_ENV === 'preview' || url.protocol !== 'https:'
    || !agent || automatedAgent.test(agent) || /prefetch|prerender|preview/i.test(purpose)) {
    return NextResponse.json({ accepted: false }, { status: 202 });
  }

  const rawPath = clean(body?.sourcePath, 1600);
  if (!isMeasuredPath(rawPath)) return NextResponse.json({ accepted: false }, { status: 202 });
  const sourcePath = rawPath.length > 240 ? decodeSegment(rawPath) : rawPath;
  if (sourcePath.length > 240 || !isMeasuredPath(sourcePath)) {
    return NextResponse.json({ accepted: false }, { status: 202 });
  }

  const search = eventType === 'directory_search';
  const searchTerm = search ? safeAnalyticsTerm(body?.searchTerm) : '';
  const village = clean(body?.village, 100);
  const category = clean(body?.category, 100);
  const searchVillage = villageNames.has(village) ? village : 'all';
  const searchCategory = categoryIds.has(category) ? category : 'all';
  const kind = body?.searchKind === 'intent' || body?.searchKind === 'suggestion' ? body.searchKind : 'navigation';
  const contact = normalizeDirectoryContact(body?.contact);
  const vehicle = searchCategory === 'transport' ? normalizeTransportVehicleFilter(body?.vehicle) : 'all';
  const destination = searchCategory === 'transport' ? normalizeTransportDestinationFilter(body?.destination) : 'all';
  const resultCount = body?.resultCount;
  if (search && (
    (clean(body?.searchTerm, 120) && !searchTerm)
    || (!searchTerm && [searchVillage, contact, vehicle, destination].every(value => value === 'all'))
    || !Number.isInteger(resultCount) || resultCount < 0 || resultCount > 100000
    || (kind === 'suggestion' && resultCount === 0)
  )) return NextResponse.json({ accepted: false }, { status: 202 });

  const listing = search || eventType === 'engaged_visit' ? emptyListing() : await resolveListing(
    eventType,
    clean(body?.listingId, 180),
    clean(body?.listingSlug, 180),
  );

  if (!listingOptionalEvents.has(eventType) && !listing.listingId) {
    return NextResponse.json({ accepted: false }, { status: 202 });
  }

  const eventId = clean(body?.eventId, 37);
  if ((eventId || eventType === 'engaged_visit') && !eventUuid.test(eventId)) {
    return NextResponse.json({ error: 'حدث غير صالح.' }, { status: 400 });
  }
  const pathContext = inferPathContext(sourcePath);
  const eventVillage = search ? (searchVillage === 'all' ? '' : searchVillage) : listing.village || pathContext.village;
  const eventCategory = search ? (searchCategory === 'all' ? '' : searchCategory) : listing.category || pathContext.category;

  // New clients mark only eligible searches. Action IDs are never resolved
  // here: the private report verifies the same visitor, session and time.
  const origin = typeof body?.originSearchId === 'string' ? body.originSearchId : '';
  const trackedSearch = search && body?.linkActions === true && kind !== 'navigation'
    && Array.from(searchTerm).length >= 2 && resultCount > 0;
  const linkedAction = listing.listingId && ['phone_click', 'whatsapp_click', 'maps_click', 'view_listing'].includes(eventType)
    && eventUuid.test(origin) && origin.toLowerCase() !== eventId.toLowerCase();
  const payload = {
    ...(eventId && (trackedSearch || linkedAction) ? { origin_search_id: trackedSearch ? eventId : origin } : {}),
    ...(eventId ? { event_id: eventId } : {}),
    event_type: eventType,
    session_id: sessionId,
    visitor_id: visitorId,
    listing_id: listing.listingId || null,
    listing_slug: listing.listingSlug || null,
    search_term: eventType === 'directory_search' ? searchTerm || null : null,
    village: eventVillage || null,
    category: eventCategory || null,
    result_count: search ? resultCount : null,
    ...(search ? {
      search_kind: kind, search_contact: contact, search_vehicle: vehicle, search_destination: destination,
    } : {}),
    source_path: sourcePath,
    page_url: url.origin + sourcePath,
    referrer: safeUrl(body?.referrer) || null,
    utm_source: safeAnalyticsTerm(body?.utmSource) || null,
    utm_medium: safeAnalyticsTerm(body?.utmMedium) || null,
    utm_campaign: safeAnalyticsTerm(body?.utmCampaign) || null,
    utm_term: safeAnalyticsTerm(body?.utmTerm) || null,
    utm_content: safeAnalyticsTerm(body?.utmContent) || null,
  };

  const response = await fetch(`${SUPABASE_URL}/rest/v1/directory_analytics_events`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);

  // Anonymous tracking is INSERT-only. Postgres ON CONFLICT would also require
  // SELECT permission; keep records private and acknowledge only this unique key.
  if (eventId && response?.status === 409) {
    const failure = await response.json().catch(() => ({}));
    if (failure.code === '23505' && String(failure.message).includes('directory_analytics_event_id_key')) {
      return NextResponse.json({ accepted: true, duplicate: true }, { status: 200 });
    }
  }
  if (!response?.ok) {
    console.error('[directory-analytics] Event write failed', response?.status || 'network');
    return NextResponse.json({ accepted: false, error: 'تعذر تسجيل القياس.' }, { status: 503 });
  }
  return NextResponse.json({ accepted: true }, { status: 201 });
}
