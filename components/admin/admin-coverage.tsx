'use client';

import { useState } from 'react';
import { StreamedAnchor } from '@/components/streamed-anchor';
import { coveragePriorities } from '@/lib/coverage-priorities';
import type { ReviewedGap } from '@/lib/admin-audience';
import type { ContributionScope } from '@/lib/directory-contribution';
import { ContributionCopy } from '@/components/contribution-copy';
import { createDirectoryHref } from '@/lib/directory-query';
import { normalizeDirectoryText } from '@/lib/directory-text';
import type { LocalityCoverage } from '@/lib/directory-places';
import styles from './admin-discovery-insights.module.css';

const n = (value: number) => value.toLocaleString('ar-EG');

export function ContributionInvite({ scope }: { scope: ContributionScope }) {
  return <div className={styles.invitation}><ContributionCopy scope={scope} withLink /></div>;
}

export function CoverageReport({ rows, gaps }: { rows: LocalityCoverage[] | null; gaps: ReviewedGap[] }) {
  const [search, setSearch] = useState('');
  const [selection, setSelection] = useState('');
  if (!rows?.length) return <p id="expansion" className={styles.state}>
    <StreamedAnchor id="expansion" />
    {rows ? 'مفيش نجوع مسجّلة تحت النطاق ده.' : 'تعذّر فحص تغطية النجوع حاليًا. جرّب التحديث لاحقًا.'}
  </p>;
  const missing = rows.filter(row => !row.total).length;
  const text = normalizeDirectoryText(search);
  const priorities = coveragePriorities(rows, gaps);
  const requests = priorities.filter(row => row.attempts);
  const attempts = requests.reduce((sum, row) => sum + row.attempts, 0);
  const filter = selection || (requests.length ? 'requested' : missing ? 'missing' : 'all');
  const filtered = priorities.filter(row =>
    (filter === 'requested' ? row.attempts > 0 : filter === 'all' || (filter === 'missing' ? !row.total : row.total > 0))
    && normalizeDirectoryText(row.name + ' ' + row.village).includes(text));
  return <section className={styles.card} id="expansion" aria-labelledby="local-coverage">
    <StreamedAnchor id="expansion" />
    <div className={styles.chartHead}>
      <h3 id="local-coverage">أولوية التوسّع في النجوع والتوابع</h3>
      <a href="/localities#localities-index">عرض دليل النجوع ←</a>
    </div>
    <div className={styles.callout}>
      <strong>{n(rows.length - missing)} من {n(rows.length)} نجع وتابع فيها أنشطة مسجلة</strong>
      <progress value={rows.length - missing} max={rows.length} aria-label="نجوع لها أنشطة مسجلة" />
      <span>{n(missing)} لسه محتاجين أول نشاط بعنوان واضح.</span>
    </div>
    {requests.length > 0 && <div className={styles.requests}>
      <strong>أماكن عليها طلب من غير تغطية · {n(requests.length)}</strong>
      <span>محاولات البحث بلا نتيجة خلال الفترة · {n(attempts)}</span>
    </div>}
    <details className={styles.order}>
      <summary>إزاي بنرتّب الأماكن ونجهّز الدعوات؟</summary>
      <p>بنبدأ بالنجوع اللي نفس البحث عنها اتكرر من أكتر من متصفح، وبعدها بنرتّب حسب عدد المحاولات. ممكن نفس الشخص يبحث أكتر من مرة.</p>
      <p>بنستخدم العبارات المفحوصة والتغطية الحالية. لكل نجع دعوة واحدة بتذكر اسم المكان والقرية بس. تقدر تنسخها وتشاركها بنفسك.</p>
    </details>
    <div className={styles.controls}>
      <label>التغطية<select value={filter} onChange={e => setSelection(e.target.value)}>
        <option value="requested">مطلوبة بلا تغطية ({n(requests.length)})</option>
        <option value="missing">محتاجة أول نشاط</option>
        <option value="listed">فيها أنشطة</option>
        <option value="all">كل النجوع</option>
      </select></label>
      <label>اسم النجع أو القرية<input type="search" value={search} onChange={e => setSearch(e.target.value)} maxLength={80} /></label>
      <small role="status">الأماكن المعروضة · {n(filtered.length)}</small>
    </div>
    {filtered.length ? <ul className={styles.coverage}>{filtered.map(row =>
      <li key={row.village + '/' + row.name}>
        <a target="_blank" rel="noopener" href={createDirectoryHref('/directory', { query: row.name, village: row.village }) + '#reach-options'}>
          <b>{row.name} ↗</b><small>{row.village}</small>
        </a>
        {row.attempts ? <div className={styles.need}>
          <b>بحث بلا نتيجة · {n(row.attempts)}</b>
          <small>{row.repeatedByBrowsers ? 'نفس البحث من أكتر من متصفح' : row.phrases === 1 ? 'من متصفح واحد' : 'اختيارات مختلفة، وعدد المتصفحات غير محسوم'}</small>
        </div> : <span>{row.total ? n(row.total) + ' نشاط' : 'بلا نشاط مسجل'}</span>}
        <ContributionInvite scope={{ village: row.village, locality: row.name }} />
      </li>)}</ul> : <p className={styles.empty}>مفيش أسماء مطابقة للاختيار ده.</p>}
  </section>;
}
