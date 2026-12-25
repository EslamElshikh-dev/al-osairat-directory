/** Lightweight matching for public lists. Keep names, numbers and village boundaries intact. */
export function normalizeLocalText(value: string) {
  return value.normalize('NFKC').toLowerCase()
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
    .replace(/[\u064B-\u065F\u0670ـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function localMatcher(query: string) {
  const terms = normalizeLocalText(query).split(' ').filter(Boolean);
  return (...fields: (string | null | undefined)[]) => {
    if (!terms.length) return true;
    const content = normalizeLocalText(fields.join(' '));
    return terms.every(term => content.includes(term));
  };
}

type ListingSummary = { category: string; title: string; village: string };
export function findReportable<T extends ListingSummary>(items: T[], name: string, village: string) {
  const key = normalizeLocalText(name);
  if (key.length < 2) return [];
  const matches = localMatcher(name);
  return items.filter(item => item.category !== 'emergency'
    && (!village || item.village === village) && matches(item.title))
    .sort((a, b) => Number(normalizeLocalText(b.title) === key) - Number(normalizeLocalText(a.title) === key)
      || a.title.localeCompare(b.title, 'ar'));
}

/** A shared village link is explicit. Keep other searches and private saved items off the URL. */
export function setVillageInUrl(village: string, anchor: string) {
  const url = new URL(window.location.href);
  if (village) url.searchParams.set('village', village);
  else url.searchParams.delete('village');
  url.hash = anchor;
  window.history.replaceState(null, '', url);
}

export function savedJobIds(raw: string | null, availableIds: ReadonlySet<string>) {
  if (!raw) return new Set<string>();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set<string>(parsed.filter(id => typeof id === 'string' && availableIds.has(id)));
    }
  } catch {
    // Ignore obsolete or malformed data in this browser.
  }
  return new Set<string>();
}
