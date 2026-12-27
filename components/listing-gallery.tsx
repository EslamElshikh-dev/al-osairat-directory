'use client';

import { useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import type { DirectoryImage } from '@/lib/directory-images';
import Image from './site-image';
import { ActionIcon } from './action-icon';
import styles from './listing-gallery.module.css';

const number = (n: number) => n.toLocaleString('ar-EG');

function Expand() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.5 9V4h5M15.5 4h5v5M20.5 15v5h-5M8.5 20h-5v-5" />
  </svg>;
}

export function ListingGallery({ photos, title }: { photos: DirectoryImage[]; title: string }) {
  const [selected, setSelected] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const images = photos.filter(photo => !failed.includes(photo.src));
  const index = Math.min(selected, images.length - 1);
  const current = images[index];
  const multiple = images.length > 1;
  const count = `${number(index + 1)} من ${number(images.length)}`;

  function step(delta: number) {
    if (!multiple) return;
    setZoom(false);
    setSelected((index + delta + images.length) % images.length);
  }

  function show(event: MouseEvent<HTMLAnchorElement>) {
    if (!dialog.current?.showModal || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    setOpen(true);
    dialog.current.showModal();
  }

  // A rightward swipe advances an RTL album. Leave pinching and edge gestures alone.
  const swipe = {
    onTouchStart(event: TouchEvent) {
      const { clientX: x, clientY: y } = event.touches[0];
      start.current = multiple && !zoom && event.touches.length === 1 && x > 28 && x < innerWidth - 28 ? { x, y } : null;
    },
    onTouchCancel() { start.current = null; },
    onTouchEnd(event: TouchEvent) {
      const from = start.current;
      start.current = null;
      if (!from || event.touches.length) return;
      const { clientX, clientY } = event.changedTouches[0];
      const dx = clientX - from.x;
      if (Math.abs(dx) > Math.max(52, 2 * Math.abs(clientY - from.y))) step(dx > 0 ? 1 : -1);
    },
  };

  if (!current) return <div className={styles.unavailable} role="status">الصورة غير متاحة حاليًا</div>;
  return (
    <div className={styles.gallery} data-gallery={current.kind}>
      <a className={styles.cover} href={current.src} target="_blank" rel="noopener noreferrer"
        aria-label={`عرض الصورة كاملة — ${current.label}${multiple ? '، ' + count : ''}`}
        aria-haspopup="dialog" onClick={show} {...swipe}>
        <span className={styles.frame}>
          <Image key={current.src} src={current.src} alt={current.alt} fill
            unoptimized={current.src.startsWith('/api/')} loading="eager" fetchPriority="high"
            sizes="(max-width: 1000px) 100vw, 480px"
            data-poster={current.kind === 'illustrative' && current.src.startsWith('/images/activities/activity-') || undefined}
            onError={() => setFailed(list => [...list, current.src])} />
        </span>
        <span className={styles.expand}><Expand /></span>
        <span className={styles.label}>{current.label}</span>
      </a>

      {multiple && <div className={styles.thumbs} role="group" aria-label="صور النشاط">
        {images.map((photo, i) =>
          <a key={photo.src} href={photo.src} target="_blank" rel="noopener noreferrer"
            aria-current={i === index ? 'true' : undefined} aria-label={`عرض الصورة ${number(i + 1)}`}
            onClick={event => {
              if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
              event.preventDefault();
              setSelected(i);
            }}>
            <Image unoptimized src={photo.src} width={60} height={44} loading="lazy" alt="" />
          </a>
        )}
        <span aria-live="polite">{count}</span>
      </div>}

      <dialog ref={dialog} aria-label={`صور ${title}`} className={styles.viewer}
        onClose={() => { setOpen(false); setZoom(false); }}
        onKeyDown={event => {
          if (zoom || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
          if (event.key === 'ArrowLeft') step(1);
          if (event.key === 'ArrowRight') step(-1);
        }}>
        <div className={styles.bar}>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="إغلاق الصور">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
          </button>
          <span>{current.label}</span>
          <button type="button" aria-label={zoom ? 'تصغير الصورة' : 'تكبير الصورة'} onClick={() => setZoom(!zoom)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6M7 10h6" />{!zoom && <path d="M10 7v6" />}
            </svg>
          </button>
        </div>
        {open && <div key={current.src + zoom} className={styles.canvas} data-zoom={zoom} tabIndex={zoom ? 0 : undefined} {...swipe}
          ref={node => {
            if (node && zoom) {
              node.scrollLeft = (node.scrollWidth - node.clientWidth) / 2;
              node.scrollTop = (node.scrollHeight - node.clientHeight) / 2;
            }
          }}>
          <div><Image unoptimized src={current.src} alt={current.alt} fill loading="eager"
            onError={() => {
              if (!multiple) dialog.current?.close();
              setFailed(list => [...list, current.src]);
            }} /></div>
        </div>}
        {multiple && <div className={styles.bar}>
          <button type="button" onClick={() => step(-1)}><ActionIcon name="arrow" />السابق</button>
          <span aria-live="polite">{count}</span>
          <button type="button" onClick={() => step(1)}>التالي<ActionIcon name="arrow" /></button>
        </div>}
      </dialog>
    </div>
  );
}
