import { applyListingOverrides } from '@/lib/listing-overrides';
import { getPublishedListings } from '@/lib/published-listings';
import { queryCanonicalDirectory } from '@/lib/directory-repository';
import {
  mergeDirectoryListings,
  queryDirectoryListings,
} from '@/lib/directory-query';
import { categoryById, listings } from '@/lib/data';
import { emergency } from '@/lib/data/emergency';
import type { DirectoryListing } from '@/lib/types';
import type { SandRoutePlan } from './intent';
import { cleanGroundingValue } from './safety';
import { googleMapsHref, hasListingMap, whatsappHref } from '@/lib/site';
import { normalizeGoogleMapsUrl } from '@/lib/business-submission-validation';
import type { SandGrounding, SandResult } from './types';

const MAX_RESULTS = 5;

function sourceLabel(listing: DirectoryListing) {
  if (listing.sourceStatus === 'google_verified') return 'موثق من Google Maps';
  if (listing.sourceStatus === 'cross_checked') return 'تمت مراجعته من أكثر من مصدر';
  if (listing.sourceStatus === 'needs_review') return 'قيد المراجعة';
  return 'مصدر محلي مسجل';
}

export function toSandResult(listing: DirectoryListing, contact?: SandRoutePlan['contact']): SandResult {
  // A URL is atomic. Truncation can remove the place id after an encoded Arabic title.
  const pinned = hasListingMap(listing);
  const map = normalizeGoogleMapsUrl(pinned ? googleMapsHref(listing) : listing.googleMapsUrl);
  const suggestedWhatsApp = contact === 'whatsapp' && !listing.whatsapp && Boolean(whatsappHref(listing));
  return {
    id: listing.id,
    slug: listing.slug,
    title: cleanGroundingValue(listing.title, 120),
    category: listing.category,
    categoryLabel: cleanGroundingValue(categoryById[listing.category]?.shortLabel || 'خدمة', 50),
    village: cleanGroundingValue(listing.village, 80),
    location: cleanGroundingValue(listing.location, 160),
    description: cleanGroundingValue(listing.description, 220) || undefined,
    phone: cleanGroundingValue(listing.phone, 30) || undefined,
    whatsapp: cleanGroundingValue(listing.whatsapp, 30) || undefined,
    ...(suggestedWhatsApp ? { suggestedWhatsApp: true } : {}),
    googleMapsUrl: map && map.length <= 2048 ? map : undefined,
    ...(map && !pinned ? { mapIsSearch: true } : {}),
    hours: cleanGroundingValue(listing.hours, 100) || undefined,
    href: `/listing/${encodeURIComponent(listing.slug)}`,
    sourceLabel: sourceLabel(listing),
    lastUpdatedAt: listing.lastUpdatedAt,
  };
}

export async function getSandDirectoryGrounding(plan: SandRoutePlan): Promise<SandGrounding> {
  const { category, village, query } = plan;
  const options = {
    query: query || undefined,
    category,
    village,
    page: 1,
    pageSize: MAX_RESULTS,
    excludeEmergency: true,
    contact: plan.contact,
  };

  let canonical = await queryCanonicalDirectory(options);
  // Retain an exact listing's details when its requested action is unavailable.
  if (canonical && !canonical.total && plan.contact) {
    canonical = await queryCanonicalDirectory({ ...options, contact: undefined });
  }
  if (canonical) {
    return {
      source: 'supabase',
      query,
      total: canonical.total,
      results: canonical.items.slice(0, MAX_RESULTS).map(item => toSandResult(item, plan.contact)),
    };
  }

  const [published, overridden] = await Promise.all([
    getPublishedListings(),
    applyListingOverrides(listings),
  ]);
  const merged = mergeDirectoryListings(overridden, published);
  const preferred = queryDirectoryListings(merged, options);
  const local = !preferred.total && plan.contact
    ? queryDirectoryListings(merged, { ...options, contact: undefined })
    : preferred;

  return {
    source: 'local_snapshot',
    query,
    total: local.total,
    results: local.items.slice(0, MAX_RESULTS).map(item => toSandResult(item, plan.contact)),
  };
}

export function getSandEmergencyGrounding(): SandGrounding {
  return {
    source: 'static_emergency',
    query: 'طوارئ',
    total: emergency.length,
    results: emergency.map(item => toSandResult(item)),
  };
}
