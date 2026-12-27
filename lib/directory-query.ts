import { normalizeDirectoryText, toAsciiDigits } from './directory-text';
import { requestedService, specialtyRank } from './directory-specialties';
import { identifyLocality, isListingInLocality, namedLocality } from './directory-places';
import { hasListingMap, phoneHref, whatsappHref } from './site';
import { villages } from './data/base';
import { contactRequest } from './sand/intent';
import type { DirectoryCategory, DirectoryListing } from './types';

export { normalizeDirectoryText } from './directory-text';

export const DIRECTORY_PAGE_SIZE = 24;

const MIN_PARTIAL_TOKEN_LENGTH = 4;

const categorySearchTerms: Record<DirectoryCategory, string> = {
  doctors: 'اطباء دكاتره دكتور طبيب عيادات عياده طب رعايه صحيه',
  pharmacies: 'صيدليات صيدليه دواء ادويه مستلزمات طبيه',
  shops: 'محلات متاجر متجر سوق اسواق تسوق',
  education: 'تعليم مدارس مدرسه معاهد معهد حضانات حضانه روضه',
  crafts: 'حرفيين حرفي صنايعي خدمات فنيه',
  restaurants: 'مطاعم مطعم اكل طعام وجبات ضيافه',
  lawyers: 'محامين محامي محاماه قانون استشارات قانونيه',
  clerics: 'ماذون ماذونين مشايخ شيخ زواج',
  government: 'خدمات حكوميه جهات حكوميه بريد مرافق خدمات عامه',
  community: 'دواوين منادر مجالس عائلات مجتمع',
  worship: 'مساجد مسجد جوامع جامع كنائس كنيسه دور عباده',
  transport: 'مواصلات نقل سواقين سائقين سواق مواصلات عامه',
  emergency: 'طوارئ اسعاف شرطه مطافي نجده',
};


const synonymGroups = [
  ['دكتور', 'دكتوره', 'طبيب', 'طبيبه', 'د'],
  ['صيدليه', 'صيدليات', 'الصيدليه', 'الصيدليات'],
  ['سباك', 'سباكه', 'السباك', 'سباكين', 'السباكه'],
  ['كهربائي', 'كهرباء', 'كهربا', 'الكهربائي', 'الكهرباء'],
  ['نجار', 'نجاره', 'النجار', 'النجاره', 'نجارين'],
  ['محامي', 'محام', 'محامين', 'محامون'],
  ['مطعم', 'مطاعم'],
  ['حرفي', 'حرفيين', 'حرفيون'],
  ['معمل', 'معامل', 'مختبر', 'مختبرات', 'تحاليل'],
  ['حضانه', 'حضانات', 'روضه', 'روضات', 'الحضانه', 'الحضانات'],
  ['مدرسه', 'مدارس', 'المدرسه', 'المدارس'],
  ['عياده', 'عيادات', 'العياده', 'العيادات'],
  ['معهد', 'معاهد', 'المعهد', 'المعاهد'],
  ['اسنان', 'dentist', 'dental'],
  ['اطفال', 'طفل'],
  ['جمعيه', 'الجمعيه'],
  ['زراعيه', 'الزراعيه'],
];

const synonymMap = new Map<string, string>();
for (const group of synonymGroups) {
  const canonical = group[0];
  for (const token of group) synonymMap.set(normalizeDirectoryText(token), canonical);
}

const displayReplacements: Array<[RegExp, string]> = [
  [/اخصائية/g, 'أخصائية'],
  [/اخصائي/g, 'أخصائي'],
  [/اسنشاري/g, 'استشاري'],
  [/صيدليه/g, 'صيدلية'],
  [/مستشفي/g, 'مستشفى'],
  [/اولاد حمزه/g, 'أولاد حمزة'],
  [/اولاد حمزة/g, 'أولاد حمزة'],
  [/امراض/g, 'أمراض'],
  [/الاعصاب/g, 'الأعصاب'],
];

