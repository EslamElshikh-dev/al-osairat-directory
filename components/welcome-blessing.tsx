'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const KEY = 'osairat:welcome-blessing:v1';

export function WelcomeBlessing() {
  const [visible, setVisible] = useState(false);
  const skip = /^\/(?:directory|listing)(?:\/|$)/.test(usePathname());
  useEffect(() => {
    // Small screens already have the greeting in the notification panel.
    // A floating toast would cover the first row of services.
    if (skip || window.matchMedia('(max-width: 760px)').matches) return;
    try {
      if (window.localStorage.getItem(KEY)) return;
    } catch { /* Private browsing may disallow storage. */ }
    const timeout = window.setTimeout(() => {
      setVisible(true);
      // Mark only after actually showing it: effect cleanup must not consume the first visit.
      try { window.localStorage.setItem(KEY, 'seen'); } catch {}
    }, 1200);
    return () => window.clearTimeout(timeout);
  }, [skip]);
  useEffect(() => {
    if (!visible) return;
    const dismiss = () => setVisible(false);
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    const timeout = window.setTimeout(dismiss, 15_000);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [visible]);
  if (!visible || skip) return null;

  return <aside className="welcome-blessing" aria-label="رسالة ترحيب" role="status">
    <div><strong>نورت الدليل 🤍</strong><p>اللهم صل وسلم وزد وبارك على سيدنا محمد.</p></div>
    <button type="button" onClick={() => setVisible(false)} aria-label="إغلاق رسالة الترحيب">×</button>
  </aside>;
}
