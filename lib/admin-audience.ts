import { identifyLocality, type LocalityCoverage } from './directory-places';
import { contributionScope } from './directory-contribution';
import { requestedService } from './directory-specialties';
import { isFamilyQuery } from './family-search';
import { categories, villages } from './data/base';
import {
  createDirectoryHref, normalizeDirectoryContact, normalizeDirectoryText, queryDirectoryListings, readDirectoryParams,
} from './directory-query';
import { filterTransportListings } from './transport-filters';
import type { DirectoryListing } from './types';

type Counts = { visitors: number; searches: number; missed: number };
export type Phrase = Counts & {
  laterVisitors?: number;
  query: string; village: string; filterVillage: string; category: string; service: string | null;
  contact: string; vehicle: string; destination: string; missedVisitors: number; lastMiss: string | null;
};

type SearchActions = {
  visitors: number; searches: number; opened: number; contacted: number;
  phone: number; whatsapp: number; maps: number; direct: number; inactive: number; pending: number;
};
export type SearchJourney = SearchActions & { services: (SearchActions & { service: string })[] };

export type AudienceReport = {
  journey?: SearchJourney;
  generatedAt: string; measurementStartedAt: string; lastPageViewAt: string | null;
  days: number; engagedOnly: boolean; village: string;
  audience: { visitors: number; engaged: number; sessions: number; activeSessions: number };
  dailySeries: {
    date: string; measured: boolean; partial: boolean; newVisitors: number; visitors: number;
    views: number; engaged: number; navigators: number;
  }[];
  topPages: { path: string; visitors: number; views: number }[];
  channels: { channel: string; sessions: number; engaged: number }[];
  actions: { category: string | null; visitors: number; phone: number; whatsapp: number; maps: number }[];
  search: Counts & {
    missedVisitors: number; raw: number; rawMissed: number; filters: number;
    classified: number; navigation: number; legacy: number;
  };
  services: (Counts & { service: string; missedVisitors: number })[];
  places: (Counts & { village: string })[];
  popular: Phrase[];
  gaps: Phrase[];
  gapCount: number;
};

export const reportingPlaces = Object.fromEntries(villages.flatMap(v =>
  [v.name, 'قرية ' + v.name, ...v.localities.flatMap(l => [l, 'نجع ' + l])]
    .map(name => [normalizeDirectoryText(name), v.name]),
));

export function reportParams(params: URLSearchParams) {
  const days = Number(params.get('days') ?? 30);
  const village = params.get('village') ?? 'all';
  const scope = params.get('scope') ?? 'engaged';
  if (![1, 7, 30].includes(days) || !['all', 'engaged'].includes(scope)
    || (village !== 'all' && !villages.some(v => v.name === village))) return null;
  return { p_days: days, p_village: village, p_engaged: scope === 'engaged', p_places: reportingPlaces };
}

// Replay the filters from the search itself. An inferred locality is only a reporting label.
export function reviewGap(gap: Phrase, listings: DirectoryListing[] | null) {
  const category = categories.find(c => c.id === gap.category)?.id;
  const { q, contact, village } = readDirectoryParams({ q: gap.query, village: gap.filterVillage, contact: gap.contact });
  const transport = category === 'transport' && (gap.vehicle !== 'all' || gap.destination !== 'all');
  const route = transport ? { vehicle: gap.vehicle, destination: gap.destination } : {};
  const path = category ? '/directory/' + category : '/directory';
  const options = { category, village, contact: normalizeDirectoryContact(contact), query: q };
  const href = createDirectoryHref(path, { ...options, ...route, query: gap.query, village: gap.filterVillage }) + '#reach-options';
  const scope = identifyLocality(q || '', village);
  const service = requestedService(scope?.service ?? q ?? '');
  const invitation = contributionScope({
    village: scope?.place.village || village, locality: scope?.place.name, category, service,
  });
  const outcome = (status: 'resource' | 'resolved' | 'contact' | 'filters' | 'place' | 'check' | 'unknown',
    message: string, current: number | null = 0) => ({
      ...gap, status, message, current, href,
      invitation: (status === 'place' || status === 'check') && !scope?.conflict
        && (invitation.locality || invitation.service || invitation.category) ? invitation : null,
    });
  if (!listings?.length || (gap.category !== 'all' && !category)) {
    return outcome('unknown', 'تعذرت المقارنة مع الدليل الحالي', null);
  }
  const candidates = transport ? filterTransportListings(listings, route) : listings;
  const result = queryDirectoryListings(candidates, options);
  if (result.total) return outcome('resolved', 'ظهرت نتائج الآن، راجع مدى مطابقتها', result.total);
  if (isFamilyQuery(gap.query)) {
    return outcome('resource', 'طلب معلومات عن العائلات. راجع سجل العائلات بدل إضافة نشاط.');
  }
  if (result.counts.all) {
    const channel = contact === 'map' ? 'الموقع' : contact === 'call' ? 'رقم الاتصال' : 'رقم واتساب';
    return outcome('contact', 'فيه نتائج من غير فلتر التواصل. راجع ' + channel + ' للأنشطة المطابقة');
  }
  if (transport && queryDirectoryListings(listings, { ...options, contact: 'all' }).total) {
    return outcome('filters', 'راجع نوع وسيلة النقل وخط السير');
  }
  if (category && queryDirectoryListings(listings, { query: q, village }).total) {
    return outcome('filters', 'فيه نتائج خارج القسم المختار. راجع التصنيف');
  }
  if (scope?.conflict) return outcome('filters', 'النجع تابع لقرية ' + scope.place.village + '. راجع اختيار القرية.');
  if (scope?.service) {
    const count = queryDirectoryListings(candidates, { ...options, query: scope.service }).total;
    if (count) return outcome('place', 'فيه نتائج في نطاق القرية من غير تحديد النجع. راجع عناوينها.');
  }
  if (scope || Object.hasOwn(reportingPlaces, normalizeDirectoryText(gap.query))) {
    return outcome('place', 'اسم مكان معروف. راجع كتابة العناوين وتغطية الأنشطة في المنطقة');
  }
  if (village && village !== 'all' && queryDirectoryListings(listings, { query: q, category }).total) {
    return outcome('place', 'فيه نتائج خارج القرية. تحقّق من وجود الخدمة داخلها');
  }
  return outcome('check', gap.service
    ? 'جرّب اسم الخدمة المتداول، ثم ابحث عن مقدّم خدمة محلي لتوثيق بياناته'
    : 'راجع الإملاء والاسم المحلي قبل إضافة نشاط');
}

export type ReviewedGap = ReturnType<typeof reviewGap>;
// A current match is a replay, not proof that the change helped a visitor.
// Never sum per-term distinct visitors: one browser may try several terms.
export function gapOutcome(gap: Pick<ReviewedGap, 'status' | 'laterVisitors'>) {
  if (gap.status !== 'resolved') return gap.status;
  return gap.laterVisitors ? 'observed' : 'waiting';
}

export type Dashboard = Omit<AudienceReport, 'gaps'> & { gaps: ReviewedGap[]; coverage: LocalityCoverage[] | null };