export function canonicalizeDirectoryQuery(value: string) {
  return normalizeDirectoryText(value)
    .split(' ')
    .filter(Boolean)
    .map((token) => synonymMap.get(token)
      || (token.startsWith('و') && synonymMap.get(token.slice(1)))
      || token)
    .join(' ');
}

function editDistanceAtMostOne(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < 4 || b.length < 4) return false;

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }

    edits += 1;
    if (edits > 1) return false;

    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }

  if (i < a.length || j < b.length) edits += 1;
  return edits <= 1;
}

function normalizedField(value?: string) {
  return value ? canonicalizeDirectoryQuery(value) : '';
}

function meaningfulPartialMatch(candidate: string, queryToken: string) {
  if (candidate.length < MIN_PARTIAL_TOKEN_LENGTH || queryToken.length < MIN_PARTIAL_TOKEN_LENGTH) {
    return false;
  }
  // A short word buried in a longer query is not a match. Keep common Arabic prefixes.
  return candidate.includes(queryToken)
    || queryToken.replace(/^(?:وال|بال|كال|لل|ال|و)/, '') === candidate;
}

function tokenMatchRatio(value: string, queryTokens: string[]) {
  if (!value || !queryTokens.length) return 0;
  const fieldTokens = value.split(' ').filter(Boolean);
  const matched = queryTokens.filter((queryToken) =>
    fieldTokens.some(
      (candidate) =>
        candidate === queryToken
        || meaningfulPartialMatch(candidate, queryToken)
        || (editDistanceAtMostOne(candidate, queryToken) && !namedLocality(queryToken)),
    ),
  ).length;
  return matched / queryTokens.length;
}

function fieldRelevance(value: string, normalizedQuery: string, queryTokens: string[], weight: number) {
  if (!value) return 0;
  if (value === normalizedQuery) return weight * 1.45;
  // A short name like طه must not match the ending of شرطة or خياطة.
  if (normalizedQuery.length < MIN_PARTIAL_TOKEN_LENGTH && /^[\p{Script=Arabic}]+$/u.test(normalizedQuery)) {
    return value.split(' ').includes(normalizedQuery) ? weight : 0;
  }
  if (value.startsWith(`${normalizedQuery} `) || value.startsWith(normalizedQuery)) return weight * 1.25;
  if (value.includes(normalizedQuery)) return weight * 1.1;

  const ratio = tokenMatchRatio(value, queryTokens);
  if (ratio === 1) return weight * 0.9;
  if (ratio >= 0.5) return weight * 0.45 * ratio;
  return 0;
}

export function directorySearchRelevance(listing: DirectoryListing, query: string) {
  const normalizedQuery = canonicalizeDirectoryQuery(query);
  if (!normalizedQuery) return 0;
  const queryTokens = normalizedQuery.split(' ').filter(Boolean);

  const title = normalizedField(listing.title);
  const subCategory = normalizedField(listing.subCategory);
  const description = normalizedField(listing.description);
  const village = normalizedField(listing.village);
  const locality = normalizedField(listing.locality);
  const location = normalizedField(listing.location);
  const phone = normalizedField(listing.phone);
  const categoryTerms = normalizedField(categorySearchTerms[listing.category]);

  return (
    fieldRelevance(title, normalizedQuery, queryTokens, 120)
    + fieldRelevance(subCategory, normalizedQuery, queryTokens, 80)
    + fieldRelevance(description, normalizedQuery, queryTokens, 30)
    + fieldRelevance(village, normalizedQuery, queryTokens, 22)
    + fieldRelevance(locality, normalizedQuery, queryTokens, 18)
    + fieldRelevance(location, normalizedQuery, queryTokens, 8)
    + fieldRelevance(categoryTerms, normalizedQuery, queryTokens, 42)
    + fieldRelevance(phone, normalizedQuery, queryTokens, 3)
  );
}

