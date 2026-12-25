import { categories } from './data/base';
import { contributionHref, contributionScope } from './directory-contribution';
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
  if (!links.length && category && query && !specialty) {
    const label = categories.find(c => c.id === category)?.shortLabel;
    offer('', area, (label || 'القسم') + (area === 'all' ? ' في المركز' : ' في ' + area));
  }
  const invitation = contributionScope({ village: area, locality: local?.place.name, category, service: specialty });
  let related: (typeof links)[number] | undefined;
  // A tailor isn't evidence of a specific garment. Offer a separate search
  // only when a broader craft query can actually help, retaining the contact filter.
  if (!links.length && (specialty === 'robes' || specialty === 'tailoring') && !local?.conflict
    && (!category || category === 'crafts' || category === 'shops')) {
    for (const where of new Set([area, 'all'])) {
      const options = { query: 'خياط', village: where, contact };
      const count = queryDirectoryListings(listings, options).total;
      if (count) {
        related = {
          href: createDirectoryHref('/directory', options) + '#reach-options',
          label: where === 'all' ? 'محلات الخياطة في العسيرات' : 'محلات الخياطة في ' + where,
          total: count,
        };
        break;
      }
    }
  }
  return { local, links, specialty, related, invitation, contribute: contributionHref(invitation) };
}
