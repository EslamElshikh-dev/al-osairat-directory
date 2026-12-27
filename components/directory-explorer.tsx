import { recoveryOptions } from '@/lib/directory-recovery';
import { identifyLocality, namedLocality } from '@/lib/directory-places';
import { contributionHref } from '@/lib/directory-contribution';
import { requestedService } from '@/lib/directory-specialties';
import { DirectoryRecovery } from './directory-recovery';
import { isFamilyQuery } from '@/lib/family-search';
import Link from 'next/link';
import { categories, villages, type DirectoryCategory, type DirectoryListing } from '@/lib/data';
import { contactOptions, createDirectoryHref, type DirectoryQueryResult } from '@/lib/directory-query';
import { inferCategory } from '@/lib/directory-demand-intelligence';
import {
  getTransportDestinationLabel,
  getTransportVehicleLabel,
  transportDestinationFilters,
  transportVehicleFilters,
} from '@/lib/transport-filters';
import { ContactIcon } from './contact-icon';
import reach from './directory-contact.module.css';
import { ListingCard } from './listing-card';
import { listingPreview } from '@/lib/listing-preview';
import { siteConfig } from '@/lib/site';
import { DirectoryResults } from './directory-results';
import { BrandMark } from './brand-mark';
import { ActionIcon } from './action-icon';
import { CategoryVisual } from './category-visual';
import { DirectorySearchTelemetry } from './directory-search-telemetry';
import { StreamedAnchor } from './streamed-anchor';

function pageNumbers(current: number, total: number) {
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
  const values = new Set([1, total, current - 1, current, current + 1]);
  return Array.from(values)
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);
}

