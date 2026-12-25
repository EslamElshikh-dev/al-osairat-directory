'use client';

import { useState } from 'react';
import { contributionInvite, type ContributionScope } from '@/lib/directory-contribution';
import styles from './contribution-copy.module.css';

export function ContributionCopy({ scope, withLink = false, inverse = false }: {
  scope: ContributionScope; withLink?: boolean; inverse?: boolean;
}) {
  const { href, label, message } = contributionInvite(scope);
  const [result, setResult] = useState<{ text: string; manual: boolean }>();
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setResult({ text, manual: false });
    } catch { setResult({ text, manual: true }); }
  }
  const current = result?.text === href || result?.text === message ? result : undefined;
  return <div className={styles.copy} data-inverse={inverse}>
    {withLink && <button type="button" onClick={() => copy(href)} aria-label={'انسخ رابط المساهمة في ' + label}>
      نسخ رابط المساهمة
    </button>}
    <button type="button" onClick={() => copy(message)} aria-label={'انسخ دعوة للمساهمة في ' + label}>
      نسخ دعوة للمشاركة
    </button>
    <small role="status">{current && (current.manual ? 'حدّد النص وانسخه يدويًا' :
      current.text === href ? 'تم نسخ الرابط' : 'تم نسخ الدعوة والرابط')}</small>
    {current?.manual && <textarea aria-label="نص للنسخ يدويًا" readOnly value={current.text}
      rows={current.text === href ? 2 : 5} dir="auto" onFocus={e => e.currentTarget.select()}
      onClick={e => e.currentTarget.select()} />}
  </div>;
}
