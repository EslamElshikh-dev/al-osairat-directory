import { categories, villages } from './data/base';
import type { LocalityCoverage } from './directory-places';
import { requestedServices, type RequestedService } from './directory-specialties';
import { siteConfig } from './site';

export type ContributionScope = {
  village?: string;
  locality?: string;
  category?: string;
  service?: RequestedService;
};
export type ContributionParams = Partial<Record<keyof ContributionScope, string | string[]>>;

// Public invitations and login returns carry only known directory labels.
// Never include a visitor's raw search, a contact detail or an arbitrary URL.
export function contributionScope(params: ContributionParams): ContributionScope {
  const village = villages.find(item => item.name === params.village && item.name !== 'مركز العسيرات');
  const locality = village?.localities.find(item => item === params.locality);
  const service = typeof params.service === 'string' && Object.hasOwn(requestedServices, params.service)
    ? params.service as RequestedService : undefined;
  const category = service ? requestedServices[service].category
    : categories.find(item => item.id === params.category && !['government', 'emergency'].includes(item.id))?.id;
  return {
    ...(village ? { village: village.name } : {}),
    ...(locality ? { locality } : {}),
    ...(category ? { category } : {}),
    ...(service ? { service } : {}),
  };
}

export function contributionHref(params: ContributionParams, toAccount = false) {
  const search = new URLSearchParams(contributionScope(params)).toString();
  const suffix = search ? '?' + search : '';
  return toAccount ? '/account' + suffix + '#business-submissions' : '/contribute' + suffix;
}

export function contributionLabel(scope: ContributionScope) {
  const what = scope.service ? requestedServices[scope.service].label
    : categories.find(item => item.id === scope.category)?.shortLabel;
  return [what, scope.locality, scope.village].filter(Boolean).join(' · ');
}

// Editorial shortlist, independent of visitor data. Retire each call for help
// once the public directory contains a listing in that exact locality.
export function firstListingInvites(coverage: LocalityCoverage[] | null) {
  const selected = [
    { village: 'أولاد حمزة', locality: 'النبافوة الغربي' },
    { village: 'عوامر العسيرات', locality: 'نجع عمر' },
  ];
  return selected.filter(item => coverage?.some(row =>
    row.name === item.locality && row.village === item.village && row.total === 0));
}

export function contributionInvite(params: ContributionParams) {
  const scope = contributionScope(params);
  const location = [scope.locality, scope.village].filter(Boolean).join('، ') || 'مركز العسيرات';
  const category = scope.service ? requestedServices[scope.service].label
    : categories.find(item => item.id === scope.category)?.shortLabel;
  const href = new URL(contributionHref(scope), siteConfig.url).href;
  const question = category
    ? 'عندك نشاط في مجال ' + category + ' في ' + location + '؟'
    : 'عندك محل أو ورشة أو بتقدّم خدمة في ' + location + '؟';
  const message = [question, 'خلّي أهل البلد يوصلوا لك بسهولة. ضيف نشاطك في دليل العسيرات، واكتب العنوان وأقرب علامة ورقم الشغل المسموح بنشره. بنراجع كل إضافة قبل ما تظهر.', href].join('\n');
  return { label: contributionLabel(scope), href, message };
}
