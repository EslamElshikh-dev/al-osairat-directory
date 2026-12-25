import { localityCoverage } from '@/lib/directory-places';
import { adminJson, adminRestHeaders, resolveAdminSession } from '@/lib/auth/admin-server';
import { SUPABASE_URL } from '@/lib/auth/supabase-rest';
import { reportParams, reviewGap, type AudienceReport } from '@/lib/admin-audience';
import { safeAnalyticsTerm } from '@/lib/operational-analytics';
import { getPublicDirectoryListings } from '@/lib/public-directory';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await resolveAdminSession();
  if (!session) return adminJson({ error: 'يلزم تسجيل الدخول بحساب إداري.' }, null, 401);
  const params = reportParams(new URL(request.url).searchParams);
  if (!params) return adminJson({ error: 'راجع الفترة والقرية ونطاق البحث.' }, session, 400);

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_usayrat_audience`, {
      method: 'POST',
      headers: adminRestHeaders(session.accessToken, true),
      body: JSON.stringify(params),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return adminJson({ error: 'تعذر تحميل قياس الزيارات والبحث.' }, session, 503);
    const report: AudienceReport = await response.json();
    const gaps = report.gaps.filter(gap => safeAnalyticsTerm(gap.query));
    const listings = await getPublicDirectoryListings(true).catch(() => null);
    return adminJson({
      ...report,
      popular: report.popular.filter(term => safeAnalyticsTerm(term.query)),
      coverage: listings?.length ? localityCoverage(listings, params.p_village) : null,
      gaps: gaps.map(gap => reviewGap(gap, listings)),
    }, session);
  } catch {
    return adminJson({ error: 'تعذر الاتصال ببيانات الدليل الآن.' }, session, 503);
  }
}
