import { identifyLocality, namedLocality } from '@/lib/directory-places';
import { requestedService, requestedServices } from '@/lib/directory-specialties';
import { contributionHref } from '@/lib/directory-contribution';
import { isFamilyQuery, searchFamilyRegistry } from '@/lib/family-search';
import { NextResponse } from 'next/server';
import { blogArticles } from '@/lib/blog-published';
import { categories, categoryById, villages } from '@/lib/data';
import {
  canonicalizeDirectoryQuery,
  queryDirectoryListings,
  readDirectoryParams,
  createDirectoryHref,
  normalizeDirectoryContact,
} from '@/lib/directory-query';
import { getPublicDirectoryListings } from '@/lib/public-directory';
import { isFallbackScope } from '@/lib/seo-growth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type SearchItem = {
  kind: 'listing' | 'category' | 'village' | 'locality' | 'article' | 'page';
  title: string;
  subtitle: string;
  href: string;
  badge: string;
};

const corePages = [
  { title: 'الدليل الشامل', subtitle: 'كل الأنشطة والخدمات داخل مركز العسيرات', href: '/directory', badge: 'صفحة' },
  { title: 'قرى العسيرات', subtitle: 'تصفح القرى الأساسية والتوابع', href: '/villages', badge: 'صفحة' },
  { title: 'نجوع وتوابع العسيرات', subtitle: 'دليل أسماء النجوع والتوابع مرتبًا حسب القرية الأم', href: '/localities', badge: 'صفحة' },
  { title: 'مدونة العسيرات', subtitle: 'مقالات ومحتوى محلي عن المركز وقراه', href: '/blog', badge: 'صفحة' },
  { title: 'أرقام الطوارئ', subtitle: 'أرقام الطوارئ والخدمات المهمة', href: '/emergency', badge: 'خدمة' },
  { title: 'الخدمات المتخصصة', subtitle: 'صفحات بحث متخصصة ببيانات كافية', href: '/services', badge: 'صفحة' },
  { title: 'أضف نشاطك أو صحح بياناته', subtitle: 'إضافة نشاط وتصحيح رقم أو عنوان', href: '/contribute', badge: 'مساهمة' },
  { title: 'وظائف سوهاج والعسيرات', subtitle: 'فرص عمل وباحثون عن شغل', href: '/jobs#opportunities', badge: 'وظائف' },
  { title: 'أخبار العسيرات', subtitle: 'تغطيات القرى والمركز', href: '/news#latest-news', badge: 'أخبار' },
  { title: 'مجتمع العسيرات', subtitle: 'تقييمات أهل البلد والردود', href: '/community#activity', badge: 'المجتمع' },
];

function searchable(...values: Array<string | undefined>) {
  return canonicalizeDirectoryQuery(values.filter(Boolean).join(' '));
}