// A landmark in an address or a generic category must not imply a service.
const tradeRequest = /^(?:سباك|نجار)(?: |$)/;
const categoryIntents = new Map<string, DirectoryCategory>([
  ['صيدليه', 'pharmacies'], ['مدرسه', 'education'], ['مدارس', 'education'],
  ['محامي', 'lawyers'], ['مطعم', 'restaurants'], ['دكتور', 'doctors'],
  ['دكاتره', 'doctors'], ['اطباء', 'doctors'], ['اسنان', 'doctors'],
  ['معمل', 'doctors'], ['حضانه', 'education'], ['مواصلات', 'transport'],
  ['عياده', 'doctors'], ['معهد', 'education'],
]);

// A category can contain multiple services. Check a requested specialty against
// the provider's own identity, never the category keywords or its street address.
const specificServices = new Map<string, RegExp>([
  ['صيدليه', /(?:^| )(?:ال)?(?:صيدليه|صيدليات|صيدله|pharmacy)(?: |$)/],
  ['مدرسه', /(?:^| )(?:ال)?(?:مدرسه|مدارس)(?: |$)/],
  ['حضانه', /(?:^| )(?:ال)?(?:حضانه|حضانات|روضه|رياض اطفال)(?: |$)/],
  ['معهد', /(?:^| )(?:ال)?(?:معهد|معاهد)(?: |$)/],
  ['معمل', /(?:^| )(?:ال)?(?:معمل|معامل|مختبر|مختبرات|تحاليل)(?: |$)/],
  ['اسنان', /(?:^| )(?:ال)?(?:اسنان|dentist|dental)(?: |$)/],
  ['مطعم', /(?:^| )(?:ال)?(?:مطعم|مطاعم|وجبات|فطاير|بروست|شاورما|ساندويتشات|بيتزا)(?: |$)/],
]);

function matchesService(listing: DirectoryListing, term: string) {
  const specific = specificServices.get(term);
  if (specific) return specific.test(normalizeDirectoryText(listing.title + ' ' + (listing.subCategory || '')));
  if (['دكتور', 'دكاتره', 'اطباء', 'عياده'].includes(term)) {
    const title = normalizeDirectoryText(listing.title);
    if (/^(?:ال)?(?:معمل|معامل|مختبر|خدمات تمريض|مستشفي|حضانه)(?: |$)/.test(title)) return false;
    const specialty = normalizeDirectoryText(listing.subCategory || '');
    return !/تمريض|غسيل كلوي|تحاليل/.test(specialty)
      && /(?:^| )(?:ال)?(?:د|دكتور|دكتوره|طبيب|طبيبه|عياده|عيادات|اخصايي|اخصاييه|استشاري|استشاريه|اطفال|اسنان|باطنه|عظام|جلديه|عيون|نساء|جراحه)(?: |$)/.test(title + ' ' + specialty);
  }
  return true;
}

function matchesSearch(listing: DirectoryListing, normalizedQuery: string, needsTradesperson: boolean) {
  if (!normalizedQuery) return false;
  const queryTokens = Array.from(new Set(normalizedQuery.split(' ').filter(Boolean)));
  if (!queryTokens.length) return false;
  const intent = categoryIntents.get(queryTokens[0]);
  if (intent && (listing.category !== intent || !matchesService(listing, queryTokens[0]))) return false;
  if (needsTradesperson) {
    if (listing.category !== 'crafts') return false;
    const services = normalizedField([listing.subCategory, listing.title, listing.description].filter(Boolean).join(' '));
    if (!services.includes(queryTokens[0])) return false;
  }
  // A street or next-door clinic is not the requested provider.
  if (intent && queryTokens.length > 1) {
    const service = normalizedField([listing.title, listing.subCategory, listing.description, listing.locality, listing.village].join(' '));
    if (tokenMatchRatio(service, queryTokens.slice(1)) < 1) return false;
  }

  // For compound searches such as "حضانات جزيرة أولاد حمزة", require every
  // meaningful token to be present somewhere across the listing. This prevents
  // a village-only match from returning unrelated shops, hospitals or trades.
  if (queryTokens.length > 1) {
    const searchableCorpus = [
      listing.title,
      listing.subCategory,
      listing.description,
      listing.village,
      listing.locality,
      listing.location,
      listing.phone,
      categorySearchTerms[listing.category],
    ]
      .map((value) => normalizedField(value))
      .filter(Boolean)
      .join(' ');

    if (tokenMatchRatio(searchableCorpus, queryTokens) < 1) return false;
  }

  return true;
}

