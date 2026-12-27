import { categories } from './data/base';
import { contactOptions, listingAvailability, type DirectoryContact } from './directory-query';
import type { DirectoryListing } from './types';

type Counts = Record<DirectoryContact, number>;
const empty = (): Counts => ({ all: 0, call: 0, whatsapp: 0, map: 0 });

// Send just the counts to the phone. A village never needs to download the listing data to browse.
export function directorySections(listings: readonly DirectoryListing[]) {
  const sections = categories.map(({ id, shortLabel }) => ({
    id, label: shortLabel, totals: empty(), villages: new Map<string, Counts>(),
  }));
  const byId = new Map(sections.map(section => [section.id, section]));
  for (const listing of listings) {
    const section = byId.get(listing.category);
    if (!section) continue;
    const available = listingAvailability(listing);
    const local = section.villages.get(listing.village) ?? empty();
    section.villages.set(listing.village, local);
    for (const { value } of contactOptions) {
      if (available[value]) {
        section.totals[value]++;
        local[value]++;
      }
    }
  }
  return sections.map(({ villages, ...section }) => ({
    ...section, villages: Object.fromEntries(villages),
  }));
}

export type DirectorySections = ReturnType<typeof directorySections>;
