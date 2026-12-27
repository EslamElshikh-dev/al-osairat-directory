'use client';

import { useEffect, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ActionIcon } from './action-icon';

// One jump in this tab only. Search text never goes in storage or in a shared link.
type Position = { results: string; detail: string; id: string; top: number };
let last: Position | null = null;

function cardFor(section: HTMLElement, id: string) {
  return Array.from(section.querySelectorAll<HTMLElement>('article[data-analytics-listing-id]'))
    .find(card => card.dataset.analyticsListingId === id);
}

export function rememberResult(event: MouseEvent<HTMLElement>) {
  if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      !(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href]');
  if (!link || link.target || link.origin !== location.origin || !link.pathname.startsWith('/listing/')) return;
  const id = link.closest<HTMLElement>('[data-analytics-listing-id]')?.dataset.analyticsListingId;
  if (!id) return;
  const rect = cardFor(event.currentTarget, id)?.getBoundingClientRect();
  if (!rect) return;
  // Stepping through previews can put the selected card entirely outside the viewport.
  const center = Math.max(78, (innerHeight - rect.height) / 2);
  const outside = rect.top < 76 || rect.bottom > innerHeight - 85;
  const top = outside && link.closest('dialog') ? center : rect.top;
  last = { results: location.href, detail: link.href, id, top };
}

export function useReturnPosition(hydrated: boolean, view: string) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!hydrated || !last || last.results !== location.href) return;
    const saved = last;
    // Wait for the view preference and the router's fragment scroll before correcting the offset.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!ref.current || last !== saved || location.href !== saved.results) return;
        last = null;
        const card = cardFor(ref.current, saved.id);
        if (!card) return;
        window.scrollBy({ top: card.getBoundingClientRect().top - saved.top, behavior: 'instant' });
        card.querySelector<HTMLElement>('h3 a')?.focus({ preventScroll: true });
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          card.animate([{ outline: '2px solid #26966d' }, { outline: '2px solid transparent' }], { duration: 1400 });
        }
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [hydrated, view]);
  return ref;
}

const currentPosition = () => last && last.detail === location.href ? last : null;
const noPosition = () => null;
const subscribe = (notify: () => void) => {
  window.addEventListener('popstate', notify);
  window.addEventListener('hashchange', notify);
  return () => {
    window.removeEventListener('popstate', notify);
    window.removeEventListener('hashchange', notify);
  };
};

export function ReturnToResults() {
  const saved = useSyncExternalStore(subscribe, currentPosition, noPosition);
  const router = useRouter();
  useEffect(() => () => {
    if (last && location.href !== last.results && location.pathname !== new URL(last.detail).pathname) last = null;
  }, []);
  if (!saved) return null;
  return <Link prefetch={false} href={saved.results} onNavigate={event => {
    event.preventDefault();
    router.back();
  }}><ActionIcon name="arrow" />رجوع للنتائج</Link>;
}