function cleanDisplayText(value?: string) {
  if (!value) return undefined;
  let cleaned = toAsciiDigits(value)
    .replace(/\\\*\\\*/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [pattern, replacement] of displayReplacements) cleaned = cleaned.replace(pattern, replacement);
  cleaned = cleaned
    .replace(/(^|\s)د\s*\/\s*/g, '$1د/ ')
    .replace(/دكتور\s*\/\s*/g, 'دكتور/ ')
    .replace(/\s+([،؛:.])/g, '$1');
  return cleaned || undefined;
}

function cleanPhone(value?: string) {
  const cleaned = cleanDisplayText(value);
  if (!cleaned) return undefined;
  const compact = cleaned.replace(/[^\d+]/g, '');
  return /^\+?\d{7,15}$/.test(compact) ? compact : cleaned;
}

function cleanHours(value: string | undefined, village: string) {
  const cleaned = cleanDisplayText(value);
  if (!cleaned) return undefined;

  const normalized = normalizeDirectoryText(cleaned);
  const normalizedVillage = normalizeDirectoryText(village);
  const hasTimeSignal = /(السبت|الاحد|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعه|يوميا|صباح|مساء|عصر|ظهر|ليلا|ساعه|مفتوح|مغلق|حتى|الي)/.test(normalized);

  // Some legacy rows accidentally stored a village/address fragment in the hours field.
  // Suppress only the clearly invalid pattern instead of guessing business hours.
  if (!hasTimeSignal && normalizedVillage && normalized.startsWith(normalizedVillage) && /\d/.test(normalized)) {
    return undefined;
  }

  return cleaned;
}

export function normalizeDirectoryListing(listing: DirectoryListing): DirectoryListing {
  const village = cleanDisplayText(listing.village) || listing.village;

  return {
    ...listing,
    title: cleanDisplayText(listing.title) || listing.title,
    subCategory: cleanDisplayText(listing.subCategory),
    location: cleanDisplayText(listing.location) || listing.location,
    village,
    locality: cleanDisplayText(listing.locality),
    hours: cleanHours(listing.hours, village),
    description: cleanDisplayText(listing.description),
    phone: cleanPhone(listing.phone),
    whatsapp: cleanPhone(listing.whatsapp),
  };
}

export function mergeDirectoryListings(baseListings: DirectoryListing[], extraListings: DirectoryListing[] = []) {
  const byId = new Map<string, DirectoryListing>();
  const slugToId = new Map<string, string>();

  for (const rawListing of [...baseListings, ...extraListings]) {
    const listing = normalizeDirectoryListing(rawListing);
    const previousIdForSlug = slugToId.get(listing.slug);
    if (previousIdForSlug && previousIdForSlug !== listing.id) byId.delete(previousIdForSlug);
    byId.set(listing.id, listing);
    slugToId.set(listing.slug, listing.id);
  }

  return Array.from(byId.values());
}

export const contactOptions = [
  { value: 'all', label: 'الكل' },
  { value: 'call', label: 'اتصال' },
  { value: 'whatsapp', label: 'واتساب' },
  { value: 'map', label: 'خريطة' },
] as const;

export type DirectoryContact = typeof contactOptions[number]['value'];
export function normalizeDirectoryContact(value?: string): DirectoryContact {
  return contactOptions.find(option => option.value === value)?.value ?? 'all';
}

