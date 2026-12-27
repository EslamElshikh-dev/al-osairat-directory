'use client';

import Image from '@/components/site-image';
import Link, { useLinkStatus } from 'next/link';
import { Fragment } from 'react';
import { usePathname } from 'next/navigation';

type NavItem = {
  href: string;
  label: string;
  match: (pathname: string) => boolean;
  primary?: boolean;
  icon: React.ReactNode;
};

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const items: NavItem[] = [
  {
    href: '/',
    label: 'الرئيسية',
    match: (pathname) => pathname === '/',
    icon: (
      <svg {...iconProps}>
        <path d="m4.5 10 7.5-6 7.5 6v8.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2Z" fill="var(--nav-accent, none)" />
        <path d="M2 11.5 10.7 4a2 2 0 0 1 2.6 0l8.7 7.5M9.5 20.5v-6a2.5 2.5 0 1 1 5 0v6" />
      </svg>
    ),
  },
  {
    href: '/villages',
    label: 'القرى',
    match: (pathname) => pathname.startsWith('/villages') || pathname.startsWith('/localities'),
    icon: (
      <svg {...iconProps}>
        <path d="M3.5 20V9L9 6v14m6.5 0V9l5 3v8" />
        <path d="M9 20V3l6.5 3.5V20Z" fill="var(--nav-accent, none)" />
        <path d="M2 20h20M12 8v.3m0 3v.3M6.2 11v.3M12 20v-4" />
      </svg>
    ),
  },
  {
    href: '/directory',
    label: 'الدليل',
    match: (pathname) => pathname.startsWith('/directory') || pathname.startsWith('/listing'),
    icon: (
      <svg {...iconProps}>
        <circle cx="10.5" cy="10.5" r="7.2" fill="var(--nav-accent, none)" />
        <path d="m15.8 15.8 5.1 5.1M7.3 9h6.4m-6.4 3.3h4" />
      </svg>
    ),
  },
  {
    href: '/jobs',
    label: 'الوظائف',
    match: (pathname) => pathname.startsWith('/jobs'),
    icon: (
      <svg {...iconProps}>
        <rect x="2.5" y="7.5" width="19" height="13" rx="2.5" fill="var(--nav-accent, none)" />
        <path d="M8 7.5v-2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2.5 12q9.5 3 19 0M12 13.5v2.2" />
      </svg>
    ),
  },
];

function MobileNavProgress() {
  const { pending } = useLinkStatus();

  return (
    <span
      className={`mobile-nav__progress${pending ? ' is-pending' : ''}`}
      aria-hidden="true"
    />
  );
}

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-nav" aria-label="التنقل الرئيسي على الجوال">
      <div className="mobile-nav__dock">
        {items.map((item, index) => {
          const active = item.match(pathname);
          return (
            <Fragment key={item.href}>
              {index === 2 ? (
                <button
                  type="button"
                  className="mobile-nav__item mobile-nav__item--sand"
                  aria-label="افتح سَند، مساعد دليل العسيرات"
                  aria-haspopup="dialog"
                  data-sand-trigger="true"
                  onClick={() => window.dispatchEvent(new CustomEvent('sand:context'))}
                >
                  <span className="mobile-nav__sand-avatar">
                    <Image
                      src="/images/sand-avatar-v3.webp"
                      alt=""
                      width={43}
                      height={43}
                      sizes="43px"
                      loading="eager"
                      fetchPriority="high"
                    />
                  </span>
                  <span className="mobile-nav__label">سَند</span>
                </button>
              ) : null}
              <Link
                href={item.href}
                prefetch={false}
                aria-current={active ? 'page' : undefined}
                className={`mobile-nav__item${active ? ' is-active' : ''}`}
              >
                <span className="mobile-nav__icon">{item.icon}</span>
                <span className="mobile-nav__label">{item.label}</span>
                <span className="mobile-nav__active-dot" aria-hidden="true" />
                <MobileNavProgress />
              </Link>
            </Fragment>
          );
        })}
      </div>
    </nav>
  );
}
