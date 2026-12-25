'use client';

import { useState } from 'react';
import { contributionHref, contributionLabel, type ContributionScope } from '@/lib/directory-contribution';
import { createDirectoryHref } from '@/lib/directory-query';
import { normalizeDirectoryText } from '@/lib/directory-text';
import type { LocalityCoverage } from '@/lib/directory-places';
import { siteConfig } from '@/lib/site';
import styles from './admin-discovery-insights.module.css';

const n = (value: number) => value.toLocaleString('ar-EG');

export function ContributionInvite({ scope }: { scope: ContributionScope }) {
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready');
  const href = new URL(contributionHref(scope), siteConfig.url).href;
  async function copy() {
    try {
      await navigator.clipboard.writeText(href);
      setState('copied');
    } catch { setState('manual'); }
  }
  return <div className={styles.invitation}>
    <button type="button" onClick={copy} aria-label={'انسخ رابط المساهمة في ' + contributionLabel(scope)}>
      <span aria-live="polite">{state === 'copied' ? 'تم نسخ الرابط' : 'نسخ رابط المساهمة'}</span>
    </button>
    {state === 'manual' && <input aria-label="انسخ رابط المساهمة يدويًا" readOnly value={href} dir="ltr"
      onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} />}
  </div>;
}

export function CoverageReport({ rows }: { rows: LocalityCoverage[] | null }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('missing');
  if (!rows) return <p className={styles.state}>تعذّر فحص تغطية النجوع حاليًا. جرّب التحديث لاحقًا.</p>;
  if (!rows.length) return <p className={styles.state}>مفيش نجوع مسجّلة تحت النطاق ده.</p>;
  const missing = rows.filter(row => !row.total).length;
  const text = normalizeDirectoryText(search);
  const filtered = rows.filter(row =>
    (filter === 'all' || (filter === 'missing' ? !row.total : row.total > 0))
    && normalizeDirectoryText(row.name + ' ' + row.village).includes(text));
  return <section className={styles.card} aria-labelledby="local-coverage">
    <div className={styles.chartHead}>
      <h3 id="local-coverage">تغطية النجوع والتوابع</h3>
      <a href="/localities#localities-index">عرض دليل النجوع ←</a>
    </div>
    <div className={styles.callout}>
      <strong>{n(rows.length - missing)} من {n(rows.length)} نجع وتابع فيها أنشطة مسجلة</strong>
      <progress value={rows.length - missing} max={rows.length} aria-label="نجوع لها أنشطة مسجلة" />
      <span>{n(missing)} لسه محتاجين أول نشاط بعنوان واضح.</span>
    </div>
    <p className={styles.note}>التغطية الحالية بتتغيّر حسب القرية المختارة، بصرف النظر عن فترة البحث. رابط المساهمة بيفتح صفحة الإضافة باختيارات جاهزة من غير بيانات الباحثين. انسخه لو حابب تشاركه مع أصحاب الأنشطة.</p>
    <div className={styles.controls}>
      <label>التغطية<select value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="missing">محتاجة أول نشاط</option>
        <option value="listed">فيها أنشطة</option>
        <option value="all">كل النجوع</option>
      </select></label>
      <label>اسم النجع أو القرية<input type="search" value={search} onChange={e => setSearch(e.target.value)} maxLength={80} /></label>
      <small role="status">{n(filtered.length)} اسم</small>
    </div>
    {filtered.length ? <ul className={styles.coverage}>{filtered.map(row =>
      <li key={row.village + '/' + row.name}>
        <a target="_blank" rel="noopener" href={createDirectoryHref('/directory', { query: row.name, village: row.village }) + '#reach-options'}>
          <b>{row.name} ↗</b><small>{row.village}</small>
        </a>
        <span>{row.total ? n(row.total) + ' نشاط' : 'بلا نشاط مسجل'}</span>
        <ContributionInvite scope={{ village: row.village, locality: row.name }} />
      </li>)}</ul> : <p className={styles.empty}>مفيش أسماء مطابقة للاختيار ده.</p>}
  </section>;
}
