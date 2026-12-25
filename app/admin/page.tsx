import { BrandMark } from '@/components/brand-mark';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminAnalyticsDashboard } from '@/components/admin/admin-analytics-dashboard';
import { AdminDiscoveryInsights } from '@/components/admin/admin-discovery-insights';
import { AdminAuthorityBatch } from '@/components/admin/admin-authority-batch';
import { AdminDataQuality } from '@/components/admin/admin-data-quality';
import { AdminDirectoryIntelligence } from '@/components/admin/admin-directory-intelligence';
import { AdminJobs } from '@/components/admin/admin-jobs';
import { AdminDashboard } from '@/components/admin/admin-dashboard';
import { AdminListingReports } from '@/components/admin/admin-listing-reports';
import { AdminCommunityReports } from '@/components/admin/admin-community-reports';
import { AdminMembers } from '@/components/admin/admin-members';
import { AdminSandInsights } from '@/components/admin/admin-sand-insights';
import { resolveAdminSession } from '@/lib/auth/admin-server';

export const metadata: Metadata = {
  title: 'لوحة إدارة الدليل',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminPage({ searchParams }: {
  searchParams: Promise<{ tab?: string | string[]; request?: string | string[] }>;
}) {
  const session = await resolveAdminSession({ allowRefresh: false });
  if (!session) redirect('/account');
  const params = await searchParams;
  const initialTab = params.tab === 'changes' || params.tab === 'claims' ? params.tab : 'submissions';

  return (
    <main id="main-content" className="admin-page admin-page--premium">
      <section className="workspace-hero workspace-hero--admin">
        <div className="shell workspace-hero__grid">
          <div className="workspace-hero__copy">
            <span className="workspace-hero__kicker">
              <BrandMark />
              مركز تشغيل الدليل
            </span>
            <h1>مركز إدارة <em>دليل العسيرات</em></h1>
            <p>واجهة تشغيل دقيقة لمتابعة النمو وسلوك البحث وجودة البيانات، ثم معالجة طلبات الأعضاء والبلاغات حسب الأولوية.</p>
            <nav className="workspace-hero__links" aria-label="اختصارات لوحة الإدارة">
              <a href="#analytics-overview">ملخص الأداء</a>
              <a href="#admin-discovery">الزوار المتفاعلون</a>
              <a href="#admin-demand">الخدمات المطلوبة</a>
              <a href="#search-actions">ما بعد البحث</a>
              <a href="#expansion">أولويات التوسّع</a>
              <a href="#data-quality">سلطة البيانات</a>
              <a href="#admin-requests">صندوق المراجعة</a>
              <a href="#admin-members">الأعضاء</a>
              <a href="#admin-sand">سند</a>
              <a href="#admin-jobs">وظائف العسيرات</a>
            </nav>
          </div>
          <aside className="workspace-hero__panel workspace-hero__panel--admin" aria-label="جلسة الإدارة الحالية">
            <span className="workspace-hero__panel-label">جلسة إدارة موثقة · غير مفهرسة</span>
            <div className="workspace-hero__panel-brand">
              <BrandMark />
              <div><small>مدير الدليل</small><strong>{session.displayName}</strong></div>
            </div>
            <div className="workspace-hero__metrics">
              <span><b>01</b><small>بيانات مباشرة</small></span>
              <span><b>02</b><small>قرارات موثقة</small></span>
              <span><b>03</b><small>وصول محمي</small></span>
            </div>
            <div className="workspace-hero__admin-actions">
              <Link href="/account">العودة إلى حسابي</Link>
              <Link href="/">عرض الدليل</Link>
            </div>
          </aside>
        </div>
      </section>

      <div className="shell admin-workspace-shell">
        <nav className="admin-section-nav admin-section-nav--premium" aria-label="أقسام لوحة الإدارة">
          <a href="#analytics-overview"><span>01</span>ملخص الأداء</a>
          <a href="#admin-discovery"><span>02</span>الزيارات والصفحات</a>
          <a href="#admin-demand"><span>03</span>الخدمات والبحث بلا نتائج</a>
          <a href="#admin-members"><span>04</span>الحسابات المسجلة</a>
          <a href="#admin-sand"><span>05</span>إحصائيات سند</a>
          <a href="#data-quality"><span>06</span>جودة البيانات</a>
          <a href="#authority-batch"><span>07</span>دفعة التوثيق</a>
          <a href="#admin-requests"><span>08</span>طلبات الأعضاء</a>
          <a href="#listing-reports"><span>09</span>بلاغات الأنشطة</a>
          <a href="#community-reports"><span>10</span>بلاغات المجتمع</a>
          <a href="#admin-jobs"><span>11</span>الوظائف</a>
        </nav>
        <AdminDiscoveryInsights />
        <AdminAnalyticsDashboard />
        <AdminDirectoryIntelligence />
        <AdminMembers />
        <AdminSandInsights />
        <AdminDataQuality />
        <AdminAuthorityBatch />
        <div id="admin-requests" className="admin-anchor-section"><AdminDashboard key={`${initialTab}:${params.request || ''}`} initialTab={initialTab} showAll={Boolean(params.request)} /></div>
        <AdminListingReports />
        <AdminCommunityReports />
        <AdminJobs />
      </div>
    </main>
  );
}