export type DirectorySearchParams = Partial<Record<
  'q' | 'village' | 'page' | 'vehicle' | 'destination' | 'contact', string | string[]
>>;

// Longest name first: «جزيرة أولاد حمزة» and «أولاد حمزة» are separate villages.
const villageNames = villages.filter(({ name }) => name !== 'مركز العسيرات')
  .map(({ name }) => ({ name, key: normalizeDirectoryText(name) }))
  .sort((a, b) => b.key.length - a.key.length);

// Resolve the same filters for the full page and the instant suggestions.
// Preserve the original spelling of the remaining words in the editable field.
export function resolveDirectoryIntent(raw: string, village?: string, contact?: string) {
  const words = raw.trim().split(/\s+/).filter(Boolean);
  const normalized = words.map(normalizeDirectoryText);
  const request = contactRequest(normalized.join(' '));
  const lead = normalized.join(' ').match(/^(?:(?:لو سمحت|ممكن|عايز|عايزه|عاوز|عاوزه|محتاج|محتاجه|بدور علي|ابحث عن) )+/)?.[0];
  const prefix = request.prefixLength || (lead ? lead.trim().split(' ').length : 0);
  const start = prefix < words.length ? prefix : 0;
  if (start && normalizeDirectoryContact(contact) === 'all') contact = request.contact;
  let end = words.length;
  // Keep «فرع العسيرات» and «عوامر العسيرات» intact.
  if (end - start > 2 && normalized.slice(-2).join(' ') === 'في العسيرات') end -= 2;
  else if (end - start > 3 && normalized.slice(-3).join(' ') === 'في مركز العسيرات') end -= 3;
  for (const { name, key } of villageNames) {
    const length = key.split(' ').length;
    if (end - start < length) continue;
    const tail = normalized.slice(end - length).join(' ');
    if (tail !== key && tail !== 'ب' + key) continue;
    // Keep an explicit, different scope instead of switching to a second village.
    if (village && village !== 'all' && normalizeDirectoryText(village) !== key) break;
    village = name;
    end -= length;
    if (end > start && normalized[end - 1] === 'قريه') end--;
    if (end > start && normalized[end - 1] === 'في') end--;
    break;
  }
  const q = words.slice(start, end).join(' ');
  const local = identifyLocality(q, village);
  if (local && !local.conflict) village = local.place.village;
  return { q, village, contact };
}

export function readDirectoryParams(params: DirectorySearchParams) {
  function first(value?: string | string[]) {
    return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100);
  }
  const q = first(params.q);
  const village = first(params.village);
  const choice = normalizeDirectoryContact(first(params.contact));
  const contact = choice === 'all' ? undefined : choice;
  return {
    ...(q ? resolveDirectoryIntent(q, village, contact) : { q, village, contact }),
    page: first(params.page), vehicle: first(params.vehicle), destination: first(params.destination),
  };
}

export interface DirectoryQueryOptions {
  contact?: string;
  category?: DirectoryCategory;
  village?: string;
  query?: string;
  page?: number;
  pageSize?: number;
  excludeEmergency?: boolean;
}

export interface DirectoryQueryResult {
  contact: DirectoryContact;
  counts: Record<DirectoryContact, number>;
  items: DirectoryListing[];
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  from: number;
  to: number;
}

export function listingAvailability(listing: DirectoryListing): Record<DirectoryContact, boolean> {
  return {
    all: true,
    call: Boolean(phoneHref(listing.phone)),
    whatsapp: Boolean(whatsappHref(listing)),
    map: hasListingMap(listing),
  };
}

