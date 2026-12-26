import type { ReactNode } from 'react';

export const quickNeeds = [
  ['doctor', 'دكتور'], ['pharmacy', 'صيدلية'], ['school', 'مدرسة'], ['electrician', 'كهربائي'],
  ['plumber', 'سباك'], ['transport', 'مواصلات'], ['restaurant', 'مطعم'], ['lawyer', 'محامي'],
] as const;

type Need = typeof quickNeeds[number][0];

// Each symbol keeps a distinct silhouette even when colours are unavailable.
const shapes = {
  doctor: <>
    <path fill="#fff" d="M10 8C5 10 8 25 16 26s14-15 8-18"/>
    <path d="M16 26v3c0 11 18 10 18 0v-6"/>
    <circle cx="34" cy="17" r="6" fill="#fff"/>
    <circle cx="34" cy="17" r="2.4" fill="currentColor" stroke="none"/>
    <path d="M10 8h2m10 0h2" strokeWidth="4"/>
    <path d="M11 23q5 6 10 0" strokeWidth="3.8"/>
  </>,
  pharmacy: <>
    <rect x="6" y="12" width="32" height="24" rx="5" fill="#fff"/>
    <path d="M16 12V9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3"/>
    <path fill="currentColor" strokeWidth="1.4" d="M20 17h4v5h5v4h-5v5h-4v-5h-5v-4h5z"/>
    <path d="M7 29v2a4 4 0 0 0 4 4h22a4 4 0 0 0 4-4v-2" strokeWidth="1" opacity=".36"/>
  </>,
  school: <>
    <path d="M10 20v10q12 9 24 0V19" fill="white"/>
    <path d="M3 16 22 7l19 9-19 9Z" fill="#fff"/>
    <path d="M4 16 22 20l18-4-18 9Z" fill="currentColor" opacity=".2" stroke="none"/>
    <path d="m22 16 16 4v11"/><path d="m36 35 2-5 2 5Z" fill="#eba740"/>
  </>,
  electrician: <>
    <path fill="white" d="M17 32c-.4-6-7-7-7-16a12 12 0 0 1 24 0c0 9-7 10-7 16Z"/>
    <path d="M17.5 35.5h9M20 39h4"/>
    <path fill="currentColor" strokeWidth="1.4" d="m24 9-7 10h5l-2 7 8-10h-6z"/>
    <path d="M4 12 2 11m2 10-2 1m38-10 2-1m-2 10 2 1" strokeWidth="2"/>
  </>,
  plumber: <>
    <path fill="white" d="M9 19h8a6 6 0 0 1 10 0h4c6 0 9 4 9 10v1h-8v-1q0-3-3-3h-3q-4 4-9 0H9z"/>
    <path d="M22 16v-6m-6 0h12M5 16h4v13H5z"/>
    <path fill="currentColor" strokeWidth="1" d="M36 33s-3 3-3 5a3 3 0 1 0 6 0c0-2-3-5-3-5Z"/>
    <circle cx="22" cy="22" r="2" fill="currentColor" stroke="none"/>
  </>,
  transport: <>
    <rect x="8" y="6" width="28" height="30" rx="6" fill="#fff"/>
    <path d="M12 12h20v11H12z" fill="currentColor" fillOpacity=".16"/>
    <path d="M22 12v11M4 15v6m36-6v6M13 36v3m18-3v3"/>
    <path d="M13 29h2m14 0h2" strokeWidth="3.2"/>
    <path d="M20 32h4" strokeWidth="1.9"/>
  </>,
  restaurant: <>
    <path d="M7 30a15 15 0 0 1 30 0Z" fill="#fff"/>
    <path d="M22 15v-4m-3 0h6M4 30h36l-4 5H8z"/>
    <path d="M13 25q2-4 5-5" opacity=".7"/>
    <path d="M10 7v4m-2-2h4m21-1v5m-2.5-2.5h5" strokeWidth="1.6"/>
  </>,
  lawyer: <>
    <path d="M22 6v29m-8 3h16M17 34h10M6 13l16-3 16 3"/>
    <circle cx="22" cy="10" r="2.5" fill="white"/>
    <path d="M3 25 9 13l6 12m14 0 6-12 6 12" strokeWidth="1.7"/>
    <path fill="white" d="M3 25h12c-1 6-11 6-12 0Zm26 0h12c-1 6-11 6-12 0Z"/>
  </>,
} satisfies Record<Need, ReactNode>;

export function NeedIcon({ kind }: { kind: Need }) {
  return <span className="need-icon" data-need={kind} aria-hidden="true">
    <svg viewBox="0 0 44 44" width="38" height="38" fill="none" stroke="currentColor"
      strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">
      {shapes[kind]}
    </svg>
  </span>;
}
