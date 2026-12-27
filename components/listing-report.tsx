'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { rememberListingCorrection } from '@/lib/auth/member-return';
import { ensureClientSession } from './auth/client-session';
import type { FormEvent } from 'react';

type ReportType = 'wrong_info' | 'closed' | 'duplicate' | 'phone' | 'location' | 'hours' | 'other';

const reportOptions: Array<{ value: ReportType; label: string }> = [
  { value: 'wrong_info', label: 'بيانات غير صحيحة' },
  { value: 'phone', label: 'رقم الهاتف' },
  { value: 'location', label: 'الموقع أو العنوان' },
  { value: 'hours', label: 'مواعيد العمل' },
  { value: 'closed', label: 'النشاط مغلق أو غير موجود' },
  { value: 'duplicate', label: 'سجل مكرر' },
  { value: 'other', label: 'مشكلة أخرى' },
];

export function ListingReport({ listingId, listingTitle, missingPhone, missingMap, addressFirst = false }: { listingId: string; listingTitle: string; missingPhone: boolean; missingMap: boolean; addressFirst?: boolean }) {
  const [open, setOpen] = useState(false);
  const [reportType, setReportType] = useState<ReportType>(addressFirst ? 'location' : missingPhone ? 'phone' : missingMap ? 'location' : 'wrong_info');
  const [details, setDetails] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    const reveal = () => {
      if (window.location.hash !== '#correct-data') return;
      setOpen(true);
      document.getElementById('correct-data')?.scrollIntoView({ block: 'start' });
    };
    const frame = requestAnimationFrame(reveal);
    window.addEventListener('hashchange', reveal);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', reveal);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void ensureClientSession().then(user => {
      if (active) setNeedsLogin(!user);
    }).catch(() => { /* The server still checks login on submission. */ });
    return () => { active = false; };
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    setMessage('');
    setNeedsLogin(false);

    try {
      const response = await fetch('/api/listing-reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ listingId, reportType, details }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) setNeedsLogin(true);
        throw new Error(data.error || 'تعذر إرسال البلاغ الآن.');
      }

      setDetails('');
      setMessage('تم استلام البلاغ للمراجعة. لن تتغير بيانات النشاط قبل التحقق منها.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إرسال البلاغ الآن.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div id="correct-data" className={`listing-report${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="listing-report__toggle"
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
          setError('');
          setMessage('');
          setNeedsLogin(false);
        }}
      >
        <span aria-hidden="true">!</span>
        <span>
          <strong>{addressFirst ? 'تعرف عنوان النشاط؟' : missingPhone ? 'تعرف رقم النشاط؟' : missingMap ? 'تعرف موقع النشاط على الخريطة؟' : 'وجدت معلومة غير صحيحة؟'}</strong>
          <small>اقترح إضافة أو تصحيحًا للمراجعة</small>
        </span>
        <b aria-hidden="true">{open ? '−' : '+'}</b>
      </button>

      {open && (
        <form className="listing-report__panel" onSubmit={submit}>
          <div className="listing-report__intro">
            <strong>تصحيح بيانات «{listingTitle}»</strong>
            <p>اكتب المعلومة الصحيحة ومصدرها. بنراجع الاقتراح قبل النشر، والإرسال بيحتاج حساب ببريد مؤكد.</p>
          </div>

          {needsLogin && (
            <Link className="button button--soft" prefetch={false} href="/account/login" onClick={rememberListingCorrection}>
              سجّل دخولك الأول عشان ترجع للتصحيح
            </Link>
          )}

          <label>
            <span>نوع المشكلة</span>
            <select value={reportType} onChange={(event) => setReportType(event.target.value as ReportType)}>
              {reportOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>

          <label>
            <span>تفاصيل البلاغ</span>
            <textarea
              rows={4}
              maxLength={1200}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder={reportType === 'phone' ? 'رقم النشاط الصحيح ومصدره، زي اللافتة أو الصفحة الرسمية'
                : reportType === 'hours' ? 'أيام العمل وساعات الفتح والقفل ومصدر المعلومة'
                : reportType === 'location' ? 'العنوان الصحيح، القرية وأقرب علامة واضحة أو رابط الخريطة'
                : 'اكتب التصحيح المقترح ووضح عرفت المعلومة منين'}
              required
            />
            <small>{details.trim().length < 8 ? 'اكتب ٨ حروف على الأقل' : `${details.length.toLocaleString('ar-EG')} / ١٢٠٠`}</small>
          </label>

          {error && (
            <div className="listing-report__feedback is-error" role="alert">
              <span>{error}</span>
            </div>
          )}
          {message && <div className="listing-report__feedback is-success" role="status">{message}</div>}

          <div className="listing-report__submit">
            <small>لا ترسل كلمات مرور أو رموز تحقق أو بيانات شخصية حساسة.</small>
            <button type="submit" disabled={saving || details.trim().length < 8}>{saving ? 'جارٍ الإرسال…' : 'إرسال البلاغ للمراجعة'}</button>
          </div>
        </form>
      )}
    </div>
  );
}
