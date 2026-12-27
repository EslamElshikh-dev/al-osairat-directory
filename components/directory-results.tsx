'use client';

import type { ReactNode } from 'react';
import type { ListingPreview } from '@/lib/listing-preview';
import { PreviewGroup } from './listing-preview';
import { rememberResult, useReturnPosition } from './result-position';
import { setLocalStorageValue, useHydrated, useLocalStorageValue } from '@/lib/use-browser-state';
import styles from './directory-results.module.css';

const preference = 'usayrat:directory-view';
const n = (value: number) => value.toLocaleString('ar-EG');
const views = [
  { key: 'quick', label: 'قائمة سريعة', path: 'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1' },
  { key: 'cards', label: 'بطاقات', path: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
] as const;

// Keep a single server-rendered set of results, links and favorite controls.
export function DirectoryResults({ from, to, total, quick, previews, siteUrl, children }: {
  previews: ListingPreview[]; siteUrl: string;
  from: number; to: number; total: number; quick: boolean; children: ReactNode;
}) {
  const hydrated = useHydrated();
  const saved = useLocalStorageValue(preference);
  const view = saved === 'quick' || saved === 'cards' ? saved : quick ? 'quick' : 'cards';

  const section = useReturnPosition(hydrated, view);

  return <section ref={section} onClickCapture={rememberResult} className={styles.results} data-directory-results data-view={view} aria-label="نتائج الدليل">
    <div className={styles.toolbar}>
      <h2>{total > to || from > 1
        ? <><bdi>{n(from)}–{n(to)}</bdi> من {n(total)}</>
        : 'النتائج'}</h2>
      <div role="group" aria-label="طريقة عرض النتائج" className={styles.toggle}>
        {views.map(({ key, label, path }) => <button
          type="button" key={key} disabled={!hydrated} aria-pressed={view === key}
          onClick={() => setLocalStorageValue(preference, key)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
          {label}
        </button>)}
      </div>
    </div>
    {/* Streaming may deliver some cards separately from this section. With scripting
        disabled the browser cannot move those fragments into their placeholders. */}
    <noscript>
      <ul className={styles.plain} aria-label="الأنشطة">
        {previews.map(item => (
          <li key={item.id}>
            <h3><a href={`/listing/${item.slug}`}>{item.title}</a></h3>
            <span>{item.specialty} · {item.village}</span>
            {item.location !== item.village && <p>{item.location}</p>}
            <div>
              {item.phone && <a href={item.phone}>اتصال <bdi dir="ltr">{item.phone.slice(4)}</bdi></a>}
              {item.whatsapp && <a href={item.whatsapp} rel="noreferrer">واتساب</a>}
              {item.map && <a href={item.map} rel="noreferrer">الخريطة</a>}
            </div>
          </li>
        ))}
      </ul>
    </noscript>
    <PreviewGroup items={previews} siteUrl={siteUrl}>
      <div className="listing-grid listing-grid--discovery">{children}</div>
    </PreviewGroup>
  </section>;
}
