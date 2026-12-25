import type { DirectoryListing } from './data';
import { normalizeEgyptianPhone, isValidEgyptianMobile, normalizeGoogleMapsUrl } from './business-submission-validation';

export const siteConfig = {
  name: 'دليل وموسوعة العسيرات',
  shortName: 'دليل العسيرات',
  description:
    'دليل رقمي شامل لمركز العسيرات وقراه بمحافظة سوهاج، يضم الأطباء والصيدليات والمحلات والحرفيين والمطاعم والمحامين والخدمات والأرقام المهمة.',
  socialTitle: 'دليل العسيرات | بتدور على إيه؟ وإحنا ندلّك عليه',
  socialDescription:
    'يا مرحب يا طيب! من قلب العسيرات جمعنا لك الأطباء والصيدليات والمحلات والحرفيين والمواصلات وأخبار القرى في دليل محلي سريع، ببيانات مرتبة ومراجعة مستمرة… من غير لف ولا دوخة.',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://usayrat.online',
  locale: 'ar_EG',
};

export function normalizeArabic(value: string) {
  return value
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ـ/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeRouteSlug(value: string) {
  let decoded = value;

  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // The value may already be decoded by the framework.
  }

  // Some hosting/runtime paths can surface UTF-8 Arabic bytes as Latin-1
  // mojibake (for example: Ø¬Ø²Ù...). Repair it without changing valid Arabic.
  if (/[ØÙÚÛ]/.test(decoded)) {
    try {
      const bytes = Uint8Array.from(Array.from(decoded, (char) => char.charCodeAt(0) & 0xff));
      const repaired = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (/[\u0600-\u06ff]/.test(repaired)) decoded = repaired;
    } catch {
      // Keep the original route value if repair is not valid UTF-8.
    }
  }

  return decoded.normalize('NFC');
}

export function phoneHref(phone?: string) {
  if (!phone) return undefined;
  const value = phone.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/[\s().-]/g, '');
  return /^\+?\d{3,15}$/.test(value) ? `tel:${value}` : undefined;
}

export function whatsappHref(listing: DirectoryListing) {
  const raw = listing.whatsapp || listing.phone;
  if (!raw) return undefined;
  const normalized = normalizeEgyptianPhone(raw);
  // A phone fallback is a possible WhatsApp contact, not proof of an account.
  if (!isValidEgyptianMobile(normalized)) return undefined;
  return `https://wa.me/20${normalized.slice(1)}`;
}

// A text-only Maps search is a useful fallback, but it is not a place link.
export function hasListingMap(listing: DirectoryListing) {
  return Boolean(listing.googlePlaceId) || isPlaceLink(normalizeGoogleMapsUrl(listing.googleMapsUrl));
}

function isPlaceLink(direct: string) {
  if (!direct) return false;
  const url = new URL(direct);
  const { hostname, pathname, searchParams } = url;
  if (hostname === 'maps.app.goo.gl') return pathname.length > 1;
  if (hostname === 'goo.gl') return /^\/maps\/[^/]+/.test(pathname);
  if (searchParams.get('query_place_id') || searchParams.get('destination_place_id')
    || searchParams.get('cid') || searchParams.get('ftid')) return true;
  if (/^\/maps\/(?:place|dir)\/[^/]+/i.test(pathname)) return true;
  const position = searchParams.get('query') || searchParams.get('q') || searchParams.get('destination') || '';
  if (/^place_id:\S+$/i.test(position)) return true;
  const coordinates = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(position.trim());
  return Boolean(coordinates && Math.abs(Number(coordinates[1])) <= 90 && Math.abs(Number(coordinates[2])) <= 180);
}

export function googleMapsHref(listing: DirectoryListing) {
  const direct = normalizeGoogleMapsUrl(listing.googleMapsUrl);
  if (direct && (!listing.googlePlaceId || isPlaceLink(direct))) return direct;
  if (listing.googlePlaceId) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(listing.title)}&query_place_id=${listing.googlePlaceId}`;
  }
  const query = [listing.title, listing.location, 'سوهاج', 'مصر'].filter(Boolean).join('، ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function sourceLabel(listing: DirectoryListing) {
  if (listing.publication && listing.sourceStatus === 'source_only') return 'مصدر صحفي منشور';
  if (listing.sourceStatus === 'google_verified') return 'مرجع خرائط Google';
  if (listing.sourceStatus === 'cross_checked') return 'تمت مراجعة البيانات بواسطة دليل العسيرات';
  if (listing.sourceStatus === 'needs_review') return 'بحاجة إلى مراجعة حديثة';
  return 'بيانات الدليل المحلي';
}

export function verificationStatusLabel(listing: DirectoryListing) {
  if (listing.sourceStatus === 'google_verified') return 'مرجع خارجي مباشر';
  if (listing.sourceStatus === 'cross_checked') return 'مراجعة داخلية متعددة';
  if (listing.sourceStatus === 'needs_review') return 'يحتاج إلى تحديث';
  return 'مصدر واحد';
}

export function sourceDescription(listing: DirectoryListing) {
  if (listing.publication && listing.sourceStatus === 'source_only') {
    return 'المصدر بيذكر اسم الجهة والقرية. لسه محتاجين تأكيد العنوان التفصيلي ووسائل التواصل.';
  }
  if (listing.sourceStatus === 'google_verified') return 'السجل مرتبط بمرجع منشور على خرائط Google. يُفضّل التأكد من المواعيد ووسائل التواصل قبل الزيارة.';
  if (listing.sourceStatus === 'cross_checked') return 'تمت مراجعة هذا السجل ضمن مسار النشر الداخلي للدليل، ولا يعني ذلك توثيقًا أو اعتمادًا من Google.';
  if (listing.sourceStatus === 'needs_review') return 'هذه البيانات تحتاج إلى مراجعة أحدث قبل الاعتماد عليها في زيارة أو تواصل مهم.';
  return 'البيانات واردة من أرشيف الدليل المحلي وقد تتغير بمرور الوقت؛ يُفضّل التأكد مباشرة من مقدم الخدمة.';
}
