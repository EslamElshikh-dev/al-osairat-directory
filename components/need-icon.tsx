import type { ReactNode } from 'react';
import type { DirectoryCategory } from '@/lib/types';

export const quickNeeds = [
  ['doctor', 'دكتور'], ['pharmacy', 'صيدلية'], ['school', 'مدرسة'], ['electrician', 'كهربائي'],
  ['plumber', 'سباك'], ['transport', 'مواصلات'], ['restaurant', 'مطعم'], ['lawyer', 'محامي'],
] as const;

type Need = typeof quickNeeds[number][0];

// One set of drawings for shortcuts, the section picker and the full home index.
const accent = 'var(--symbol-fill)';
const drawings = {
  doctor: <>
    <path d="M17 27v4.5a10.5 10.5 0 0 0 21 0v-3" strokeWidth="3.5" />
    <path d="M11 7H9a4 4 0 0 0-4 4l1 6a11 11 0 0 0 22 0l1-6a4 4 0 0 0-4-4h-2" />
    <path d="M6 16a11 11 0 1 0 22 0" stroke={accent} strokeWidth="5" />
    <path d="M11 5v5m12-5v5" strokeWidth="4" />
    <circle cx="38" cy="22" r="6.6" fill="white" /><circle cx="38" cy="22" r="3.1" fill={accent} stroke="none" />
  </>,
  pharmacy: <>
    <path d="M16 14v-4a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4" />
    <rect x="4" y="13" width="40" height="28" rx="7" fill={accent} />
    <path d="M9 21v-1a2 2 0 0 1 2-2h4" stroke="white" strokeWidth="2.4" />
    <path d="M24 20v14m-7-7h14" stroke="white" strokeWidth="5.5" />
    <path d="M5 30h4m30 0h4" />
  </>,
  school: <>
    <path d="M11 21v12q13 11 26 0V21" fill={accent} />
    <path d="m3 18 21-11 21 11-21 11Z" fill="white" />
    <path d="m10 18 14-7 14 7-14 7Z" fill={accent} stroke="none" />
    <path d="m24 18 18 7v10" /><path d="M42 34v5" strokeWidth="4.6" />
  </>,
  electrician: <>
    <path d="M19 34c0-6-8-8-8-16a13 13 0 1 1 26 0c0 8-8 10-8 16Z" fill={accent} />
    <path d="M25 12l-6 9h9l-5 8" strokeWidth="3.2" />
    <path d="M19 38h10m-8 4h6M3 19h3m36 0h3M6 6l3 3m30 0 3-3" />
  </>,
  plumber: <>
    <path d="M23 19V9m-8 0h16" strokeWidth="3.5" />
    <path d="M9 18h8q6-5 12 0h3q10 0 10 10v2h-9v-1q0-3-4-3-6 5-12 0H9Z" fill={accent} />
    <rect x="4" y="13" width="6" height="18" rx="2" fill="white" />
    <path d="M38 34q-8 9 0 9t0-9Z" strokeWidth="2" fill={accent} />
    <path d="M21 22h4" stroke="white" />
  </>,
  transport: <>
    <rect x="8" y="5" width="32" height="34" rx="7" fill={accent} />
    <rect x="13" y="13" width="22" height="12" rx="2.5" fill="white" />
    <path d="m22 16-5 6m11-6-5 6" stroke={accent} strokeWidth="2" />
    <path d="M20 9h8m-14 23h3m14 0h3M4 17v6m40-6v6" />
    <path d="M14 40v2m20-2v2" strokeWidth="5" />
  </>,
  restaurant: <>
    <path d="M7 31a17 17 0 0 1 34 0Z" fill={accent} />
    <path d="M14 25q2-5 7-6" stroke="white" strokeWidth="3" />
    <path d="M24 14V9m-2 0h4M5 36h38l-5 5H10Z" fill="white" />
    <path d="M11 14c3-4-2-4 1-8m25 8c3-4-2-4 1-8" strokeWidth="2.2" />
  </>,
  lawyer: <>
    <path d="M24 7v32M7 13h34M15 41h18m-14-4h10" />
    <circle cx="24" cy="13" r="3.5" fill={accent} />
    <path d="m4 28 7-15 7 15m12 0 7-15 7 15" strokeWidth="2.3" />
    <path d="M3 28h16a8 7 0 1 1-16 0Zm26 0h16a8 7 0 1 1-16 0Z" fill={accent} />
  </>,
  shop: <>
    <path d="M8 20v21h32V20" fill="white" />
    <path d="M5 17 9 7h30l4 10v1a6 6 0 0 1-12 0 7 7 0 0 1-14 0 6 6 0 0 1-12 0Z" fill={accent} />
    <path d="m17 18 2-11m12 11L29 7M15 41V30h9v11m6-10h4" />
  </>,
  tools: <>
    <path d="M42 6c0 8-4 10-9 7s-4-6-2-9a12 12 0 0 0-11 16L6 34a5 5 0 0 0 7 7l14-14c11 3 18-6 15-21Z" fill={accent} />
    <path d="m11 36 1-1m-5-25 5 5m-5-5 3-3 5 5m15 22 7 7 5-5-7-7" />
  </>,
  contract: <>
    <rect x="7" y="5" width="29" height="37" rx="5" fill="white" />
    <path d="M14 14h14m-14 7h7m-7 14h4" />
    <path d="m24 31 14-14 5 5-14 14-7 2Z" fill={accent} />
  </>,
  government: <>
    <path d="M4 17 24 5l20 12v2H4Z" fill={accent} />
    <path d="M10 23v12m9-12v12m10-12v12m9-12v12M7 36h34M4 42h40M24 13v.1" />
  </>,
  gathering: <>
    <circle cx="24" cy="15" r="7" fill={accent} />
    <path d="M12 40v-3a12 12 0 1 1 24 0v3Z" fill={accent} />
    <path d="M11 12a5 5 0 0 0 0 10m26-10a5 5 0 0 1 0 10M10 27q-7 0-7 10h4m31-10q7 0 7 10h-4" />
  </>,
  worship: <>
    <path d="M7 40V21L24 8l17 13v19Z" fill={accent} />
    <path d="M4 42h40M18 40V30q0-5 6-8 6 3 6 8v10" fill="white" />
    <path d="M4 18 24 3l20 15" />
  </>,
  emergency: <>
    <path d="M10 33v-6a14 14 0 0 1 28 0v6" fill={accent} />
    <path d="M17 26q0-4 4-6" stroke="white" />
    <rect x="5" y="33" width="38" height="8" rx="3" fill="white" />
    <path d="M24 8V4M9 13 6 10m33 3 3-3" />
  </>,
} satisfies Record<string, ReactNode>;

const categorySymbols = {
  doctors: 'doctor', pharmacies: 'pharmacy', shops: 'shop', education: 'school', crafts: 'tools',
  restaurants: 'restaurant', lawyers: 'lawyer', clerics: 'contract', government: 'government',
  community: 'gathering', worship: 'worship', transport: 'transport', emergency: 'emergency',
} satisfies Record<DirectoryCategory, keyof typeof drawings>;

function SymbolTile({ symbol, need }: { symbol: keyof typeof drawings; need?: Need }) {
  return <span className="need-icon" data-symbol={symbol} data-need={need} aria-hidden="true">
    <svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2.8"
      strokeLinecap="round" strokeLinejoin="round" focusable="false">
      {drawings[symbol]}
    </svg>
  </span>;
}

export function NeedIcon({ kind }: { kind: Need }) {
  return <SymbolTile symbol={kind} need={kind} />;
}

export function SectionIcon({ category }: { category: DirectoryCategory }) {
  return <SymbolTile symbol={categorySymbols[category]} />;
}
