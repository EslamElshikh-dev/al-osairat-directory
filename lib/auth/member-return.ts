import { contributionHref } from '../directory-contribution';

const RETURN_KEY = 'osairat.memberReturn';
const SUBMISSION_DESTINATION = '/account#business-submissions';

export function rememberMemberReturnFromHash() {
  try {
    if (window.location.hash === '#business-submissions') {
      const scope = Object.fromEntries(new URLSearchParams(window.location.search));
      window.sessionStorage.setItem(RETURN_KEY, contributionHref(scope, true));
    }
  } catch {
    // Private browsing may disable session storage; normal account navigation still works.
  }
}

function correctionDestination(slug: string) {
  if (!/^[\p{L}\p{N}\p{M}_-]{1,260}$/u.test(slug)) return '';
  return '/listing/' + encodeURIComponent(slug) + '#correct-data';
}

// Store only the current public listing slug, never a draft or a redirect URL.
export function rememberListingCorrection() {
  try {
    const match = /^\/listing\/([^/]+)\/?$/.exec(window.location.pathname);
    const slug = match && decodeURIComponent(match[1]);
    if (slug && correctionDestination(slug)) window.sessionStorage.setItem(RETURN_KEY, 'correct:' + slug);
  } catch {
    // The account remains accessible even when per-tab storage is disabled.
  }
}

export function consumeMemberReturn() {
  try {
    const destination = window.sessionStorage.getItem(RETURN_KEY);
    window.sessionStorage.removeItem(RETURN_KEY);
    if (destination?.startsWith('correct:')) return correctionDestination(destination.slice(8)) || '/account';
    if (destination === SUBMISSION_DESTINATION) return destination;
    if (destination?.startsWith('/account?') && destination.endsWith('#business-submissions')) {
      const params = new URLSearchParams(destination.slice(9, -'#business-submissions'.length));
      return contributionHref(Object.fromEntries(params), true);
    }
  } catch {
    // Continue to the account overview when storage is unavailable.
  }
  return '/account';
}
