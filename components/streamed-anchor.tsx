'use client';

import { useEffect } from 'react';

/** The first HTML chunk can contain only the loading screen when a shared link opens. */
export function StreamedAnchor({ id }: { id: string }) {
  useEffect(() => {
    const fragment = '#' + id;
    if (window.location.hash !== fragment) return;
    const frame = window.requestAnimationFrame(() => {
      // Preserve any scrolling already done by the browser, Next or the visitor.
      if (window.scrollY === 0 && window.location.hash === fragment) {
        document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [id]);
  return null;
}
