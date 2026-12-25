import Link from 'next/link';
import type { recoveryOptions } from '@/lib/directory-recovery';
import { createDirectoryHref } from '@/lib/directory-query';
import { requestedServices } from '@/lib/directory-specialties';
import { ContributionCopy } from './contribution-copy';
import { ActionIcon } from './action-icon';
import { CategoryVisual } from './category-visual';
import styles from './directory-recovery.module.css';

type Options = ReturnType<typeof recoveryOptions>;

export function DirectoryRecovery({ options, resetContact, otherContacts }: {
  options: Options; resetContact: string; otherContacts: number;
}) {
  const { local, possible, nearby, links, contribute, specialty, related, invitation } = options;
  const place = local?.place;
  const service = specialty && requestedServices[specialty].label;
  const placeLabel = place ? place.name + ' · ' + place.village : 'دليل العسيرات';
  const title = possible && place ? 'تقصد منطقة ' + place.name + '؟'
    : local?.conflict ? 'النجع تابع لقرية تانية'
    : otherContacts ? 'فيه نتائج بطرق تواصل تانية'
    : place && !local.service ? 'لسه مفيش نشاط مطابق مسجّل هنا'
    : 'لسه مفيش نتيجة مطابقة للخدمة دي';
  return <section className={styles.panel} aria-labelledby="recovery-title">
    <div className={styles.body}>
      <div className={styles.scope}><ActionIcon name="pin" />{placeLabel}</div>
      <h2 id="recovery-title">{title}</h2>
      {place && <p>«{place.name}» من توابع {place.village}. {nearby.length
        ? 'الاختيارات دي في نطاق القرية كلها، وممكن تكون خارج النجع.'
        : 'بنعرض أنشطة النجع لما يكون موقعها واضح في بيانات الدليل.'}</p>}
      {nearby.length > 0 && place && <nav className={styles.nearby} aria-label={'خدمات في نطاق قرية ' + place.village}>
        {nearby.map(item => <Link key={item.category} href={item.href} rel="nofollow" prefetch={false}
          aria-label={item.label + ' في ' + place.village + '، ' + item.total.toLocaleString('ar-EG') + ' نتيجة'}>
          <CategoryVisual category={item.category} size="sm" />
          <span>{item.label}</span><b>{item.total.toLocaleString('ar-EG')}</b>
        </Link>)}
      </nav>}
      {!place && service && <p>بندور على أنشطة مذكور في بياناتها تخصص {service}. لو تعرف حد بيقدم الخدمة، ابعت له رابط الإضافة.</p>}
      {otherContacts > 0 && <Link className={styles.main} href={resetContact} prefetch={false}>
        كل طرق التواصل ({otherContacts.toLocaleString('ar-EG')}) <ActionIcon name="arrow" />
      </Link>}
      {!!links.length && <div className={styles.routes}>
        {!nearby.length && <strong>نتائج عند توسيع البحث</strong>}
        {links.map(link => <Link key={link.href} href={link.href} rel="nofollow" prefetch={false}>
          <span>{nearby.length ? 'كل الأنشطة ' : ''}{link.label}</span><b>{link.total.toLocaleString('ar-EG')} نتيجة</b><ActionIcon name="arrow" />
        </Link>)}
      </div>}
      {related && !otherContacts && <div className={styles.routes}>
        <strong>ممكن تسأل محلات الخياطة</strong>
        <p>نوع الملابس المطلوب مش مذكور في بيانات المحلات دي. اتأكد منهم قبل ما تروح.</p>
        <Link href={related.href} rel="nofollow" prefetch={false}>
          <span>{related.label}</span><b>{related.total.toLocaleString('ar-EG')} نتيجة</b><ActionIcon name="arrow" />
        </Link>
      </div>}
      <div className={styles.more}>
        {place && <Link prefetch={false} href={'/villages/' + place.slug + '#localities'}>دليل {place.village}</Link>}
        {place && local.service && <Link href={createDirectoryHref('/directory', { query: place.name, village: place.village }) + '#reach-options'} prefetch={false}>استكشف {place.name}</Link>}
        <a href="#directory-search">عدّل البحث</a>
        <Link href="/localities" prefetch={false}>كل النجوع</Link>
      </div>
    </div>
    <aside className={styles.invite}>
      <ActionIcon name="add" />
      <h3>{service ? 'بتقدّم خدمة ' + service + '؟' : 'عندك نشاط في ' + (place?.name || 'العسيرات') + '؟'}</h3>
      <p>راجع الاسم والعنوان ورقم الشغل قبل الإرسال. كل إضافة بتمر بالمراجعة قبل النشر.</p>
      <Link prefetch={false} rel="nofollow" href={contribute}>أضف نشاطك للمراجعة <ActionIcon name="arrow" /></Link>
      {(invitation.locality || invitation.service) && <ContributionCopy scope={invitation} inverse />}
    </aside>
  </section>;
}
