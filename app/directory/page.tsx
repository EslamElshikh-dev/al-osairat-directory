import { jsonLdStringify } from '@/lib/json-ld';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DirectoryExplorer } from '@/components/directory-explorer';
import { BrandMark } from '@/components/brand-mark';
import { SmartLocalCompass } from '@/components/smart-local-compass';
import { categories, villages } from '@/lib/data';
import { queryDirectoryListings, readDirectoryParams, type DirectorySearchParams } from '@/lib/directory-query';
import { buildPageMetadata } from '@/lib/metadata';
import { getPublicDirectoryListings } from '@/lib/public-directory';
import { getEligibleServiceIntents } from '@/lib/programmatic-seo';
import { buildCollectionStructuredData, isFallbackScope, isFilteredDirectoryState } from '@/lib/seo-growth';
import { getUndercoveredVillages } from '@/lib/discovery';

const directoryTitle = 'الدليل الشامل لخدمات وأنشطة العسيرات';
const directoryDescription = 'ابحث في دليل مركز العسيرات عن الأطباء والصيدليات والمحلات والحرفيين والمطاعم والمحامين وسائر الخدمات المحلية.';


export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<DirectorySearchParams>;
}): Promise<Metadata> {
  const query = readDirectoryParams(await searchParams);
  const page = Math.max(1, Number(query.page || 1) || 1);
  const searchQuery = String(query.q || '').trim();
  const village = String(query.village || '').trim();
  const hasFilters = Boolean(query.contact || searchQuery || (village && village !== 'all'));
  const purePagination = !hasFilters && page > 1;
  if (page > 1) {
    const allListings = await getPublicDirectoryListings();
    const paginationResult = queryDirectoryListings(
      allListings,
      { query: query.q, village: query.village, contact: query.contact, page },
    );
    if (page > paginationResult.totalPages) notFound();
  }
  const title = purePagination
    ? `${directoryTitle} - الصفحة ${page.toLocaleString('ar-EG')}`
    : directoryTitle;
  const description = purePagination
    ? `${directoryDescription} الصفحة ${page.toLocaleString('ar-EG')} من نتائج الدليل.`
    : directoryDescription;

  return buildPageMetadata({
    title,
    description,
    path: '/directory',
    noIndex: hasFilters || page > 1,
    imageAlt: 'الدليل الشامل لخدمات وأنشطة العسيرات',
  });
}

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<DirectorySearchParams>;
}) {
  const params = readDirectoryParams(await searchParams);
  const filtered = isFilteredDirectoryState(params);
  const queryOptions = {
    query: params.q,
    village: params.village,
    contact: params.contact,
    page: Number(params.page || 1),
  };

  const allListings = await getPublicDirectoryListings();
  const result = queryDirectoryListings(allListings, queryOptions);
  const requestedPage = Math.max(1, Number(params.page || 1) || 1);
  if (requestedPage > result.totalPages) notFound();
  const coreVillages = villages.filter((item) => !isFallbackScope(item.name));
  const serviceIntents = getEligibleServiceIntents(allListings);
  const undercoveredVillages = getUndercoveredVillages(allListings, 4);
  const collectionSchema = buildCollectionStructuredData({
    title: directoryTitle,
    description: directoryDescription,
    path: '/directory',
    items: result.items,
    totalItems: result.total,
    page: result.page,
    pageSize: result.pageSize,
    breadcrumbs: [
      { name: 'الرئيسية', path: '' },
      { name: 'الدليل', path: '/directory' },
    ],
  });

  return (
    <main id="main-content" className="page-main interior-redesign directory-discovery-v4">
      <section className="catalog-hero catalog-hero--directory catalog-hero--search-first">
        <div className="shell catalog-hero__grid">
          <div className="catalog-hero__copy">
            <span className="catalog-hero__kicker"><BrandMark compact /> البحث المركزي</span>
            <h1>دليل العسيرات <em>كل اللي بتدور عليه أقرب</em></h1>
            <p>اختار قريتك ودوّر على الخدمة. تقدر تعرض الأماكن اللي لها رقم تليفون أو رابط خريطة.</p>

            <SmartLocalCompass
              variant="catalog"
              key={JSON.stringify([params.q, params.village, result.contact])}
              contact={result.contact}
              villages={coreVillages.map(({ name, slug }) => ({ name, slug }))}
              initialQuery={params.q || ''}
              initialVillage={params.village || 'all'}
            />
          </div>

          <aside className="catalog-hero__summary" aria-label="ملخص الدليل">
            <span className="catalog-hero__summary-label">نظرة سريعة</span>
            <div className="catalog-hero__metrics">
              <span><b>{result.total.toLocaleString('ar-EG')}</b><small>نتيجة حالية</small></span>
              <span><b>{categories.length.toLocaleString('ar-EG')}</b><small>قسمًا</small></span>
              <span><b>{coreVillages.length.toLocaleString('ar-EG')}</b><small>قرى أساسية</small></span>
            </div>
            <div className="catalog-hero__quick-links catalog-hero__quick-links--discovery">
              {categories.slice(0, 6).map((category) => (
                <Link key={category.id} href={`/directory/${category.id}`}>{category.shortLabel}</Link>
              ))}
            </div>
            <Link href="#directory-results" className="catalog-hero__summary-cta">تصفح كل النتائج ↓</Link>
          </aside>
        </div>
      </section>

      <section id="directory-results" className="shell page-section interior-results-section directory-results-v4">
        <DirectoryExplorer
          catalog={allListings}
          query={params.q || ''}
          village={params.village || 'all'}
          result={result}
          pathname="/directory"
        />
      </section>

      {undercoveredVillages.length > 0 && (
        <section className="shell discovery-balance-strip" aria-labelledby="directory-balance-title">
          <div className="discovery-balance-strip__heading">
            <span>تغطية متوازنة</span>
            <h2 id="directory-balance-title">خدمات في قرى تانية قريبة منك</h2>
            <p>لو ملقتش طلبك في قريتك، شوف المتاح في القرى دي.</p>
          </div>
          <nav className="discovery-balance-strip__grid" aria-label="قرى أقل تغطية في دليل العسيرات">
            {undercoveredVillages.map(({ village, listingCount, categoryCount }) => (
              <Link key={village.slug} href={`/villages/${village.slug}`}>
                <strong>{village.name}</strong>
                <span>{listingCount.toLocaleString('ar-EG')} سجل منشور</span>
                <small>{categoryCount.toLocaleString('ar-EG')} أقسام متاحة</small>
                <b aria-hidden="true">←</b>
              </Link>
            ))}
          </nav>
        </section>
      )}

      {serviceIntents.length > 0 && (
        <section className="shell seo-growth-hub seo-growth-hub--compact" aria-labelledby="directory-service-intents-title">
          <div className="seo-growth-hub__heading">
            <span>بحث حسب الخدمة</span>
            <h2 id="directory-service-intents-title">اختار التخصص اللي محتاجه</h2>
            <p>شوف مقدّمي الخدمة وأماكنهم ووسائل التواصل المتاحة لكل واحد.</p>
          </div>
          <nav className="seo-growth-hub__links" aria-label="خدمات متخصصة في دليل العسيرات">
            {serviceIntents.map(({ intent, listings: matched }) => (
              <Link key={intent.id} href={`/services/${intent.id}`}>
                <span>{intent.label}</span><small>{matched.length.toLocaleString('ar-EG')} سجل</small>
              </Link>
            ))}
            <Link href="/services"><span>كل الصفحات المتخصصة</span><small>استكشف حسب التخصص</small></Link>
          </nav>
        </section>
      )}

      <section className="shell seo-growth-hub" aria-labelledby="directory-discovery-title">
        <div className="seo-growth-hub__heading">
          <span>روابط استكشاف مباشرة</span>
          <h2 id="directory-discovery-title">استكشف الدليل حسب القسم أو القرية</h2>
          <p>اختار قسم عشان تقارن بين الخدمات، أو افتح صفحة قريتك عشان تشوف كل اللي فيها.</p>
        </div>
        <div className="seo-growth-hub__columns">
          <nav aria-label="أقسام دليل العسيرات">
            <strong>الأقسام</strong>
            <div>{categories.filter((category) => category.id !== 'emergency').map((category) => <Link key={category.id} href={`/directory/${category.id}`}>{category.label}</Link>)}</div>
          </nav>
          <nav aria-label="قرى مركز العسيرات">
            <strong>القرى</strong>
            <div>{coreVillages.map((village) => <Link key={village.slug} href={`/villages/${encodeURIComponent(village.slug)}`}>دليل {village.name}</Link>)}</div>
          </nav>
        </div>
      </section>

      {!filtered && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdStringify(collectionSchema) }} />}
    </main>
  );
}
