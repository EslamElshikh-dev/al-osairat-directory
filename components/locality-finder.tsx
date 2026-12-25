'use client';

import Link from 'next/link';
import { useState } from 'react';
import { normalizeDirectoryText } from '@/lib/directory-text';
import type { LocalityCoverage } from '@/lib/directory-places';
import { villages } from '@/lib/data/base';
import { ActionIcon } from './action-icon';
import styles from './locality-finder.module.css';

const number = (n: number) => n.toLocaleString('ar-EG');
const main = villages.filter(v => v.localities.length);
const options = [['all', 'الكل'], ['listed', 'فيها أنشطة'], ['missing', 'محتاجة بيانات']] as const;

export function LocalityFinder({ coverage }: { coverage: LocalityCoverage[] | null }) {
  const [text, setText] = useState('');
  const [view, setView] = useState('all');
  const tokens = normalizeDirectoryText(text).split(' ').filter(t => t && t !== 'نجع' && t !== 'قريه');
  const groups = main.map(v => {
    const places = v.localities.map(name => ({
      name, total: coverage?.find(c => c.village === v.name && c.name === name)?.total,
    })).filter(p => {
      const location = normalizeDirectoryText(p.name + ' ' + v.name);
      return tokens.every(t => location.includes(t) || (t.endsWith('يه') && location.includes(t.slice(0,-1))));
    });
    return { ...v, places };
  });
  const matches = groups.flatMap(g => g.places);
  const counts = { all: matches.length, listed: matches.filter(p => p.total).length, missing: matches.filter(p => p.total === 0).length };
  const visible = groups.map(g => ({
    ...g, places: g.places.filter(p => view === 'listed' ? p.total : view === 'missing' ? p.total === 0 : true),
  })).filter(g => g.places.length);
  const count = view === 'listed' ? counts.listed : view === 'missing' ? counts.missing : counts.all;
  return <>
    <div className={styles.finder}>
      <label><ActionIcon name="pin" /><span className="sr-only">اسم النجع أو القرية</span>
        <input type="search" value={text} onChange={e => setText(e.target.value)} placeholder="اكتب اسم النجع أو القرية" maxLength={80} />
      </label>
      {coverage ? <div className={styles.switch} role="group" aria-label="تصفية حسب التغطية">
        {options.map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>
          {label} <b>{number(counts[key])}</b>
        </button>)}
      </div> : <p>أعداد الأنشطة مش متاحة دلوقتي. تقدر تفتح أي نجع وتراجع بياناته.</p>}
      <div className={styles.summary}>
        <span role="status">{number(count)} نجع وتابع في {number(visible.length)} من القرى</span>
        {(text || view !== 'all') && <button type="button" onClick={() => { setText(''); setView('all'); }}>مسح الفلاتر</button>}
      </div>
    </div>
    {visible.length ? <div className="localities-grid">
      {visible.map(village => (
        <article className="locality-group" key={village.slug}>
          <header className="locality-group__header">
            <span className="locality-group__index" aria-hidden="true">{String(main.findIndex(v => v.slug === village.slug) + 1).padStart(2, '0')}</span>
            <div><span>القرية الأم</span><h2>{village.name}</h2></div>
            <strong>{number(village.places.length)}</strong>
          </header>
          <div className={'locality-group__list ' + styles.links}>
            {village.places.map(p => (
              <Link key={p.name} data-locality-search="" prefetch={false} rel="nofollow"
                href={'/directory?' + new URLSearchParams({ village: village.name, q: p.name }) + '#reach-options'}>
                <span>{p.name}
                  {p.total !== undefined && <small data-empty={p.total === 0}>
                    {p.total ? number(p.total) + ' نشاط مسجل' : 'ساهم بأول نشاط'}
                  </small>}
                </span>
                <ActionIcon name={p.total === 0 ? 'add' : 'arrow'} />
              </Link>
            ))}
          </div>
          <Link className="locality-group__village-link" href={'/villages/' + village.slug}>
            فتح دليل {village.name} بالكامل <b aria-hidden="true">←</b>
          </Link>
        </article>
      ))}
    </div> : <p className={styles.empty}>مفيش نجع مطابق للاختيار ده. جرّب جزء من الاسم أو امسح الفلاتر.</p>}
  </>;
}
