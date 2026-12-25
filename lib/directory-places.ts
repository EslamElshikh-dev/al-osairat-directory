import { villages } from './data/base';
import { normalizeDirectoryText as normalize } from './directory-text';
import type { DirectoryListing } from './types';

export type DirectoryLocality = { name: string; village: string; slug: string; aliases: string[] };
export type LocalityScope = { place: DirectoryLocality; service: string; conflict: boolean };
export type LocalityCoverage = { name: string; village: string; total: number };

function key(text: string) {
  // Keep the direction. The eastern and western localities are distinct.
  return normalize(text).replace(/^نجع /, '').replace(/ (الشرقي|الغربي)ه$/, ' $1');
}

export const directoryLocalities: DirectoryLocality[] = villages.flatMap(village =>
  village.localities.map(name => ({
    name, village: village.name, slug: village.slug,
    aliases: [...new Set([name, ...name.split(/[()]/)].map(key).filter(Boolean))],
  })),
);

const names = directoryLocalities.flatMap(place => place.aliases.map(alias => ({ alias, place })))
  .sort((a, b) => b.alias.length - a.alias.length);

// A bare name can also belong to a person. Offer the place explicitly and
// leave exact provider names searchable until the visitor picks the area.
export function namedLocality(query: string) {
  const value = normalize(query);
  return value ? names.find(({ alias }) => alias === value)?.place : undefined;
}

// Use whole geographical names. A surname alone, e.g. عباس, can be a provider.
export function identifyLocality(query: string, village?: string): LocalityScope | undefined {
  const scope = village && village !== 'all' ? village : '';
  const raw = query.trim().split(/\s+/);
  const normalized = normalize(query);
  if (!normalized) return;
  const text = normalized.replace(/ (الشرقي|الغربي)ه$/, ' $1');
  for (const { place, alias } of names) {
    if (text !== alias && !text.endsWith(' ' + alias)) continue;
    const head = text.slice(0, -alias.length).trim();
    const marker = /(?:^| )(?:في )?(?:ب?نجع|تابع|في)$/.exec(head);
    const namedArea = /^(?:اولاد |نجع |نجوع |حايط )| (?:الغربي|الشرقي|القبلي|البحري)$/.test(alias);
    if (!marker && !namedArea && (scope !== place.village || head)) continue;
    const remaining = marker ? head.slice(0, marker.index).trim() : head;
    const wordCount = remaining ? remaining.split(' ').length : 0;
    const service = raw.slice(0, wordCount).join(' ');
    return { place, service, conflict: Boolean(scope && scope !== place.village) };
  }
}

export function isListingInLocality(listing: DirectoryListing, place: DirectoryLocality) {
  if (listing.village !== place.village || listing.category === 'emergency') return false;
  if (listing.locality?.trim()) return place.aliases.includes(key(listing.locality));
  // Older records often have only an address. Require an address prefix, not a
  // business name, a passing reference to a school or a neighbouring landmark.
  const street = (listing.location || '').trim()
    .replace(/^(?:[23456789CFGHJMPQRVWX]{4}|[23456789CFGHJMPQRVWX]{8})\+[23456789CFGHJMPQRVWX]{2,4}[\s،,-]+/i, '');
  let address = normalize(street)
    .replace(/^(?:محافظه )?سوهاج /, '').replace(/^(?:مركز )?العسيرات /, '');
  const parent = normalize(place.village);
  if (address.startsWith('قريه ' + parent + ' ')) address = address.slice(parent.length + 6);
  else if (address.startsWith(parent + ' ')) address = address.slice(parent.length + 1);
  address = address.replace(/^(?:نجع |ناحيه )/, '').replace(/ (الشرقي|الغربي)ه(?= |$)/g, ' $1');
  return place.aliases.some(name => address === name || address.startsWith(name + ' '));
}

export function localityCoverage(listings: DirectoryListing[], village?: string): LocalityCoverage[] {
  const scoped = directoryLocalities.filter(place => !village || village === 'all' || place.village === village);
  return scoped.map(place => ({
    name: place.name,
    village: place.village,
    total: listings.filter(item => isListingInLocality(item, place)).length,
  }));
}
