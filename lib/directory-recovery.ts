import { categories } from './data/base';
import { contributionHref } from './directory-contribution';
import { identifyLocality } from './directory-places';
import { createDirectoryHref, queryDirectoryListings, type DirectoryContact } from './directory-query';
import { requestedService } from './directory-specialties';
import type { DirectoryCategory, DirectoryListing } from './types';

type Scope = {
  query: string; village: string; contact: DirectoryContact; category?: DirectoryCategory;
  vehicle?: string; destination?: string;
};

// Only offer routes that have results. Keep fallback counts separate from the
// original zero and from the search analytics, including on transport pages.
export function recoveryOptions(listings: DirectoryListing[], scope: Scope) {
  const { query, village, category, contact, vehicle, destination } = scope;
  const local = identifyLocality(query, village);
  const service = local ? local.service : query;
  const area = local?.place.village || village;
  const specialty = requestedService(service);
  const links: { href: string; label: string; total: number }[] = [];
  const path = category ? '/directory/' + category : '/directory';
  const offer = (q: string, where: string, label: string) => {
    const options = { query: q, village: where, category, contact, vehicle, destination };
    const result = queryDirectoryListings(listings, options);
    if (result.total) links.push({
      label, total: result.total, href: createDirectoryHref(path, options) + '#reach-options',
    });
  };
  if (local?.conflict) offer(query, area, 'جرّب القرية التابعة لها المنطقة');
  if (local) offer(service, area, 'في نطاق ' + area);
  if (service && area !== 'all') offer(service, 'all', 'في كل العسيرات');
  if (!links.length && category && query) {
    const label = categories.find(c => c.id === category)?.shortLabel;
    offer('', area, (label || 'القسم') + (area === 'all' ? ' في المركز' : ' في ' + area));
  }
  return {
    local, links, specialty,
    contribute: contributionHref({ village: area, locality: local?.place.name, category, service: specialty }),
  };
}
