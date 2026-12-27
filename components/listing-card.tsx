import Image from '@/components/site-image';
import Link from 'next/link';
import { categoryById, type DirectoryListing } from '@/lib/data';
import { imageForListing } from '@/lib/directory-images';
import { latestScanImageForListing } from '@/lib/latest-scan-images';
import { googleMapsHref, hasListingMap, phoneHref, sourceLabel, whatsappHref } from '@/lib/site';
import { ActionIcon } from './action-icon';
import { ContactIcon } from './contact-icon';
import { BrandMark } from './brand-mark';
import { CategoryVisual } from './category-visual';
import { PreviewTrigger } from './preview-trigger';
import { FavoriteButton } from './favorite-button';
import styles from './listing-card.module.css';

function compactReviewDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Cairo' }).format(date);
}

export function ListingCard({ listing, compact = false, showContact = false }: { listing: DirectoryListing; compact?: boolean; showContact?: boolean }) {
  const category = categoryById[listing.category];
  const phone = phoneHref(listing.phone);
  const whatsapp = whatsappHref(listing);
  const image = listing.imagePaths?.length ? imageForListing(listing) : latestScanImageForListing(listing) || imageForListing(listing);
  const reviewDate = compactReviewDate(listing.lastUpdatedAt);
  const specialty = listing.subCategory || category.shortLabel;
  // A short category prefix is often already the first word of the business name.
  const repeated = listing.title === specialty || listing.title.startsWith(specialty + ' ');
  const hasRating = typeof listing.rating === 'number' && listing.reviewCount > 0;

  return (
    <article data-analytics-listing-id={listing.id} className={`listing-card listing-card--${listing.category}${compact ? ' listing-card--compact' : ''} ${styles.card}`}>
      {listing.category !== 'emergency' && <FavoriteButton listingId={listing.id} variant="card" />}

      <Link prefetch={false} href={`/listing/${listing.slug}`} className="listing-card__media"
        data-poster={image.kind === 'illustrative' && image.src.startsWith('/images/activities/') ? true : undefined}
        aria-label={`عرض ${listing.title}`}>
        <Image unoptimized={image.src.startsWith('/api/')} src={image.src} alt={image.alt} fill sizes={compact ? '(max-width: 620px) 100vw, 360px' : '(max-width: 620px) 100vw, (max-width: 1100px) 50vw, 360px'} />
        <span className="directory-media__shade" aria-hidden="true" />
        <span className="directory-media__label">{image.label}</span>
        <span className="listing-card__media-category">{category.shortLabel}</span>
      </Link>

      <div className="listing-card__header">
        <CategoryVisual category={listing.category} size={compact ? 'md' : 'lg'} />

        <div className="listing-card__identity">
          <span className="listing-card__category">{category.shortLabel}</span>
          <span className="listing-card__specialty" data-repeated={repeated || undefined}>{specialty}</span>
        </div>

        <span className="listing-card__watermark" aria-hidden="true">
          <BrandMark compact />
        </span>
      </div>

      <div className="listing-card__top">
        <h3>
          <Link prefetch={false} href={`/listing/${listing.slug}`}>{listing.title}</Link>
        </h3>
        <p className="listing-card__location" data-repeated={(!compact && listing.location === listing.village) || undefined}>{listing.location}</p>
      </div>

      {showContact && phone && (
        <a className={styles.directPhone} href={phone} aria-label={`اتصل بـ ${listing.title} على ${phone.slice(4)}`}>
          <ContactIcon kind="call" compact /><span>اتصل</span><bdi dir="ltr">{phone.slice(4)}</bdi>
        </a>
      )}

      <div className="listing-card__trust-row" aria-label="حالة مراجعة بيانات النشاط">
        {listing.sourceStatus === 'google_verified' && (
          <span className="listing-card__trust-chip listing-card__trust-chip--maps">مرجع خرائط Google</span>
        )}
        {listing.sourceStatus === 'cross_checked' && (
          <span className="listing-card__trust-chip listing-card__trust-chip--checked">تمت مطابقة البيانات</span>
        )}
        {hasRating && (
          <span className="listing-card__rating" aria-label={`تقييم ${listing.rating} من 5 بناءً على ${listing.reviewCount} مراجعة`}>
            <b aria-hidden="true">★</b>
            <strong>{listing.rating?.toFixed(1)}</strong>
            <span>({listing.reviewCount})</span>
          </span>
        )}
        {reviewDate && <time dateTime={listing.lastUpdatedAt}>مراجعة {reviewDate}</time>}
      </div>

      {!compact && (
        <div className="listing-card__meta">
          <span><ActionIcon className={styles.pin} name="pin" />{listing.village}</span>
          {listing.hours && <span>{listing.hours}</span>}
          {listing.deliveryAvailable && <span>توصيل متاح</span>}
        </div>
      )}

      <div className="listing-card__actions listing-contact-actions">
        <PreviewTrigger id={listing.id} title={listing.title}>
          <Link prefetch={false} href={`/listing/${listing.slug}`} className="button button--primary">
            <span className="sr-only">{listing.title}: </span>
            عرض التفاصيل
          </Link>
        </PreviewTrigger>
        {phone && !showContact && (
          <a href={phone} className="button button--soft" aria-label={`اتصال بـ ${listing.title}`}>
            <ContactIcon kind="call" compact /><span>اتصال</span>
          </a>
        )}
        {whatsapp && <a href={whatsapp} className="button button--soft" target="_blank" rel="noreferrer" aria-label={`واتساب ${listing.title}`}><ContactIcon kind="whatsapp" compact /><span>واتساب</span></a>}
        {(hasListingMap(listing)) && (
          <a href={googleMapsHref(listing)} target="_blank" rel="noreferrer" className="button button--ghost" aria-label={`فتح موقع ${listing.title} على الخريطة`}>
            <ContactIcon kind="map" compact /><span>الخريطة</span>
          </a>
        )}
      </div>

      <span className="listing-card__source">{sourceLabel(listing)}</span>
    </article>
  );
}
