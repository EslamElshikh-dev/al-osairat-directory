'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { replaySummary } from '@/lib/coverage-priorities';
import { SearchJourneyReport } from './search-journey-report';
import { ContributionInvite, CoverageReport } from './admin-coverage';
import { StreamedAnchor } from '@/components/streamed-anchor';
import { gapOutcome, type Dashboard, type Phrase, type ReviewedGap } from '@/lib/admin-audience';
import { categories, villages } from '@/lib/data/base';
import { contactOptions, normalizeDirectoryText } from '@/lib/directory-query';
import { isMeasuredPath } from '@/lib/operational-analytics';
import { getTransportDestinationLabel, getTransportVehicleLabel } from '@/lib/transport-filters';
import styles from './admin-discovery-insights.module.css';

const n = (value: number) => value.toLocaleString('ar-EG');
const percent = (part: number, total: number) => total
  ? (part / total).toLocaleString('ar-EG', { style: 'percent', maximumFractionDigits: 1 }) : '—';
const dayName = (value: string) => new Date(value + 'T12:00:00Z').toLocaleDateString('ar-EG',
  { day: 'numeric', month: 'short', weekday: 'short', timeZone: 'Africa/Cairo' });
const dateTime = (value: string) => new Date(value).toLocaleString('ar-EG',
  { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' });
const channels: Record<string, string> = {
  facebook: 'فيسبوك', google: 'جوجل', instagram: 'إنستجرام', whatsapp: 'واتساب', bing: 'بينج',
  tiktok: 'تيك توك', unknown: 'مباشر أو غير معروف', other: 'إحالات أخرى',
};
const pages: Record<string, string> = {
  '/': 'الرئيسية', '/directory': 'دليل الأنشطة', '/news': 'الأخبار', '/jobs': 'الوظائف', '/villages': 'القرى',
  '/account': 'حساب العضو', '/community': 'المجتمع', '/developer': 'عن المطوّر',
};
function pageName(path: string) {
  try { return pages[path] || decodeURI(path); } catch { return path; }
}
const categoryName = (id: string | null) => categories.find(c => c.id === id)?.label;
const area = (village: string) => village === 'all' ? 'من غير قرية محددة' : village;
function phraseLabel(item: Phrase) {
  return [
    area(item.village), categoryName(item.category),
    item.contact !== 'all' && contactOptions.find(c => c.value === item.contact)?.label,
    item.vehicle !== 'all' && getTransportVehicleLabel(item.vehicle),
    item.destination !== 'all' && getTransportDestinationLabel(item.destination),
  ].filter(Boolean).join(' · ');
}
function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return <article><span>{label}</span><strong>{value}</strong><small>{hint}</small></article>;
}

function Table({ title, columns, rows }: { title: string; columns: string[]; rows: ReactNode[][] }) {
  return <section className={styles.card}>
    <h3>{title}</h3>
    {rows.length ? <div className={styles.tableScroll} tabIndex={0} role="region" aria-label={title}>
      <table aria-label={title}>
        <thead><tr>{columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{rows.map(([label, ...values], index) =>
          <tr key={index}><th scope="row">{label}</th>{values.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div> : <p className={styles.empty}>مفيش بيانات كافية في الفترة دي.</p>}
  </section>;
}

function Audience({ data }: { data: Dashboard }) {
  const { audience: a, dailySeries: series } = data;
  const max = Math.max(1, ...series.map(day => day.visitors));
  const views = series.reduce((sum, day) => sum + day.views, 0);
  return <>
    <div className={styles.metrics}>
      <Metric label="متصفحات مختلفة" value={n(a.visitors)} hint="كل متصفح يُحسب مرة في الفترة كلها" />
      <Metric label="زوار متفاعلون" value={n(a.engaged)} hint={a.visitors ? percent(a.engaged, a.visitors) + ' من المتصفحات' : 'بانتظار زيارات'} />
      <Metric label="جلسات التصفح" value={n(a.sessions)} hint={n(a.activeSessions) + ' جلسة فيها تفاعل'} />
      <Metric label="مشاهدات الصفحات" value={n(views)} hint="تشمل تكرار فتح الصفحة" />
    </div>
    <div className={styles.health}>
      <strong>{data.lastPageViewAt ? 'آخر مشاهدة في الفترة ' + dateTime(data.lastPageViewAt) : 'لا توجد مشاهدات في الفترة'}</strong>
      <span>آخر تحديث {dateTime(data.generatedAt)}</span>
      <span>بدأ القياس {dateTime(data.measurementStartedAt)}</span>
    </div>
    <div className={styles.grid}>
      <section className={styles.card}>
        <div className={styles.chartHead}><h3>الزوار يوم بيوم</h3><span className={styles.legend}>الكل <b>المتفاعلون</b></span></div>
        <div className={styles.bars} aria-hidden="true">{series.map((day, index) =>
          <div key={day.date} title={dayName(day.date) + ' · ' + (day.measured ? n(day.engaged) + ' من ' + n(day.visitors) : 'غير مقاس')}>
            <span style={{ height: (day.measured ? day.visitors / max * 100 : 0) + '%' }}>
              <i style={{ height: (day.visitors ? day.engaged / day.visitors * 100 : 0) + '%' }} />
            </span>
            {series.length <= 7 || index % 5 === 0 || index === series.length - 1 ? <small>{n(Number(day.date.slice(-2)))}</small> : null}
          </div>)}</div>
        <div className={styles.tableScroll} role="region" tabIndex={0} aria-label="تفاصيل الزيارات اليومية">
          <table>
            <caption className={styles.caption}>اليوم ويوم بدء القياس غير مكتملين. الشرطة تعني أن القياس لم يبدأ.</caption>
            <thead><tr>{['اليوم','الكل','متفاعلون','تنقّلوا','مشاهدات','جدد'].map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead>
            <tbody>{[...series].reverse().map(day => <tr key={day.date}>
              <th scope="row">{dayName(day.date)}{day.measured && day.partial && <small className={styles.partial}>غير مكتمل</small>}</th>
              {[day.visitors, day.engaged, day.navigators, day.views, day.newVisitors].map((value, i) =>
                <td key={i}>{day.measured ? n(value) : '—'}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </section>
      <div className={styles.stack}>
        <Table title="منين بدأت الجلسات؟" columns={['المصدر', 'جلسات', 'فيها تفاعل', 'النسبة']}
          rows={data.channels.map(c => [channels[c.channel] || 'أخرى', n(c.sessions), n(c.engaged), percent(c.engaged, c.sessions)])} />
        <Table title="ضغطات التواصل حسب القسم" columns={['القسم', 'متصفحات', 'اتصال', 'واتساب', 'خريطة']}
          rows={data.actions.map(c => [categoryName(c.category) || 'غير محدد', n(c.visitors), n(c.phone), n(c.whatsapp), n(c.maps)])} />
      </div>
    </div>
    <details className={styles.definitions}><summary>الصفحات الأكثر مشاهدة</summary>
      <ol className={styles.rows}>{data.topPages.map(p => <li key={p.path}>
        {isMeasuredPath(p.path) ? <a href={p.path}>{pageName(p.path)}</a> : <strong>صفحة أخرى</strong>}
        <small>{n(p.visitors)} متصفح</small><b>{n(p.views)} مشاهدة</b>
      </li>)}</ol>{!data.topPages.length && <p>لا توجد صفحات مسجّلة.</p>}
    </details>
    <details className={styles.definitions}><summary>إزاي بنقدّر عدد المتفاعلين؟</summary>
      <p>المتصفح له معرّف عشوائي. تغيير الجهاز أو مسح بياناته ممكن يزود العدد، واستخدام أكثر من شخص لنفس المتصفح ممكن يقلله. التفاعل تقدير، ومفيش طريقة تضمن هوية كل زائر أو مكان سكنه.</p>
      <p>بنحسب جلسة متفاعلة لما تتسجل مشاهدة ومعاها بحث مقصود أو اختيار نشاط من المقترحات أو ضغطة تواصل أو إضافة للمفضلة، أو فتح صفحتين مختلفتين على مدار ٥ ثواني على الأقل. كمان بنحسب القراءة لو الصفحة ظاهرة ١٠ ثوانٍ وحصل لمس أو كتابة أو تمرير فعلي.</p>
      <p>إشارات القراءة والبحث المقصود بدأت مع التحديث. الزيارات القديمة بنقيّمها بالإشارات المتاحة وقتها. بنستبعد صفحات الإدارة والمعاينات والروبوتات المعروفة. إعدادات الخصوصية قد تمنع تسجيل بعض الزيارات.</p>
      <p>«تنقّلوا» فتحوا صفحتين مختلفتين في اليوم. «جدد» أول ظهور لهم منذ بداية القياس. الضغط على زر التواصل ما يثبتش إتمام مكالمة أو إرسال رسالة. بيانات Google Analytics منفصلة.</p>
    </details>
  </>;
}

function GapList({ data }: { data: Dashboard }) {
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState('open');
  const normalized = normalizeDirectoryText(keyword);
  const open = (g: ReviewedGap) => g.status !== 'resolved' && g.status !== 'unknown' && g.status !== 'resource';
  const matches = (g: ReviewedGap, filter: string) =>
    filter === 'all' || (filter === 'open' ? open(g) : g.status === filter || gapOutcome(g) === filter);
  const count = (filter: string) => data.gaps.filter(g => matches(g, filter)).length;
  const gaps = data.gaps.filter(g => matches(g, status)
    && normalizeDirectoryText([g.query, g.service, phraseLabel(g)].join(' ')).includes(normalized));
  const labels = {
    open: 'لسه بدون نتائج', resolved: 'بقى لها نتائج', waiting: 'نتيجة في الفحص الحالي فقط', observed: 'ظهرت في بحث لاحق',
    place: 'تغطية المكان', check: 'مراجعة الخدمة أو الاسم', contact: 'بيانات التواصل', filters: 'مراجعة الفلاتر',
    resource: 'سجل العائلات', unknown: 'تعذّر الفحص', all: 'الكل',
  };
  const replay = replaySummary(data.gaps, data.search.missed);
  const targets = data.gaps.filter(open);
  const priorities = targets.filter(g => g.missedVisitors > 1);
  return <section className={styles.card} aria-labelledby="demand-review-title">
    <div className={styles.chartHead}>
      <h3 id="demand-review-title">إيه اللي محتاج نراجعه الأول؟</h3>
      <small>أعدنا فحص {n(data.gaps.filter(g => g.current !== null).length)} من {n(data.gapCount)} عبارة بفلتراتها</small>
    </div>
    {data.search.missed > 0 && <div className={styles.replay}>
      <div>
        <strong>لو كرّرنا نفس البحث النهارده</strong>
        <a href="#expansion">راجع أولويات النجوع ↓</a>
      </div>
      <div className={styles.replayBar} aria-hidden="true">
        {Object.entries(replay).map(([key, value]) =>
          <i key={key} data-stage={key} style={{ width: value * 100 / data.search.missed + '%' }} />)}
      </div>
      <ul>
        <li data-stage="matched">ظهرت نتيجة الآن <b>{n(replay.matched)}</b></li>
        <li data-stage="open">لسه بلا نتيجة <b>{n(replay.open)}</b></li>
        {replay.resource > 0 && <li data-stage="resource">سجل العائلات <b>{n(replay.resource)}</b></li>}
        {replay.unchecked > 0 && <li data-stage="unchecked">غير مفحوص <b>{n(replay.unchecked)}</b></li>}
      </ul>
      <p>التقسيم حسب عدد محاولات البحث القديمة. بنجرّب نفس الاختيارات على بيانات النهارده من غير ما نغيّر السجل أو نضيف زيارات.</p>
    </div>}
    <div className={styles.outcomes} role="group" aria-label="متابعة عبارات البحث">
      {(['open', 'waiting', 'observed'] as const).map(filter =>
        <button key={filter} type="button" aria-pressed={status === filter} onClick={() => { setStatus(filter); setKeyword(''); }}>
          <b>{n(count(filter))}</b>{labels[filter]}
        </button>)}
    </div>
    <p className={styles.note}>الأعداد للعبارات مع فلاترها. بنفحصها على الدليل الحالي، وبنميّز اللي ظهر لها نشاط في بحث مقصود أو اختيار من المقترحات بعد آخر مرة رجعت فاضية، بنفس الفلاتر خلال الفترة. ده مش دليل على إتمام التواصل.</p>
    {status === 'open' && !keyword && <div className={styles.callout}>
      {priorities.length ? <><strong>ابدأ بمراجعة «{priorities[0].query}»</strong> · {phraseLabel(priorities[0])} · بحث من {n(priorities[0].missedVisitors)} متصفح مختلف.</>
        : targets.length ? 'كل عبارة لسه بلا نتيجة جاية من متصفح واحد. راجع الأسماء والعناوين قبل توسيع التغطية.'
        : data.gaps.some(g => g.status === 'unknown') ? 'بعض العبارات لسه محتاجة إعادة فحص.' : 'مفيش عبارات معلّقة ضمن اللي اتفحصت.'}
    </div>}
    <div className={styles.controls}>
      <label>نتيجة الفحص<select value={status} onChange={e => setStatus(e.target.value)}>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label} ({n(count(key))})</option>)}
      </select></label>
      <label>بحث في القائمة<input type="search" placeholder="خدمة أو قرية أو عبارة" value={keyword} onChange={e => setKeyword(e.target.value)} /></label>
    </div>
    {gaps.length ? <ol className={styles.gaps}>{gaps.map((g, i) => <li key={i}>
      <div><strong><bdi>{g.query}</bdi></strong><small>{phraseLabel(g)}</small>
        <small>{g.lastMiss && 'آخر بحث بلا نتيجة ' + dateTime(g.lastMiss)}</small></div>
      <div><b>{n(g.missedVisitors)} متصفح · {n(g.missed)} بلا نتيجة</b>
        <small>{g.missedVisitors < 2 ? 'إشارة من متصفح واحد' : 'اتكررت من أكتر من متصفح'}</small></div>
      <div>{g.message}{g.current ? ' (' + n(g.current) + ')' : ''}
        {g.status === 'resolved' && <small className={styles.outcomeHint}>
          {g.laterVisitors ? 'ظهرت نتائج لاحقًا عند ' + n(g.laterVisitors) + ' متصفح مختلف'
            : 'لسه مفيش بحث لاحق مسجّل بنتيجة لنفس الاختيارات'}
        </small>}
      </div>
      <div className={styles.steps}>
        <a href={g.href} target="_blank" rel="noopener" aria-label={'مراجعة نتائج ' + g.query + ' في نافذة جديدة'}>جرّب البحث ↗</a>
        {g.status === 'resource' && <Link prefetch={false} href="/blog/famous-families-al-osairat">افتح السجل</Link>}
        {g.invitation && <ContributionInvite key={g.href} scope={g.invitation} />}
      </div>
    </li>)}</ol> : <p className={styles.empty}>مفيش عبارات مطابقة للاختيار الحالي.</p>}
    <p className={styles.note}>الترتيب حسب عدد المتصفحات اللي ما لقتش نتيجة، ثم عدد المحاولات. الفحص بيستخدم بيانات الدليل الحالية وبيشمل أول ٦٠ عبارة بفلتراتها. فلاتر التواصل والنقل القديمة ممكن تكون غير متاحة.</p>
  </section>;
}

function Demand({ data }: { data: Dashboard }) {
  const s = data.search;
  const columns = ['متصفحات', 'عمليات بحث', 'بلا نتيجة'];
  return <>
    <div className={styles.metrics}>
      <Metric label="متصفحات بحثت" value={n(s.visitors)} hint="على مستوى الفترة المختارة" />
      <Metric label="بحث بعد حذف التكرار" value={n(s.searches)} hint={'من ' + n(s.raw) + ' عملية قبل دمج التكرار'} />
      <Metric label="بحث بلا نتيجة" value={n(s.missed)} hint={'من ' + n(s.missedVisitors) + ' متصفح مختلف'} />
      <Metric label="نسبة البحث بلا نتيجة" value={percent(s.missed, s.searches)} hint="بعد دمج المحاولات المتطابقة" />
    </div>
    <p className={styles.note}>بنحتسب آخر نتيجة لنفس العبارة والفلاتر في الجلسة. استبعدنا {n(s.filters)} اختيار فلتر أو عبارة قصيرة و{n(s.navigation)} فتح رابط نتائج.
      {s.legacy > 0 && <> من الإجمالي، {n(s.legacy)} عملية من القياس القديم اللي ما كانش بيميّز فتح الرابط عن البحث المقصود.</>}</p>
    <div className={styles.grid}>
      <Table title="الخدمات حسب عدد الباحثين" columns={['الخدمة', ...columns, 'متصفحات بلا نتيجة']}
        rows={data.services.map(c => [<span key={c.service}>{c.service}
          {c.visitors === 1 && <small className={styles.single}>متصفح واحد</small>}</span>, n(c.visitors), n(c.searches), n(c.missed), n(c.missedVisitors)])} />
      <Table title="القرى المطلوبة في البحث" columns={['القرية', ...columns]}
        rows={data.places.map(c => [area(c.village), n(c.visitors), n(c.searches), n(c.missed)])} />
    </div>
    <p className={styles.note}>صنّفنا {n(s.classified)} من {n(s.searches)} بحث حسب الكلمات الدالة على الخدمة. الأسماء والعبارات غير الواضحة بتفضل في قائمة البحث. القرية هي المطلوبة في البحث أو التابعة لها المنطقة، وممكن نفس المتصفح يبحث عن أكتر من خدمة أو قرية. عشان كده بنرتّب الخدمات حسب عدد المتصفحات المختلفة، وبنعلّم الطلبات اللي جت من متصفح واحد.</p>
    {data.journey && <SearchJourneyReport journey={data.journey} />}
    <GapList data={data} />
    <CoverageReport rows={data.coverage} gaps={data.gaps} />
    <Table title="أكثر عبارات البحث تداولًا" columns={['العبارة', 'نطاق البحث', ...columns]}
      rows={data.popular.map(t => [<bdi key="phrase">{t.query}</bdi>, phraseLabel(t), n(t.visitors), n(t.searches), n(t.missed)])} />
    <a href="#directory-intelligence" className={styles.next}>راجع أداء كل نشاط وسجل البحث التفصيلي ←</a>
  </>;
}

export function AdminDiscoveryInsights() {
  const [days, setDays] = useState(30);
  const [scope, setScope] = useState('engaged');
  const [village, setVillage] = useState('all');
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: Dashboard; error?: string }>();
  const key = new URLSearchParams({ days: String(days), scope, village }).toString();
  const data = result?.key === key ? result.data : undefined;
  const error = result?.key === key ? result.error : undefined;
  const samePeriod = result?.data?.days === days ? result.data : undefined;

  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    async function load() {
      if (busy) return;
      busy = true;
      try {
        const response = await fetch('/api/admin/audience?' + key, {
          credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
        });
        const payload = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok || !payload?.audience) {
          setResult({ key, error: payload?.error || 'تعذر تحميل القياس.' });
        } else setResult({ key, data: payload });
      } catch {
        if (!controller.signal.aborted) setResult({ key, error: 'تعذر تحديث البيانات. جرّب تاني.' });
      } finally { busy = false; }
    }
    void load();
    const visible = () => { if (document.visibilityState === 'visible') void load(); };
    const timer = window.setInterval(visible, 60_000);
    document.addEventListener('visibilitychange', visible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [key, refresh]);

  return <section id="admin-discovery" className={styles.panel} aria-labelledby="admin-discovery-title" aria-busy={!data && !error}>
    <StreamedAnchor id="admin-discovery" />
    <header className={styles.head}>
      <div><span>دليل العسيرات · بتوقيت مصر</span><h2 id="admin-discovery-title">كام زائر تفاعل مع الدليل؟</h2>
        <p>الفترة بتشمل النهارده وبتنطبق على الزيارات والبحث. التحديث كل دقيقة واللوحة مفتوحة.</p></div>
      <button type="button" disabled={!data && !error} onClick={() => { setRefresh(i => i + 1); }}>تحديث الآن</button>
    </header>
    <div className={styles.toolbar}>
      <div className={styles.switch} role="group" aria-label="فترة القياس">
        {[1, 7, 30].map(v => <button type="button" key={v} aria-pressed={days === v} onClick={() => setDays(v)}>
          {v === 1 ? 'النهارده' : v === 7 ? '٧ أيام' : '٣٠ يوم'}</button>)}
      </div>
      <a href="#admin-demand">الخدمات والبحث بلا نتائج ↓</a>
    </div>
    {error ? <p className={styles.state} role="alert">{error}</p> : !samePeriod ? <p className={styles.state} role="status">جاري تحميل المؤشرات…</p> : null}
    {samePeriod && <Audience data={samePeriod} />}
    <section id="admin-demand" className={styles.demand} aria-labelledby="admin-demand-title">
      {data && <StreamedAnchor id="admin-demand" />}
      <header className={styles.head}>
        <div><span>احتياجات أهل العسيرات · {days === 1 ? 'النهارده' : 'آخر ' + n(days) + ' يوم'}</span>
          <h2 id="admin-demand-title">الناس بتدوّر على إيه ومش لاقياه؟</h2>
          <p>اختيار القرية والجلسات بيغيّر مؤشرات البحث بس.</p></div>
      </header>
      <div className={styles.controls}>
        <label>الجلسات<select value={scope} onChange={e => setScope(e.target.value)}>
          <option value="engaged">اللي فيها تفاعل</option><option value="all">كل الجلسات</option>
        </select></label>
        <label>القرية المطلوبة<select value={village} onChange={e => setVillage(e.target.value)}>
          <option value="all">كل العسيرات</option>{villages.map(v => <option key={v.slug} value={v.name}>{v.name}</option>)}
        </select></label>
      </div>
      {data ? <Demand data={data} /> : error
        ? <p className={styles.state}>{error}</p> : <p className={styles.state} role="status">جاري فحص عبارات البحث…</p>}
    </section>
  </section>;
}
