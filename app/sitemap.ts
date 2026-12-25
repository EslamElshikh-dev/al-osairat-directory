import type { MetadataRoute } from 'next';
import { categories, listings, villages } from '@/lib/data';
import { blogArticles } from '@/lib/blog-published';
import { getPublicDirectoryListings } from '@/lib/public-directory';
import { getPublicMemberSlugsForSitemap } from '@/lib/community-profiles';
import { getEligibleServiceIntents, getEligibleVillageCategoryLandings, isVillageHubIndexable, villageCategoryLandingPath } from '@/lib/programmatic-seo';
import { isListingIndexable, listingSitemapPriority } from '@/lib/seo-growth';
import { siteConfig } from '@/lib/site';

type SitemapEntry = MetadataRoute.Sitemap[number];

const absoluteUrl = (path = '') => `${siteConfig.url}${path}`;
const encodedSegment = (value: string) => encodeURIComponent(value);

function latestListingUpdate(items: typeof listings) {
  const dates = items.map((listing) => listing.lastUpdatedAt).filter((value): value is string => Boolean(value)).sort();
  return dates.at(-1);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [allListings, publicMemberSlugs] = await Promise.all([
    getPublicDirectoryListings(),
    getPublicMemberSlugsForSitemap(),
  ]);
  const staticIds = new Set(listings.map((listing) => listing.id));
  const staticDetailListings = allListings.filter((listing) => staticIds.has(listing.id) && listing.category !== 'emergency' && isListingIndexable(listing));
  const eligibleServiceIntents = getEligibleServiceIntents(allListings);
  const eligibleLocalLandings = getEligibleVillageCategoryLandings(allListings);
  const directoryLastModified = latestListingUpdate(allListings);

  const staticPages: SitemapEntry[] = [
    { url: absoluteUrl(), ...(directoryLastModified ? { lastModified: directoryLastModified } : {}), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/directory'), ...(directoryLastModified ? { lastModified: directoryLastModified } : {}), changeFrequency: 'weekly', priority: 0.95 },
    { url: absoluteUrl('/news'), changeFrequency: 'hourly', priority: 0.92 },
    { url: absoluteUrl('/jobs'), changeFrequency: 'daily', priority: 0.8 },
    { url: absoluteUrl('/install'), changeFrequency: 'monthly', priority: 0.5 },
    { url: absoluteUrl('/developer'), changeFrequency: 'monthly', priority: 0.67 },
    { url: absoluteUrl('/blog'), changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/villages'), changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/localities'), changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/members'), changeFrequency: 'weekly', priority: 0.72 },
    { url: absoluteUrl('/community'), changeFrequency: 'daily', priority: 0.76 },
    { url: absoluteUrl('/contribute'), changeFrequency: 'monthly', priority: 0.7 },
    { url: absoluteUrl('/services'), changeFrequency: 'weekly', priority: 0.84 },
    { url: absoluteUrl('/emergency'), changeFrequency: 'monthly', priority: 0.8 },
  ];

  const categoryPages: SitemapEntry[] = categories
    .filter((category) => category.id !== 'emergency')
    .flatMap((category) => {
      const matched = allListings.filter((listing) => listing.category === category.id && listing.sourceStatus !== 'needs_review');
      if (!matched.length) return [];
      const lastModified = latestListingUpdate(matched);
      return [{
        url: absoluteUrl(`/directory/${category.id}`),
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: 'weekly' as const,
        priority: category.id === 'doctors' || category.id === 'pharmacies' ? 0.9 : 0.85,
      }];
    });

  const villagePages: SitemapEntry[] = villages
    .filter((village) => isVillageHubIndexable(allListings, village.name))
    .map((village) => {
      const matched = allListings.filter((listing) => listing.village === village.name && listing.category !== 'emergency');
      const lastModified = latestListingUpdate(matched);
      return {
        url: absoluteUrl(`/villages/${encodedSegment(village.slug)}`),
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: 'weekly',
        priority: 0.85,
      };
    });

  const servicePages: SitemapEntry[] = eligibleServiceIntents.map(({ intent, listings: matched }) => ({
    url: absoluteUrl(`/services/${intent.id}`),
    ...(latestListingUpdate(matched) ? { lastModified: latestListingUpdate(matched) } : {}),
    changeFrequency: 'weekly',
    priority: Math.min(0.88, Number((0.8 + Math.min(matched.length, 12) / 150).toFixed(2))),
  }));

  const localLandingPages: SitemapEntry[] = eligibleLocalLandings
    .filter(({ village }) => village.name !== 'مركز العسيرات')
    .map(({ village, category, listings: matched, averageQuality }) => ({
      url: absoluteUrl(villageCategoryLandingPath(village, category)),
      ...(latestListingUpdate(matched) ? { lastModified: latestListingUpdate(matched) } : {}),
      changeFrequency: 'weekly',
      priority: Math.min(0.87, Number((0.72 + Math.min(matched.length, 12) / 160 + averageQuality / 1000).toFixed(2))),
    }));

  const articlePages: SitemapEntry[] = blogArticles.map((article) => ({
    url: absoluteUrl(`/blog/${article.slug}`),
    lastModified: article.updatedAt,
    changeFrequency: 'monthly',
    priority: 0.85,
  }));

  const staticListingPages: SitemapEntry[] = staticDetailListings.map((listing) => ({
    url: absoluteUrl(`/listing/${encodedSegment(listing.slug)}`),
    ...(listing.lastUpdatedAt ? { lastModified: listing.lastUpdatedAt } : {}),
    changeFrequency: 'monthly',
    priority: listingSitemapPriority(listing),
  }));

  const publishedListingPages: SitemapEntry[] = allListings
    .filter((listing) => !staticIds.has(listing.id))
    .filter(isListingIndexable)
    .map((listing) => ({
      url: absoluteUrl(`/listing/${encodedSegment(listing.slug)}`),
      ...(listing.lastUpdatedAt ? { lastModified: listing.lastUpdatedAt } : {}),
      changeFrequency: 'monthly',
      priority: listingSitemapPriority(listing),
    }));

  const memberPages: SitemapEntry[] = publicMemberSlugs.map((slug) => ({
    url: absoluteUrl('/members/' + encodedSegment(slug)),
    changeFrequency: 'weekly',
    priority: 0.62,
  }));

  const entries = [
    ...staticPages,
    ...categoryPages,
    ...villagePages,
    ...servicePages,
    ...localLandingPages,
    ...articlePages,
    ...memberPages,
    ...staticListingPages,
    ...publishedListingPages,
  ];

  // Keep the sitemap deterministic, quality-gated and protected from duplicate or thin programmatic URLs.
  return Array.from(new Map(entries.map((entry) => [entry.url, entry])).values());
}