export function DirectoryExplorer({
  category,
  query = '',
  village = 'all',
  result,
  catalog,
  pathname,
  transportFilters,
}: {
  category?: DirectoryCategory;
  query?: string;
  village?: string;
  result: DirectoryQueryResult;
  catalog: DirectoryListing[];
  pathname: string;
  transportFilters?: { vehicle?: string; destination?: string };
}) {
  const { contact, counts } = result;
  const pages = pageNumbers(result.page, result.totalPages);
  const vehicle = transportFilters?.vehicle || 'all';
  const destination = transportFilters?.destination || 'all';
  const hasTransportFilter = category === 'transport' && (vehicle !== 'all' || destination !== 'all');
  const canReset = Boolean(query || village !== 'all' || hasTransportFilter || contact !== 'all');
  const hasActiveFilter = canReset || Boolean(category);
  const quickVillages = villages.filter((item) => item.name !== 'مركز العسيرات');
  const activeVillage = village !== 'all' ? villages.find((item) => item.name === village) : undefined;
  const local = identifyLocality(query, village);
  const specialty = requestedService(local?.service ?? query);
  const possible = !local && namedLocality(query);
  const contribute = contributionHref({
    village: local?.place.village || village, locality: local?.place.name, category, service: specialty,
  });
  const recovery = !result.total && (local || specialty || (possible && !counts.all))
    ? recoveryOptions(catalog, { query, category, village, contact, vehicle, destination }) : null;
  const suggestedCategory = !category && query ? inferCategory(query, '') : '';

  return (
    <div className="explorer explorer--premium explorer--discovery-v4">
      <DirectorySearchTelemetry
        query={query}
        village={village}
        category={category || 'all'}
        resultCount={result.total}
        page={result.page}
        contact={contact}
        vehicle={vehicle}
        destination={destination}
        pathname={pathname}
      />
      {category === 'transport' && (
        <div className="explorer__toolbar-shell">
          <div className="explorer__toolbar-heading">
            <div>
              <span className="explorer__toolbar-kicker">دليل سواقين العسيرات</span>
              <strong>تصفية سريعة بحسب نوع المركبة والوجهة</strong>
            </div>
            <span className="explorer__toolbar-mark" aria-hidden="true"><BrandMark compact /></span>
          </div>

          <div className="detail-actions" aria-label="تصفية حسب نوع المركبة">
            {transportVehicleFilters.map((item) => (
              <Link
                key={item.value}
                className={`button ${vehicle === item.value ? 'button--primary' : 'button--ghost'}`}
                href={createDirectoryHref(pathname, {
                  contact,
                  query,
                  village,
                  vehicle: item.value,
                  destination,
                })}
                aria-current={vehicle === item.value ? 'true' : undefined}
                prefetch={false}
                rel="nofollow"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="detail-actions" aria-label="تصفية حسب الوجهة">
            {transportDestinationFilters.map((item) => (
              <Link
                key={item.value}
                className={`button ${destination === item.value ? 'button--primary' : 'button--soft'}`}
                href={createDirectoryHref(pathname, {
                  contact,
                  query,
                  village,
                  vehicle,
                  destination: item.value,
                })}
                aria-current={destination === item.value ? 'true' : undefined}
                prefetch={false}
                rel="nofollow"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="explorer__toolbar-shell explorer__toolbar-shell--discovery">
        <div className="explorer__toolbar-heading">
          <div>
            <span className="explorer__toolbar-kicker">بحث وتصفية</span>
            <strong>وصّل للنشاط أو الخدمة في أقل عدد من الخطوات</strong>
          </div>
          <span className="explorer__toolbar-mark" aria-hidden="true"><BrandMark compact /></span>
        </div>

        <form key={JSON.stringify([query, village])} className="explorer__tools" action={`${pathname}#reach-options`} method="get" role="search">
          <div className="search-field">
            <span className="search-field__brand" aria-hidden="true"><BrandMark compact /></span>
            <label className="sr-only" htmlFor={category ? 'directory-search' : 'directory-refine'}>ابحث في الدليل</label>
            <input
              id={category ? 'directory-search' : 'directory-refine'}
              name="q"
              defaultValue={query}
              placeholder={category ? 'ابحث داخل القسم' : 'اسم الخدمة أو المكان'}
              inputMode="search"
              autoComplete="off"
            />
            <span className="search-field__hint">بحث ذكي</span>
            <button type="submit" className="button button--primary">بحث</button>
            {canReset && <Link href={pathname} className="button button--ghost">مسح</Link>}
          </div>

          <label className="select-field" htmlFor="directory-village">
            <span className="select-field__brand" aria-hidden="true"><BrandMark compact /></span>
            <span>القرية</span>
            <select id="directory-village" name="village" defaultValue={village}>
              <option value="all">كل نطاق العسيرات</option>
              {villages.map((item) => <option key={item.slug} value={item.name}>{item.name}</option>)}
            </select>
          </label>

          {contact !== 'all' && <input type="hidden" name="contact" value={contact} />}
          {category === 'transport' && vehicle !== 'all' && <input type="hidden" name="vehicle" value={vehicle} />}
          {category === 'transport' && destination !== 'all' && <input type="hidden" name="destination" value={destination} />}
        </form>

        <nav className="directory-village-rail" aria-label="اختيار سريع للقرية">
          <Link
            href={`${createDirectoryHref(pathname, { query, village: 'all', vehicle, destination, contact })}#reach-options`}
            className={village === 'all' ? 'is-active' : undefined}
            aria-current={village === 'all' ? 'page' : undefined}
          >
            كل العسيرات
          </Link>
          {quickVillages.map((item) => (
            <Link
              key={item.slug}
              href={`${createDirectoryHref(pathname, { query, village: item.name, vehicle, destination, contact })}#reach-options`}
              className={village === item.name ? 'is-active' : undefined}
              aria-current={village === item.name ? 'page' : undefined}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      </div>


      <div className="results-bar results-bar--premium results-bar--discovery">
        <div className="results-bar__identity">
          <span className="results-bar__mark" aria-hidden="true"><BrandMark compact /></span>
          <div><strong>{result.total.toLocaleString('ar-EG')}</strong><span>نتيجة مطابقة</span></div>
        </div>

        <nav className="directory-category-rail" aria-label="التنقل بين تصنيفات الأنشطة">
          <Link
            href={createDirectoryHref('/directory', { query, village, contact })}
            className={`directory-category-chip is-all${!category ? ' is-active' : ''}`}
            aria-current={!category ? 'page' : undefined}
          >
            <svg className="directory-category-chip__grid" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/>
              <rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>
            </svg>
            كل الأقسام
          </Link>
          {categories.map((item) => (
            <Link
              key={item.id}
              href={createDirectoryHref(`/directory/${item.id}`, { query, village, contact })}
              className={`directory-category-chip directory-category-chip--${item.id}${category === item.id ? ' is-active' : ''}`}
              aria-current={category === item.id ? 'page' : undefined}
            >
              <CategoryVisual category={item.id} size="sm" />
              <span>{item.shortLabel}</span>
            </Link>
          ))}
        </nav>

        <div className="results-bar__context results-bar__context--discovery">
          {query && <span>بحث: <b>«{query}»</b></span>}
          {village !== 'all' && <span>القرية: <b>{village}</b></span>}
          {activeVillage && <Link href={`/villages/${activeVillage.slug}`}>صفحة القرية ←</Link>}
          {category && <span>القسم: <b>{categories.find((item) => item.id === category)?.shortLabel}</b></span>}
          {category === 'transport' && vehicle !== 'all' && <span>المركبة: <b>{getTransportVehicleLabel(vehicle)}</b></span>}
          {category === 'transport' && destination !== 'all' && <span>الوجهة: <b>{getTransportDestinationLabel(destination)}</b></span>}
          {result.total > result.pageSize && <span>عرض {result.from.toLocaleString('ar-EG')}–{result.to.toLocaleString('ar-EG')}</span>}
          {canReset && <Link href={pathname}>إلغاء كل الفلاتر</Link>}
        </div>
      </div>

      <section id="reach-options" className={reach.panel} aria-label="تصفية حسب وسيلة الوصول">
        <StreamedAnchor id="reach-options" />
        <div className={reach.heading}>
          <strong>{hasActiveFilter ? [query, activeVillage?.name, category && categories.find(item => item.id === category)?.shortLabel].filter(Boolean).join(' · ') || 'طريقة التواصل' : 'عايز توصل إزاي؟'}</strong>
          <Link prefetch={false} href={contribute}><ActionIcon name="add" />أضف أو صحّح نشاط</Link>
        </div>
        <nav className={reach.choices} aria-label="طرق التواصل والموقع">
          {contactOptions.map(({ value, label }) => (
            <Link
              key={value}
              aria-current={value === contact ? 'true' : undefined}
              href={`${createDirectoryHref(pathname, { query, village, vehicle, destination, contact: value })}#reach-options`}
              prefetch={false}
              rel={value === 'all' ? undefined : 'nofollow'}
            >
              {value !== 'all' && <ContactIcon kind={value} compact />}
              <span>{label}</span><b>{counts[value].toLocaleString('ar-EG')}</b>
            </Link>
          ))}
        </nav>
        {canReset && (
          <div className={reach.summary}>
            <span role="status">{result.total.toLocaleString('ar-EG')} نتيجة</span>
            <a href="#directory-search">تعديل البحث</a>
          </div>
        )}
        {contact === 'whatsapp' && <small>الروابط لأرقام موبايل. تفعيل واتساب على الرقم يرجع لصاحب النشاط.</small>}
      </section>

      {possible && counts.all > 0 && <Link className={reach.place} prefetch={false} rel="nofollow"
        href={createDirectoryHref(pathname, { query: possible.name, village: possible.village, contact, vehicle, destination }) + '#reach-options'}>
        <span>تقصد منطقة <b>{possible.name}</b> التابعة لقرية {possible.village}؟</span>
        <strong>ابحث داخلها ←</strong>
      </Link>}
      {isFamilyQuery(query) && <aside className="family-search-route"><strong>بتدور على عائلات العسيرات؟</strong><p>اطّلع على الأسماء والمعلومات الواردة في سجل العائلات المنشور، مع مصادره وملاحظاته.</p><Link href="/blog/famous-families-al-osairat">افتح سجل عائلات العسيرات</Link></aside>}
      {result.items.length ? (
        <>
          <DirectoryResults from={result.from} to={result.to} total={result.total} quick={hasActiveFilter}
            previews={result.items.map(listingPreview)} siteUrl={siteConfig.url}>
            {result.items.map((listing) => <ListingCard key={listing.id} listing={listing} showContact={contact === 'call'} />)}
          </DirectoryResults>

          {result.totalPages > 1 && (
            <nav className="detail-actions detail-actions--pagination" aria-label="صفحات نتائج الدليل">
              {result.page > 1 && (
                <Link
                  className="button button--ghost"
                  href={`${createDirectoryHref(pathname, { query, village, vehicle, destination, contact, page: result.page - 1 })}#reach-options`}
                  rel="prev"
                >
                  السابق
                </Link>
              )}

              {pages.map((page, index) => {
                const previous = pages[index - 1];
                const showGap = previous && page - previous > 1;
                return (
                  <span key={page} style={{ display: 'contents' }}>
                    {showGap && <span className="pagination-gap" aria-hidden="true">…</span>}
                    <Link
                      className={`button ${page === result.page ? 'button--primary' : 'button--soft'}`}
                      href={`${createDirectoryHref(pathname, { query, village, vehicle, destination, contact, page })}#reach-options`}
                      aria-current={page === result.page ? 'page' : undefined}
                    >
                      {page.toLocaleString('ar-EG')}
                    </Link>
                  </span>
                );
              })}

              {result.page < result.totalPages && (
                <Link
                  className="button button--ghost"
                  href={`${createDirectoryHref(pathname, { query, village, vehicle, destination, contact, page: result.page + 1 })}#reach-options`}
                  rel="next"
                >
                  التالي
                </Link>
              )}
            </nav>
          )}
        </>
      ) : recovery ? (
        <DirectoryRecovery options={recovery} otherContacts={counts.all}
          resetContact={createDirectoryHref(pathname, { query, village, vehicle, destination }) + '#reach-options'} />
      ) : (
        <div className="empty-state empty-state--premium">
          <span className="empty-state__mark" aria-hidden="true"><BrandMark /></span>
          <strong>لا توجد نتائج مطابقة بهذه الدقة</strong>
          <p>{counts.all ? 'فيه نتائج لبحثك بوسائل تواصل تانية.' : 'جرّب اسم أقصر أو وسّع نطاق البحث لقرى تانية.'}</p>
          <div className="detail-actions empty-state__actions">
            {counts.all > 0 && (
              <Link href={`${createDirectoryHref(pathname, { query, village, vehicle, destination })}#reach-options`} className="button button--primary">
                عرض كل النتائج ({counts.all.toLocaleString('ar-EG')})
              </Link>
            )}
            {query && village !== 'all' && (
              <Link
                href={`${createDirectoryHref(pathname, { query, village: 'all', vehicle, destination, contact })}#reach-options`}
                className="button button--primary"
              >
                ابحث عن «{query}» في كل العسيرات
              </Link>
            )}
            {activeVillage && (
              <Link href={`/villages/${activeVillage.slug}`} className="button button--soft">
                استكشف {activeVillage.name}
              </Link>
            )}
            {suggestedCategory && <Link href={`/directory/${suggestedCategory}`} className="button button--primary">استكشف قسم {suggestedCategory === 'crafts' ? 'الحرفيين' : categories.find((item) => item.id === suggestedCategory)?.shortLabel || 'الخدمات'}</Link>}
            {category && (
              <Link href={createDirectoryHref(pathname, { village, vehicle, destination })} className="button button--ghost">
                عرض كل {categories.find((item) => item.id === category)?.shortLabel || 'القسم'}
              </Link>
            )}
            <Link href="/directory" className="button button--ghost">كل الدليل</Link>
            {query && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query} ${village !== 'all' ? village : 'مركز العسيرات'} سوهاج`)}`} target="_blank" rel="noopener noreferrer" className="button button--soft">ابحث على خرائط Google ↗</a>}
            <Link href={contribute} prefetch={false} className="button button--ghost">تعرف نشاط مناسب؟ أضفه للدليل</Link>
          </div>
          {query && <small>نتائج الخرائط مصدر خارجي؛ تحقق من بيانات النشاط قبل التواصل. السجلات المنشورة هنا تُراجع قبل اعتمادها.</small>}
        </div>
      )}
    </div>
  );
}
