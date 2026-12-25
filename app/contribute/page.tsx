import Link from 'next/link';
import { ContributionCopy } from '@/components/contribution-copy';
import { localityCoverage } from '@/lib/directory-places';
import { ActionIcon } from '@/components/action-icon';
import { StreamedAnchor } from '@/components/streamed-anchor';
import { categoryById, villages } from '@/lib/data';
import { contributionHref, contributionLabel, contributionScope, firstListingInvites, type ContributionParams } from '@/lib/directory-contribution';
import { findReportable, normalizeLocalText } from '@/lib/local-filters';
import { buildPageMetadata } from '@/lib/metadata';
import { getPublicDirectoryListings } from '@/lib/public-directory';
import styles from './contribute.module.css';

type Props = { searchParams: Promise<ContributionParams & { q?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props) {
  return buildPageMetadata({
    title: 'إضافة نشاط أو تصحيح بياناته في العسيرات',
    description: 'ابحث عن اسم النشاط في قريتك، واقترح تصحيح رقم التليفون أو العنوان أو المواعيد، أو أرسل نشاطك الجديد للمراجعة.',
    path: '/contribute',
    noIndex: Object.keys(await searchParams).length > 0,
  });
}

export default async function ContributePage({ searchParams }: Props) {
  const params = await searchParams;
  const q = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim().slice(0, 100) ?? '';
  const choice = Array.isArray(params.village) ? params.village[0] : params.village;
  const village = villages.find(item => item.name === choice)?.name ?? '';
  const scope = contributionScope({ ...params, village });
  const hint = contributionLabel(scope);
  const ready = normalizeLocalText(q).length >= 2;
  const results = ready ? findReportable(await getPublicDirectoryListings(), q, village) : [];
  const catalog = !hint && params.q === undefined
    ? await getPublicDirectoryListings(true).catch(() => null) : null;
  const invites = firstListingInvites(catalog?.length ? localityCoverage(catalog) : null);
  return (
    <main id="main-content" className={styles.page}>
      <div className="shell">
        <nav aria-label="مسار الصفحة"><Link href="/">الرئيسية</Link> / <Link href="/directory">الدليل</Link></nav>
        <header className={styles.heading}>
          <span>من أهل البلد، لأهل البلد</span>
          <h1>أضف نشاطك أو صحّح معلومة</h1>
          {hint && <div className={styles.scope}>
            <strong>{hint}</strong>
            <span>ابحث عن اسم النشاط الأول عشان نتجنب التكرار. تقدر تعدّل الاختيارات عند الإضافة.</span>
            <Link prefetch={false} href={contributionHref(scope, true)}>أضف نشاطك للمراجعة ←</Link>
          </div>}
          <p>دور بالاسم الأول عشان نتجنّب التكرار. لو لقيت النشاط، تقدر تقترح رقم أو عنوان أو مواعيد أدق.</p>
        </header>
        <div className={styles.layout}>
          <section className={styles.lookup} aria-labelledby="lookup-title">
            <h2 id="lookup-title">النشاط موجود في الدليل؟</h2>
            <form action="/contribute#matches" method="get" role="search" key={JSON.stringify([q, village])}>
              {scope.locality && <input type="hidden" name="locality" value={scope.locality} />}
              {scope.category && <input type="hidden" name="category" value={scope.category} />}
              {scope.service && <input type="hidden" name="service" value={scope.service} />}
              <label>اسم النشاط
                <input name="q" type="search" placeholder="اكتب الاسم أو جزء منه" defaultValue={q}
                  minLength={2} maxLength={100} required />
              </label>
              <label>القرية
                <select name="village" defaultValue={village}>
                  <option value="">كل العسيرات</option>
                  {villages.map(({ name, slug }) => (
                    <option key={slug} value={name}>{name === 'مركز العسيرات' ? 'بدون قرية محددة' : name}</option>
                  ))}
                </select>
              </label>
              <button type="submit">ابحث</button>
            </form>
            <div id="matches" className={styles.matches}>
              <StreamedAnchor id="matches" />
              {params.q !== undefined ? (
                <>
                  <div className={styles.summary}>
                    <strong role="status">{!ready ? 'اكتب حرفين على الأقل' : results.length
                      ? `${results.length.toLocaleString('ar-EG')} نتيجة لاسم «${q}»`
                      : 'ملقيناش نشاط بالاسم ده في النطاق اللي اخترته'}</strong>
                    <Link prefetch={false} href="/contribute">مسح</Link>
                  </div>
                  {results.length > 10 && <p>بنعرض أول ١٠ نتائج. اكتب جزء أطول من الاسم أو اختار القرية لتحديد النشاط.</p>}
                  {ready && !results.length && <p>جرّب جزء أصغر من الاسم أو ابحث في كل القرى قبل تقديم نشاط جديد.</p>}
                  {results.slice(0, 10).map(item => (
                    <article key={item.id}>
                      <div>
                        <Link prefetch={false} href={`/listing/${encodeURIComponent(item.slug)}`}>{item.title}</Link>
                        <small>{categoryById[item.category].shortLabel} · {item.village}</small>
                        <small>{item.location}</small>
                      </div>
                      <Link prefetch={false} href={`/listing/${encodeURIComponent(item.slug)}#correct-data`}>اقترح تصحيحًا</Link>
                    </article>
                  ))}
                </>
              ) : <p>تقدر تبحث من غير حساب. إرسال التصحيح بيحتاج تسجيل الدخول وتأكيد البريد الإلكتروني.</p>}
            </div>
          </section>
          <aside className={styles.add}>
            <ActionIcon name="add" />
            <h2>نشاطك لسه مش موجود؟</h2>
            <p>جهّز اسم النشاط، نوع الخدمة، رقم التواصل اللي هتنشره ووصف قصير لشغلك. الصورة والعنوان بيساعدوا الناس يعرفوا المكان.</p>
            <Link prefetch={false} href={contributionHref(scope, true)}>أضف نشاطًا جديدًا <ActionIcon name="arrow" /></Link>
            <small>سجّل دخولك وتابع حالة طلبك من «طلباتي». بنراجع الإضافات والتصحيحات قبل النشر.</small>
          </aside>
        </div>
        {!!invites.length && <section className={styles.calls} aria-labelledby="calls-title" id="first-listings">
          <StreamedAnchor id="first-listings" />
          <h2 id="calls-title">ساعدنا نوثّق أول نشاط في النجع</h2>
          <p>لسه ما عندناش نشاط مسجّل بعنوان واضح في الأماكن دي. لو تعرف صاحب محل أو ورشة هناك، انسخ الدعوة وابعتها له عشان يضيف بياناته بنفسه.</p>
          <div className={styles.places}>
            {invites.map(item => <article key={item.locality}>
              <span>قرية {item.village}</span>
              <h3>{item.locality}</h3>
              <Link href={contributionHref(item)} rel="nofollow" prefetch={false}>أضف نشاطك هنا ←</Link>
              <ContributionCopy scope={item} />
            </article>)}
          </div>
        </section>}
      </div>
    </main>
  );
}
