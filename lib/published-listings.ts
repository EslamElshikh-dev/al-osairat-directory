import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/lib/auth/supabase-rest';
import { fetchSupabasePublicJson } from '@/lib/supabase-public-fetch';
import type { DirectoryCategory, DirectoryListing } from '@/lib/data';

type PublishedBusinessRow = {
  listing_id: string;
  slug: string;
  title: string;
  category: DirectoryCategory;
  sub_category: string | null;
  location: string;
  village: string;
  locality: string | null;
  phone: string | null;
  whatsapp: string | null;
  hours: string | null;
  description: string | null;
  google_maps_url: string | null;
  website_url: string | null;
  image_paths: string[];
  published_at: string;
  updated_at: string;
};

export type PublishedListing = DirectoryListing & { publishedAt: string };

function publicHeaders() {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Accept: 'application/json',
  };
}

function serialize(row: PublishedBusinessRow): PublishedListing {
  return {
    id: row.listing_id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    subCategory: row.sub_category || undefined,
    location: row.location,
    village: row.village,
    locality: row.locality || undefined,
    phone: row.phone || undefined,
    whatsapp: row.whatsapp || undefined,
    hours: row.hours || undefined,
    description: row.description || undefined,
    reviewCount: 0,
    source: 'user_collected',
    sourceStatus: 'cross_checked',
    googleMapsUrl: row.google_maps_url || undefined,
    websiteUrl: row.website_url || undefined,
    imagePaths: row.image_paths || [],
    publishedAt: row.published_at,
    lastUpdatedAt: row.updated_at || row.published_at,
  };
}

const publishedSelect = 'listing_id,slug,title,category,sub_category,location,village,locality,phone,whatsapp,hours,description,google_maps_url,website_url,image_paths,published_at,updated_at';

export async function getPublishedListings(filters?: { category?: DirectoryCategory; village?: string; limit?: number; requireComplete?: boolean }) {
  const params = new URLSearchParams({
    select: publishedSelect,
    order: 'published_at.desc',
  });
  if (filters?.limit) params.set('limit', String(Math.min(50, Math.max(1, Math.floor(filters.limit)))));
  if (filters?.category) params.set('category', `eq.${filters.category}`);
  if (filters?.village) params.set('village', `eq.${filters.village}`);

  const rows = await fetchSupabasePublicJson<PublishedBusinessRow[]>(
    `${SUPABASE_URL}/rest/v1/published_businesses?${params.toString()}`,
    { headers: publicHeaders() },
  );

  if (!rows && filters?.requireComplete) throw new Error('Cannot verify published businesses');
  return rows?.map(serialize) || [] as PublishedListing[];
}

export async function getPublishedListingBySlug(slug: string) {
  const params = new URLSearchParams({
    select: publishedSelect,
    slug: `eq.${slug}`,
    limit: '1',
  });
  const rows = await fetchSupabasePublicJson<PublishedBusinessRow[]>(
    `${SUPABASE_URL}/rest/v1/published_businesses?${params.toString()}`,
    { headers: publicHeaders() },
  );
  return rows?.[0] ? serialize(rows[0]) : null;
}

export async function getPublishedListingById(listingId: string) {
  const params = new URLSearchParams({
    select: publishedSelect,
    listing_id: `eq.${listingId}`,
    limit: '1',
  });
  const rows = await fetchSupabasePublicJson<PublishedBusinessRow[]>(
    `${SUPABASE_URL}/rest/v1/published_businesses?${params.toString()}`,
    { headers: publicHeaders() },
  );
  return rows?.[0] ? serialize(rows[0]) : null;
}
