'use client';

import { useState } from 'react';
import type { SearchJourney } from '@/lib/admin-audience';
import { StreamedAnchor } from '@/components/streamed-anchor';
import styles from './search-journey-report.module.css';

const n = (value: number) => value.toLocaleString('ar-EG');
const outcomes = [
  ['opened', 'فتح تفاصيل النشاط'],
  ['contacted', 'ضغط على اتصال أو واتساب'],
  ['maps', 'فتح رابط الخريطة'],
  ['inactive', 'بلا إجراء مسجّل بعد ١٠ دقائق'],
] as const;

export function SearchJourneyReport({ journey }: { journey: SearchJourney }) {
  const [service, setService] = useState('');
  const selected = journey.services.find(row => row.service === service);
  const row = selected ?? journey;
  return <section id="search-actions" className={styles.panel} aria-labelledby="search-actions-title">
    <StreamedAnchor id="search-actions" />
    <div className={styles.head}>
      <h3 id="search-actions-title">بعد ما ظهرت النتائج، الزائر عمل إيه؟</h3>
      {journey.services.length > 0 && <label>الخدمة
        <select value={selected?.service ?? ''} onChange={event => setService(event.target.value)}>
          <option value="">كل الخدمات والعبارات</option>
          {journey.services.map(item =>
            <option key={item.service} value={item.service}>{item.service} ({n(item.searches)})</option>)}
        </select>
      </label>}
    </div>
    {row.searches ? <>
      <div className={styles.body}>
        <div className={styles.summary} aria-live="polite" aria-atomic>
          <span>{selected?.service ?? 'كل الخدمات والعبارات'}</span>
          <strong>{n(row.searches)}</strong>
          <span>بحث ظهرت له نتائج</span>
          <small>من {n(row.visitors)} متصفح مختلف</small>
          <div><b>اتصال {n(row.phone)}</b><b>واتساب {n(row.whatsapp)}</b></div>
        </div>
        <dl className={styles.bars}>
          {outcomes.map(([key, label]) => {
            const share = row[key] / row.searches;
            return <div key={key} data-action={key}>
              <dt>{label}</dt>
              <dd>{n(row[key])} <span>({share.toLocaleString('ar-EG', { style: 'percent', maximumFractionDigits: 1 })})</span>
                <div className={styles.track} aria-hidden="true"><i style={{ width: share * 100 + '%' }} /></div>
              </dd>
            </div>;
          })}
        </dl>
      </div>
      {row.contacted > 0 && <p className={styles.direct}>ضغطات اتصال أو واتساب من قائمة النتائج مباشرةً في <b>{n(row.direct)} من {n(row.contacted)}</b> من عمليات البحث اللي تبعها ضغط للتواصل.</p>}
      {row.pending > 0 && <p>عمليات بحث لسه في أول ١٠ دقائق من غير إجراء مسجّل حتى الآن <b>({n(row.pending)})</b></p>}
      <p>كل نسبة من عمليات البحث اللي ظهرت لها نتائج. البحث الواحد ممكن يتحسب في أكتر من إجراء، فالنسب بتتداخل. الضغطة ما بتأكدش إن المكالمة تمت أو الرسالة اتبعتت.</p>
    </> : <p className={styles.empty}>مفيش بحث مناسب للقياس في الاختيار ده لحد دلوقتي. الأرقام هتظهر مع أول بحث جديد له نتائج أو اختيار نشاط من المقترحات. عمليات البحث القديمة بتفضل في إحصائيات الطلب.</p>}
    <details>
      <summary>إزاي بنربط البحث بالإجراء؟</summary>
      <p>بنربط آخر بحث مقصود بنفس العبارة والفلاتر في الجلسة بالضغط على نتيجة أو على وسيلة تواصل داخلها خلال ١٠ دقائق، في نفس المتصفح والجلسة. بنحسب كل نوع إجراء مرة واحدة للبحث، حتى لو اتكرّر على أكتر من نشاط. فتح رابط نتائج مشترك أو نشاط مشابه ما بيدخلش في القياس ده.</p>
    </details>
  </section>;
}
