'use client';

import { useState } from 'react';
import { useHydrated } from '@/lib/use-browser-state';
import styles from './listing-tools.module.css';

function CopyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="8" y="8" width="13" height="13" rx="3" /><path d="M16 5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16" />
    </svg>
  );
}

export function CopyAddress({ address }: { address: string }) {
  const hydrated = useHydrated();
  const [message, setMessage] = useState('');
  if (!hydrated) return null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setMessage('تم النسخ');
    } catch {
      setMessage('اضغط مطوّلًا على العنوان لنسخه');
    }
  }

  return <button type="button" onClick={copy} className={styles.address} aria-label="نسخ العنوان">
    <CopyIcon /><b aria-live="polite">{message || 'نسخ'}</b>
  </button>;
}

export function ListingTools({ phone, title, url, hero = false }: {
  phone?: string; title: string; url: string; hero?: boolean;
}) {
  const hydrated = useHydrated();
  const [message, setMessage] = useState('');
  const [manual, setManual] = useState('');
  if (!hydrated && !hero) return null;
  const number = phone?.slice(4);

  async function copy(value: string, label: string) {
    setManual('');
    try {
      await navigator.clipboard.writeText(value);
      setMessage(label);
    } catch {
      setManual(value);
      setMessage('اضغط مطوّلًا للنسخ');
    }
  }

  async function share() {
    setManual('');
    setMessage('');
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    await copy(url, 'تم نسخ رابط النشاط');
  }

  return <div className={hero ? styles.hero : styles.tools}>
    {number && <button type="button" className={styles.copy} disabled={!hydrated} onClick={() => copy(number, 'تم نسخ الرقم')} aria-label={`نسخ الرقم ${number}`}>
      <bdi dir="ltr">{number}</bdi>
      <CopyIcon />
      <span>نسخ</span>
    </button>}
    <button type="button" className={styles.share} disabled={!hydrated} onClick={share} aria-label="مشاركة">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 15V2m-5 5 5-5 5 5M5 10H3v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9h-2" />
      </svg>
      <span>مشاركة</span>
    </button>
    <span role="status">{message}{manual && <bdi dir="ltr">{manual}</bdi>}</span>
  </div>;
}
