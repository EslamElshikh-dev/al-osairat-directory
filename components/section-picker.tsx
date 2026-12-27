import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import type { DirectoryContact } from '@/lib/directory-query';
import type { DirectorySections } from '@/lib/directory-sections';
import { SectionIcon } from './need-icon';
import { ActionIcon } from './action-icon';
import styles from './section-picker.module.css';

type PickerProps = {
  sections: DirectorySections;
  village: string;
  contact: DirectoryContact;
  scopeLabel: string;
  reset: () => void;
};

export function SectionPicker({ sections, village, contact, scopeLabel, reset }: PickerProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const params = new URLSearchParams();
  if (village !== 'all') params.set('village', village);
  if (contact !== 'all') params.set('contact', contact);
  const suffix = params.size ? '?' + params.toString() : '';
  const visible = sections.flatMap(section => {
    const counts = village === 'all' ? section.totals : section.villages[village];
    return counts?.[contact] ? [{ ...section, count: counts[contact] }] : [];
  });
  const close = () => dialog.current?.close();

  return (
    <>
      <header className="smart-compass__shortcuts-heading">
        <h2>خدمات سريعة</h2>
        <a href="#services" aria-haspopup="dialog" onClick={event => {
          if (!dialog.current?.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          setOpen(true);
          dialog.current.showModal();
        }}>
          <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.9" fill="none" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/>
            <rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>
          </svg>
          كل الأقسام
        </a>
      </header>
      <dialog ref={dialog} className={styles.sheet} aria-labelledby={titleId} onClose={() => setOpen(false)}
        onClick={event => { if (event.target === event.currentTarget) close(); }}>
        <div className={styles.panel}>
          <div className={styles.bar}>
            <h2 id={titleId}>أقسام الدليل</h2>
            <button type="button" aria-label="إغلاق الأقسام" onClick={close}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M6 18 18 6" /></svg>
            </button>
          </div>
          <div className={styles.scope}>
            <span aria-live="polite"><ActionIcon name="pin" />{scopeLabel}</span>
            {suffix && <button type="button" onClick={reset}>إلغاء الفلاتر</button>}
          </div>
          {open && (visible.length ? (
            <nav aria-label="الأقسام المتاحة" className={styles.items}>
              {visible.map(({ id, label, count }) => (
                <Link key={id} prefetch={false} href={`/directory/${id}${suffix}#reach-options`} onNavigate={close}>
                  <SectionIcon category={id} />
                  <span>{label}</span>
                  <b>{count.toLocaleString('ar-EG')}</b>
                </Link>
              ))}
            </nav>
          ) : <p className={styles.empty}>مفيش خدمات بالاختيارات دي. جرّب تلغي الفلاتر علشان تشوف باقي الأقسام.</p>)}
          {visible.length > 0 && <Link prefetch={false} className={styles.all} href={`/directory${suffix}#reach-options`} onNavigate={close}>
            {suffix ? 'عرض كل النتائج' : 'تصفّح الدليل كله'} <ActionIcon name="arrow" />
          </Link>}
        </div>
      </dialog>
    </>
  );
}