function relevance(value: string, normalizedQuery: string) {
  if (!value || !normalizedQuery) return 0;
  if (value === normalizedQuery) return 100;
  if (value.startsWith(normalizedQuery)) return 80;
  if (value.includes(normalizedQuery)) return 60;
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const matched = tokens.filter((token) => value.includes(token)).length;
  return matched ? Math.round((matched / tokens.length) * 45) : 0;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = String(url.searchParams.get('q') || '').trim().slice(0, 100);
  const normalizedQuery = canonicalizeDirectoryQuery(query);

  if (normalizedQuery.length < 2) {
    return NextResponse.json({ query, items: [], total: 0 });
  }

  try {
    if (isFamilyQuery(query)) {
      const familyArticle = blogArticles.find(article => article.slug === 'famous-families-al-osairat');
      const items = familyArticle ? searchFamilyRegistry(familyArticle,query) : [];
      return NextResponse.json({query,items,total:items.length});
    }
    const allListings = await getPublicDirectoryListings();
    const scope = readDirectoryParams({
      q: query, village: url.searchParams.get('village') || undefined,
      contact: url.searchParams.get('contact') || undefined,
    });
    const listingMatches = queryDirectoryListings(allListings, {
      query: scope.q, page: 1, village: scope.village, contact: scope.contact,
    });

    const listingResults: SearchItem[] = listingMatches.items.slice(0, 7).map((listing) => ({
      kind: 'listing',
      title: listing.title,
      subtitle: [listing.subCategory, listing.village].filter(Boolean).join(' · ') || listing.location,
      href: `/listing/${encodeURIComponent(listing.slug)}`,
      badge: categoryById[listing.category]?.shortLabel || 'نشاط',
    }));

    const navigationCandidates: Array<{ score: number; item: SearchItem }> = [];
    const local = identifyLocality(scope.q || '', scope.village);
    const specialty = requestedService(local?.service ?? scope.q ?? '');
    const place = local?.place ?? namedLocality(scope.q || '');
    if (place) {
      navigationCandidates.push({
        score: 300,
        item: {
          kind: 'locality', title: place.name, badge: 'نجع / تابع',
          subtitle: !local ? 'تقصد النجع التابع لقرية ' + place.village + '؟'
            : local.conflict ? 'تابع لقرية ' + place.village + ' · تغيير نطاق البحث'
            : place.village + (listingMatches.total ? ' · عرض النتائج' : ' · استكشف خدمات القرية أو أضف نشاطًا'),
          href: createDirectoryHref('/directory', {
            query: local ? scope.q : place.name, village: place.village, contact: normalizeDirectoryContact(scope.contact),
          }) + '#reach-options',
        },
      });
    }
    if (specialty && !listingMatches.total) {
      navigationCandidates.push({
        score: 220,
        item: {
          kind: 'page', title: 'أضف نشاطك في ' + requestedServices[specialty].label, badge: 'مساهمة',
          subtitle: 'مفيش نتيجة مطابقة للاختيار ده. الإضافة بتمر بالمراجعة قبل النشر.',
          href: contributionHref({ service: specialty, village: local?.place.village || scope.village, locality: local?.place.name }),
        },
      });
    }

    for (const category of categories) {
      const score = relevance(searchable(category.label, category.shortLabel, category.description), normalizedQuery);
      if (score) navigationCandidates.push({
        score: score + 8,
        item: {
          kind: 'category',
          title: category.label,
          subtitle: category.description,
          href: createDirectoryHref(`/directory/${category.id}`, {
            village: scope.village, contact: normalizeDirectoryContact(scope.contact),
          }),
          badge: 'قسم',
        },
      });
    }

    for (const village of villages.filter((item) => !isFallbackScope(item.name))) {
      const score = relevance(searchable(village.name, village.description, ...village.localities), normalizedQuery);
      if (score) navigationCandidates.push({
        score: score + 6,
        item: {
          kind: 'village',
          title: `دليل ${village.name}`,
          subtitle: village.description,
          href: `/villages/${encodeURIComponent(village.slug)}`,
          badge: 'قرية',
        },
      });

      if (local || (scope.village && scope.village !== 'all' && scope.village !== village.name)) continue;
      for (const locality of village.localities) {
        const localityScore = relevance(searchable(locality), normalizedQuery);
        if (localityScore) navigationCandidates.push({
          score: localityScore + 12,
          item: {
            kind: 'locality',
            title: locality,
            subtitle: `نجع أو تابع لقرية ${village.name} في مركز العسيرات`,
            href: createDirectoryHref('/directory', { query: locality, village: village.name,
              contact: normalizeDirectoryContact(scope.contact) }) + '#reach-options',
            badge: 'نجع / تابع',
          },
        });
      }
    }

    for (const article of blogArticles) {
      const sectionContent = article.sections.flatMap((section) => [
        section.heading,
        ...section.paragraphs,
        ...(section.bullets ?? []),
        ...(section.entries?.flatMap((entry) => [entry.name, entry.description]) ?? []),
      ]).join(' ');
      const score = relevance(searchable(article.title, article.seoTitle, article.description, article.category, article.eyebrow, sectionContent), normalizedQuery);
      if (score) navigationCandidates.push({
        score,
        item: {
          kind: 'article',
          title: article.title,
          subtitle: article.description,
          href: `/blog/${article.slug}`,
          badge: 'مقال',
        },
      });
    }

    for (const page of corePages) {
      const score = relevance(searchable(page.title, page.subtitle), normalizedQuery);
      if (score) navigationCandidates.push({
        score,
        item: { kind: 'page', ...page },
      });
    }

    // Suggest the right section for unmet requests without presenting a broad
    // category as though it were a verified matching business.
    if (!listingResults.length) {
      const fallback = [
        { pattern: /اجهزه كهربائيه|ادوات منزليه/, category: 'shops', title: 'استكشف قسم المحلات' },
        { pattern: /سيراميك|بلاط/, category: 'crafts', title: 'استكشف قسم الحرفيين' },
        { pattern: /باطنه|طبيب باطنه/, category: 'doctors', title: 'استكشف قسم الأطباء' },
      ].find((item) => item.pattern.test(normalizedQuery));
      if (fallback) navigationCandidates.push({
        score: 95,
        item: {
          kind: 'category',
          title: fallback.title,
          subtitle: 'بدائل من القسم؛ لا توجد نتيجة مطابقة موثقة لهذا البحث حاليًا.',
          href: `/directory/${fallback.category}`,
          badge: 'اقتراح قسم',
        },
      });
    }

    const seen = new Set(listingResults.map((item) => item.href));
    const navigationResults = navigationCandidates
      .filter(candidate => (!place && !specialty) || candidate.score >= 220)
      .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title, 'ar'))
      .map(({ item }) => item)
      .filter((item) => {
        if (seen.has(item.href)) return false;
        seen.add(item.href);
        return true;
      })
      .slice(0, 5);

    const items = [...listingResults, ...navigationResults].slice(0, 10);
    return NextResponse.json({ query, items, total: items.length, listingScope: {
      query: scope.q || '', village: scope.village || 'all', contact: scope.contact || 'all', resultCount: listingMatches.total,
    } });
  } catch {
    return NextResponse.json({ error: 'تعذر تنفيذ البحث الآن.' }, { status: 500 });
  }
}
