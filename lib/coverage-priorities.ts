import type { ReviewedGap } from './admin-audience';
import type { LocalityCoverage } from './directory-places';

type Scope = Pick<ReviewedGap, 'status' | 'invitation' | 'missed' | 'missedVisitors'>;

// Counts refer to historical searches, including repeated requests from the
// same browser across sessions. Keep unreviewed rows outside positive results.
export function replaySummary(rows: Pick<Scope, 'missed' | 'status'>[], historical: number) {
  const stats = { matched: 0, open: 0, resource: 0, unchecked: historical };
  for (const row of rows) {
    if (row.status === 'unknown') continue;
    stats.unchecked -= row.missed;
    if (row.status === 'resolved') stats.matched += row.missed;
    else if (row.status === 'resource') stats.resource += row.missed;
    else stats.open += row.missed;
  }
  return stats;
}

// Use confirmed place scopes only. Never add distinct browsers across phrases
// or pass search text to a public invitation.
export function coveragePriorities(coverage: LocalityCoverage[], gaps: Scope[]) {
  return coverage.map(row => {
    const requests = row.total ? [] : gaps.filter(gap =>
      gap.status === 'place' && gap.invitation?.locality === row.name && gap.invitation.village === row.village);
    return {
      ...row,
      attempts: requests.reduce((sum, request) => sum + request.missed, 0),
      phrases: requests.length,
      repeatedByBrowsers: requests.some(request => request.missedVisitors > 1),
    };
  }).sort((a, b) => Number(b.repeatedByBrowsers) - Number(a.repeatedByBrowsers)
    || b.attempts - a.attempts);
}
