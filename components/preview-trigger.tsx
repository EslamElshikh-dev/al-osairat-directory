'use client';

import { createContext, useContext, type ReactNode } from 'react';

export const OpenPreview = createContext<((id: string) => void) | null>(null);

export function PreviewTrigger({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const open = useContext(OpenPreview);
  if (!open) return children;
  return (
    <button type="button" className="button button--primary" aria-haspopup="dialog"
      aria-label={`معاينة ${title}`} onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        open(id);
      }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M2 12Q12-4 22 12Q12 28 2 12Z" /><circle cx="12" cy="12" r="3.4" />
      </svg>
      معاينة
    </button>
  );
}