export function queryDirectoryListings(
  allListings: DirectoryListing[],
  options: DirectoryQueryOptions = {},
): DirectoryQueryResult {
  const pageSize = Math.max(1, Math.min(options.pageSize || DIRECTORY_PAGE_SIZE, 60));
  const requestedPage = Number.isFinite(options.page) ? Math.max(1, Math.trunc(options.page || 1)) : 1;
  const normalizedVillage = options.village && options.village !== 'all' ? options.village : undefined;

  const contact = normalizeDirectoryContact(options.contact);
  const counts = { all: 0, call: 0, whatsapp: 0, map: 0 };
  const input = String(options.query || '').trim().slice(0, 100);
  const local = identifyLocality(input, normalizedVillage);
  const rawQuery = local ? local.service : input;
  const specialty = requestedService(rawQuery);
  const barePlace = !local && namedLocality(rawQuery);
  const query = canonicalizeDirectoryQuery(rawQuery).replace(/(^| )في(?= |$)/g, ' ').trim().replace(/ +/g, ' ');
  // كهرباء also names utilities and supplies. Only an explicit electrician
  // request should narrow those results to tradespeople.
  const needsTradesperson = tradeRequest.test(query)
    || /^(?:ال)?كهربايي(?: |$)/.test(normalizeDirectoryText(rawQuery));
  const clipped = rawQuery.length === 100 && query.length >= 80;
  const ranked: Array<{ listing: DirectoryListing; rank: number }> = [];
  for (const listing of allListings) {
    if (options.excludeEmergency && listing.category === 'emergency') continue;
    if (options.category && listing.category !== options.category) continue;
    if (normalizedVillage && listing.village !== normalizedVillage) continue;
    if (local && (local.conflict || !isListingInLocality(listing, local.place))) continue;
    // Avoid moving a search from صبرة to جبرة on a one-letter edit.
    // A bare name may identify a business or owner as well as an address.
    const inPlace = barePlace && isListingInLocality(listing, barePlace);
    if (barePlace && !inPlace && ![listing.title, listing.subCategory].some(value =>
      (' ' + normalizedField(value) + ' ').includes(' ' + query + ' '))) continue;

    // The shared 100-character limit may bisect the last word of a copied
    // specialty. Only accept the full prefix of a public identity field.
    const copied = clipped && [listing.title, listing.subCategory].some(value =>
      normalizedField(value).startsWith(query));
    if (rawQuery && !specialty && !copied && !inPlace && !matchesSearch(listing, query, needsTradesperson)) continue;
    const rank = specialty ? specialtyRank(listing, specialty, rawQuery)
      : query ? Math.max(inPlace ? 18 : 0, directorySearchRelevance(listing, query)) : 0;
    if (query && !rank) continue;
    const available = listingAvailability(listing);
    for (const { value } of contactOptions) if (available[value]) counts[value]++;
    if (available[contact]) ranked.push({ listing, rank });
  }
  if (query) ranked.sort((a, b) => b.rank - a.rank || a.listing.title.localeCompare(b.listing.title, 'ar'));
  const filtered = ranked.map(row => row.listing);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return {
    contact,
    counts,
    items,
    total,
    page,
    totalPages,
    pageSize,
    from: total ? start + 1 : 0,
    to: total ? Math.min(start + pageSize, total) : 0,
  };
}

export function createDirectoryHref(
  pathname: string,
  params: {
    query?: string;
    village?: string;
    page?: number;
    vehicle?: string;
    destination?: string;
    contact?: DirectoryContact;
  },
) {
  const search = new URLSearchParams();
  if (params.query?.trim()) search.set('q', params.query.trim());
  if (params.village && params.village !== 'all') search.set('village', params.village);
  if (params.vehicle && params.vehicle !== 'all') search.set('vehicle', params.vehicle);
  if (params.destination && params.destination !== 'all') search.set('destination', params.destination);
  if (params.contact && params.contact !== 'all') search.set('contact', params.contact);
  if (params.page && params.page > 1) search.set('page', String(params.page));
  const suffix = search.toString();
  return suffix ? `${pathname}?${suffix}` : pathname;
}
