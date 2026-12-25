'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { villages } from '@/lib/data/base';
import { localMatcher, setVillageInUrl } from '@/lib/local-filters';
import type { LocalNewsItem } from '@/lib/news';
import { NewsCard } from './news-card';
import styles from '@/app/news/news-page.module.css';

type Props = {
  items: LocalNewsItem[];
  pageItems: LocalNewsItem[];
  start: number;
  end: number;
  children: ReactNode;
  initialVillage?: string;
};

export function NewsExplorer({ items, pageItems, start, end, children, initialVillage = '' }: Props) {
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const [source, setSource] = useState('');
  const [village, setVillage] = useState(initialVillage);
  const [limit, setLimit] = useState(12);
  const active = Boolean(query.trim() || topic || source || village);

  const filtered = useMemo(() => {
    if (!active) return pageItems;
    const matches = localMatcher(query);
    return items.filter(item =>
      (!topic || item.topic === topic) && (!source || item.source === source)
      && (!village || item.village === village) && matches(item.title, item.summary, item.village));
  }, [active, items, pageItems, query, topic, source, village]);

  function chooseVillage(name: string) {
    setVillage(name);
    setLimit(12);
    setVillageInUrl(name, 'latest-news');
  }

  function clear() {
    setQuery('');
    setTopic('');
    setSource('');
    chooseVillage('');
  }

  return (
    <div className={styles.explorer}>
      <div className={styles.filters} role="search" aria-label="البحث في أخبار العسيرات">
        <label><span>ابحث في كل الأخبار</span>
          <input type="search" value={query} maxLength={100} onChange={event => { setQuery(event.target.value); setLimit(12); }}
            placeholder="خبر أو كلمة تهمّك…" />
        </label>
        <label><span>القرية</span>
          <select value={village} onChange={event => chooseVillage(event.target.value)}>
            <option value="">كل العسيرات</option>
            {villages.map(({ name, slug }) => (
              <option key={slug} value={name}>{name === 'مركز العسيرات' ? 'أخبار المركز العامة' : name}</option>
            ))}
          </select>
        </label>
        <label><span>الموضوع</span>
          <select value={topic} onChange={event => { setTopic(event.target.value); setLimit(12); }}>
            <option value="">كل الموضوعات</option>
            {[...new Set(items.map(item => item.topic))].map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label><span>المصدر</span>
          <select value={source} onChange={event => { setSource(event.target.value); setLimit(12); }}>
            <option value="">كل المصادر</option>
            {[...new Set(items.map(item => item.source))].map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
      </div>
      <div className={styles.resultsHead}>
        <p role="status">{active
          ? `${filtered.length.toLocaleString('ar-EG')} نتيجة من ${items.length.toLocaleString('ar-EG')} خبر متاح`
          : `عرض ${start.toLocaleString('ar-EG')}–${end.toLocaleString('ar-EG')} من ${items.length.toLocaleString('ar-EG')} خبر`}</p>
        {active && <button type="button" onClick={clear}>مسح التصفية</button>}
      </div>
      {filtered.length ? (
        <div className={styles.grid}>
          {(active ? filtered.slice(0, limit) : filtered).map(item => <NewsCard key={item.id} item={item} />)}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <div><strong>لا توجد أخبار تطابق بحثك.</strong>
            <p>جرّب كلمة أخرى أو اختَر كل المصادر والموضوعات.</p>
            {village && <button className={styles.moreLocal} type="button" onClick={() => chooseVillage('')}>وسّع البحث لكل القرى</button>}
          </div>
        </div>
      )}
      {active && filtered.length > limit && (
        <button className={styles.moreLocal} type="button" onClick={() => setLimit(current => current + 12)}>اعرض أخبار أكتر</button>
      )}
      {!active && children}
    </div>
  );
}
