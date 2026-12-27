import type { ReactNode } from 'react';

export const quickNeeds = [
  ['doctor', 'دكتور'], ['pharmacy', 'صيدلية'], ['school', 'مدرسة'], ['electrician', 'كهربائي'],
  ['plumber', 'سباك'], ['transport', 'مواصلات'], ['restaurant', 'مطعم'], ['lawyer', 'محامي'],
] as const;

type Need = typeof quickNeeds[number][0];

// Solid silhouettes and a single light source keep the eight symbols legible at small sizes.
const shapes = {
  doctor: <>
    <path d="M24 36v6a12 12 0 0 0 24 0V31" stroke="#04564f" strokeWidth="5"/>
    <path d="M15 12Q5 9 10 25q4 12 14 12t14-12q5-16-5-13" stroke="#35786f" strokeWidth="4"/>
    <path d="M10 24q4 13 14 13t14-13" stroke="#09a888" strokeWidth="7"/>
    <path d="M12 23q4 11 12 11t12-11" stroke="#59dcbd" strokeWidth="2.5"/>
    <path d="M15 10v5m17-5v5" stroke="#004940" strokeWidth="6"/>
    <circle cx="48" cy="27" r="10" fill="#0a776c"/>
    <circle cx="48" cy="25" r="8.5" fill="#f7fffe" stroke="#20b396" strokeWidth="2"/>
    <circle cx="48" cy="25" r="4.5" fill="#087a71"/>
  </>,
  pharmacy: <>
    <path d="M22 21v-7q0-4 4-4h12q4 0 4 4v7" stroke="#9e3049" strokeWidth="5"/>
    <rect x="6" y="19" width="52" height="36" rx="9" fill="#b92c51"/>
    <rect x="6" y="16" width="52" height="35" rx="9" fill="#ff5569"/>
    <path d="M6 30v-5q0-9 9-9h34q9 0 9 9v5Z" fill="#ff8190"/>
    <path d="M13 21h21" stroke="#ffb0b8" strokeWidth="2.5"/>
    <path d="M32 26v17m-8.5-8.5h17" stroke="white" strokeWidth="7"/>
    <path d="M12 32v4m40-4v4" stroke="#b32a4e" strokeWidth="3.5"/>
  </>,
  school: <>
    <path fill="#442786" d="M13 26v16q18 14 38 0V26Z"/>
    <path fill="#7145ca" d="M13 24v16q9 7 18 7V30Z"/>
    <path d="m4 25 28-12 28 12v4L32 41 4 29z" fill="#402878"/>
    <path d="M3 24 32 11l29 13-29 13Z" fill="#9267ec"/>
    <path d="M3 24h58L32 37Z" fill="#7d52d8"/>
    <path d="m32 24 22 6v12" stroke="#ffcc4d" strokeWidth="3"/>
    <ellipse cx="32" cy="23.5" rx="5" ry="3" fill="#4a2b8a"/>
    <path d="M54 39q4 0 4 12h-8q0-12 4-12Z" fill="#f8a826"/>
    <path d="m53 44-1 5" stroke="#ffe688" strokeWidth="2"/>
  </>,
  electrician: <>
    <path d="M32 7V3M15 13l-4-4m38 4 4-4M9 27H4m51 0h5M13 40l-4 3m42-3 4 3" stroke="#ee8b07" strokeWidth="3.5"/>
    <rect x="24" y="42" width="16" height="15" rx="6" fill="#3a5361"/>
    <path d="M24 51h16" stroke="#92acb4" strokeWidth="3"/>
    <path d="M23 46c0-9-9-11-9-20a18 18 0 0 1 36 0c0 10-9 12-9 20" fill="#ffab13"/>
    <circle cx="32" cy="25" r="16" fill="#ffcf37"/>
    <path d="M20 24q1-8 10-10" stroke="#fff2ac" strokeWidth="3.5"/>
    <path d="m35 15-11 14h7l-2 11 12-15h-8Z" fill="#bd5409"/>
  </>,
  plumber: <>
    <rect x="5" y="21" width="9" height="24" rx="3" fill="#3364b5"/>
    <path d="M30 25V13m-9 0h18" stroke="#3463a3" strokeWidth="5"/>
    <path d="M14 26h29q13 0 13 13v4H44v-2q0-4-4-4H14Z" fill="#2386de"/>
    <path d="M14 27h30q10 0 10 12" stroke="#71c7ff" strokeWidth="4"/>
    <circle cx="30" cy="31" r="10" fill="#2265bf"/>
    <circle cx="30" cy="30" r="6.6" fill="#ddf6ff"/>
    <path d="M30 27v6m-3-3h6" stroke="#2189d4" strokeWidth="3"/>
    <path d="M6 23v17" stroke="#78c4ff" strokeWidth="3"/>
    <path d="M50 45q-10 13 0 13t0-13" fill="#0ba3dd"/>
    <path d="M48 53v1" stroke="white" strokeWidth="2"/>
  </>,
  transport: <>
    <path d="M16 47v7m32-7v7" stroke="#173e4c" strokeWidth="8"/>
    <path d="M7 23v8m50-8v8" stroke="#177885" strokeWidth="5"/>
    <rect x="10" y="7" width="44" height="44" rx="9" fill="#057483"/>
    <rect x="10" y="6" width="44" height="40" rx="9" fill="#18b8c3"/>
    <path d="M15 21q0-4 4-4h26q4 0 4 4v11H15Z" fill="#164a62"/>
    <path d="M17 19h16L20 31h-3zm21 0h6L31 31h-6Z" fill="#5a9baa"/>
    <path d="M24 12h16" stroke="#ffdf7f" strokeWidth="4"/>
    <path d="M17 39h4m22 0h4" stroke="#fbfaf4" strokeWidth="5"/>
    <path d="M29 43h6" stroke="#066575" strokeWidth="3"/>
  </>,
  restaurant: <>
    <path d="M18 16q-6-4 0-10m27 10q-5-4 1-10" stroke="#f39749" strokeWidth="3"/>
    <rect x="28" y="10" width="8" height="11" rx="4" fill="#ad4620"/>
    <path d="M9 42a23 23 0 0 1 46 0Z" fill="#f37229"/>
    <path d="M11 38q6-18 22-18t18 18Z" fill="#ff994b"/>
    <path d="M17 34q2-7 10-9" stroke="#ffe6b6" strokeWidth="4"/>
    <path d="M4 43h56l-6 8H10z" fill="#ae4525"/>
    <path d="M6 44h52" stroke="#feaf41" strokeWidth="4"/>
  </>,
  lawyer: <>
    <path d="M32 10v39M23 48h18m-24 6h30" stroke="#774628" strokeWidth="5"/>
    <path d="M4 34 13 15l9 19m20 0 9-19 9 19" stroke="#986038" strokeWidth="2.8"/>
    <path d="M10 15h44" stroke="#d79031" strokeWidth="5"/>
    <circle cx="32" cy="15" r="6" fill="#a86328"/><circle cx="32" cy="14" r="3" fill="#ffe389"/>
    <path d="M2 33h22a11 10 0 0 1-22 0zm38 0h22a11 10 0 0 1-22 0Z" fill="#c17b33"/>
    <path d="M3 33h20l-4 5H7zm38 0h20l-4 5H45Z" fill="#ffc75b"/>
  </>,
} satisfies Record<Need, ReactNode>;

export function NeedIcon({ kind }: { kind: Need }) {
  return <span className="need-icon" data-need={kind} aria-hidden="true">
    <svg viewBox="0 0 64 64" width="44" height="44" fill="none"
      strokeLinecap="round" strokeLinejoin="round" focusable="false">
      {shapes[kind]}
    </svg>
  </span>;
}
