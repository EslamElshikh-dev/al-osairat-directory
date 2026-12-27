'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { ListingPreview } from '@/lib/listing-preview';
import { OpenPreview } from './preview-trigger';
import { CategoryVisual } from './category-visual';
import { ContactIcon } from './contact-icon';
import { ActionIcon } from './action-icon';
import { ListingTools } from './listing-tools';
import styles from './listing-preview.module.css';

const phone = '(max-width: 760px)';
const supported = () => matchMedia(phone).matches && typeof window.HTMLDialogElement?.prototype.showModal === 'function';
const server = () => false;
function subscribe(notify: () => void) {
  const query = matchMedia(phone);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

type Page = { items: ListingPreview[]; siteUrl: string };

export function PreviewGroup({ items, siteUrl, children }: Page & { children: ReactNode }) {
  const mobile = useSyncExternalStore(subscribe, supported, server);
  const [active, setActive] = useState<string | null>(null);
  const index = items.findIndex(item => item.id === active);
  const current = items[index];
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const heading = useId();
  const close = () => dialog.current?.close();
  const isOpen = Boolean(current) && mobile;

  function step(delta: number) {
    const next = items[index + delta];
    if (next) setActive(next.id);
  }

  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet) return;
    if (isOpen) sheet.showModal();
    else sheet.close();
  }, [isOpen]);

  return <OpenPreview.Provider value={mobile ? setActive : null}>
    {children}
    {current && (
      <dialog ref={dialog} className={styles.sheet} aria-labelledby={heading}
        onKeyDown={event => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          if (event.key === 'ArrowLeft') step(1);
          if (event.key === 'ArrowRight') step(-1);
        }}
        onClose={() => setActive(null)} onClick={event => { if (event.target === event.currentTarget) close(); }}>
        <div className={styles.panel} data-analytics-listing-id={current.id}>
          <div className={styles.bar}>
            <button type="button" aria-label="إغلاق المعاينة" onClick={close}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
            </button>
            <span aria-live="polite" aria-atomic="true">
              {(index + 1).toLocaleString('ar-EG')} من {items.length.toLocaleString('ar-EG')} في الصفحة
              <span className="sr-only">، {current.title}</span>
            </span>
          </div>
          <div className={styles.content} key={current.id}
            onTouchStart={event => {
              const { clientX: x, clientY: y } = event.touches[0];
              // Leave edge navigation, zoom, text selection and controls to the browser.
              start.current = event.touches.length === 1 && x > 30 && x < innerWidth - 30 &&
                !(event.target as Element).closest('button, a, [role=status]') ? { x, y } : null;
            }}
            onTouchCancel={() => { start.current = null; }}
            onTouchEnd={event => {
              const point = start.current;
              start.current = null;
              if (!point || !window.getSelection()?.isCollapsed) return;
              const { clientX, clientY } = event.changedTouches[0];
              const dx = clientX - point.x;
              if (Math.abs(dx) > Math.max(65, 2 * Math.abs(clientY - point.y))) step(dx > 0 ? 1 : -1);
            }}>
            <div className={styles.identity}>
              <CategoryVisual category={current.category} size="md" />
              <div>
                <h2 id={heading}>{current.title}</h2>
                <span>{current.specialty}</span>
              </div>
            </div>
            <div className={styles.body}>
              <div className={styles.line}>
                <ActionIcon name="pin" />
                <div>
                  <strong>{current.village}</strong>
                  {current.location && current.location !== current.village && <p>{current.location}</p>}
                </div>
              </div>
              {current.hours && <div className={styles.line}>
                <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" /><path d="M12 6v6l3.5 2" />
                </svg>
                <p>{current.hours}</p>
              </div>}
              <ListingTools phone={current.phone} title={current.title} url={`${siteUrl}/listing/${current.slug}`} />
            </div>
          </div>
          <div className={styles.contacts}>
            {current.phone && <a href={current.phone} className={styles.call}><ContactIcon kind="call" compact />اتصال</a>}
            {current.whatsapp && <a href={current.whatsapp} className={styles.whatsapp} target="_blank" rel="noreferrer"><ContactIcon kind="whatsapp" compact />واتساب</a>}
            {current.map && <a href={current.map} className={styles.map} target="_blank" rel="noreferrer"><ContactIcon kind="map" compact />الخريطة</a>}
          </div>
          <div className={styles.footer}>
            {items.length > 1 && <button type="button" disabled={index === 0}
              onClick={() => step(-1)}><ActionIcon name="arrow" />السابق</button>}
            <Link prefetch={false} href={`/listing/${current.slug}`} onNavigate={close}>كل التفاصيل</Link>
            {items.length > 1 && <button type="button" disabled={index === items.length - 1}
              onClick={() => step(1)}>التالي<ActionIcon name="arrow" /></button>}
          </div>
        </div>
      </dialog>
    )}
  </OpenPreview.Provider>;
}
