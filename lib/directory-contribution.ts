import { categories, villages } from './data/base';
import { requestedServices, type RequestedService } from './directory-specialties';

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
