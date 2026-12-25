import {
  canonicalizeDirectoryQuery, createDirectoryHref, queryDirectoryListings, readDirectoryParams,
  type DirectoryContact,
} from './directory-query';
import { getTopSubCategories } from './programmatic-seo';
import { getShopSpecialtyFacets } from './shop-specialty-facets';
import type { DirectoryCategory, DirectoryListing } from './types';

type Scope = {
  category: DirectoryCategory; village?: string; contact: DirectoryContact;
  vehicle?: string; destination?: string;
};

function shortLabel(label: string) {
  if (label.length <= 42) return label;
  // Keep degrees and long descriptions on the listing, out of the links.
  const first = label.split(/(?:،|،?\s+و(?:جراح|علاج|أمراض|امراض)|\s+(?:ماجستير|زمالة|دكتوراه))/u)[0].trim();
  if (first.length > 42 || first.length < 5) return '';
  return first.replace(/^(?:أخصائ[يى]ة?|استشار[يى]ة?)\s+/, '').replace('الجراحه العامه', 'الجراحة العامة');
}

// The caller supplies the same vehicle/destination-filtered pool as the page.
// Every count is a replay of the actual link, not the number of equal labels.
export function categoryShortcuts(listings: DirectoryListing[], scope: Scope) {
  const { category, village, contact } = scope;
  const pool = listings.filter(item => item.category === category
    && (!village || village === 'all' || item.village === village));
  const candidates = category === 'shops' ? getShopSpecialtyFacets(pool, 30)
    : getTopSubCategories(pool, 24).map(item => {
      const label = shortLabel(item.label);
      return { label, query: label };
    });
  const choices: { label: string; href: string; count: number }[] = [];
  const seen = new Set<string>();
  for (const { label, query } of candidates) {
    const key = canonicalizeDirectoryQuery(query);
    if (!key || query.length > 100 || seen.has(key)) continue;
    seen.add(key);
    const parsed = readDirectoryParams({ q: query, village, contact });
    if (!parsed.q || parsed.village !== village || (parsed.contact || 'all') !== contact) continue;
    const count = queryDirectoryListings(pool, { category, village, contact, query: parsed.q }).total;
    if (!count) continue;
    const href = createDirectoryHref('/directory/' + category, { ...scope, query }) + '#reach-options';
    choices.push({ label, href, count });
    if (choices.length === (category === 'shops' ? 12 : 8)) break;
  }
  return choices;
}
