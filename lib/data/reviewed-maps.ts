import { googleMapsHref, hasListingMap } from '../site';
import type { DirectoryListing } from '../types';

// Reviewed on 2026-12-13. Match the individual branch, never a shared phone.
// Existing pinned maps and subsequent owner/moderator overrides take precedence.
export const reviewedPlaceIds: Readonly<Record<string, string>> = {
  'doctors-حضانه-د-ياسر-عثمان': 'ChIJ18ugIABPTxQRBQGWpGRdfcw', // 9RVC+77H
  'pharmacies-صيدليات-دكتور-عصام-حسني-فرع-نجع-رضوان': 'ChIJdWBzkfFPTxQRbFYdwXzmh5Q', // 9RW9+GMG
  'education-حضانة-الجزيره-جزيرة-اولاد-حمزة': 'ChIJXbL-4GRPTxQRnBnKsiaLu_w', // 9RMX+FV8
  'crafts-خالد-عزت-ال-شحات-للتبريد-والتكييف': 'ChIJda48zXtTTxQRB-ATen7CzAw', // 9R55+8CV
  'crafts-شركة-الفادي-للمقاولات-العامة': 'ChIJi-0nTyxPTxQRckoz3lTFTC0', // 9RM9+W32
  'crafts-مغسلة-المحروسة-للسيارات': 'ChIJsckVAUdRTxQR5V2r88468ss', // 9RC2+H86
  'crafts-مغسلة-العسيرات-الحديثة': 'ChIJt9pxNtFPTxQRjEbAwlKJ9Qg', // 9RVC+W5H
  'crafts-الورشة-الفنية-لتصليح-التكاتك': 'ChIJSyzdCEBPTxQRLTabgadGxYE', // 9RRC+P4R
  'shops-مؤسسة-الخطيب-لادوات-الصحية': 'ChIJCyjA_7lRTxQR27NbQPsuV98', // 9QCR+HRM
  'shops-محل-الرحمة-لمواد-البناء': 'ChIJT3LVjjBRTxQRLKFWXV3D2L4', // 9QCR+HRF
  'shops-مشتل-هاني-بشري-وحازم': 'ChIJsxv9g0RRTxQRzzVfw4R7K14', // 9QPV+2FG
  'shops-المعلم-فايز-لقطع-غيار-الدراجات': 'ChIJTxxAyT5PTxQRFIQR-mIYaak', // 9RR9+F4X
  'shops-ابو-الشيخ-لقطع-غيار-الدراجات': 'ChIJxZaOFupPTxQR4eSjqR7UuEc', // 9RVC+C7H
  'shops-معرض-المحطة-لكماليات-السيارات': 'ChIJxWespUlPTxQR49rM5T4yumQ', // 9RR9+9QX
  'shops-الاصدقاء-لقطع-الغيار-اولاد-حمزة': 'ChIJcbrzYX1PTxQRcypHKdPBXiw', // 9RVC+56G
  'shops-شركة-ال-مصطفى-لقطع-غيار-الدراجات': 'ChIJdbwMvM1PTxQRxSvmshRA1j4', // 9RVC+P69
  'shops-مكتبة-الرحمة-لادوات-المدرسية': 'ChIJK8mH-vFNTxQR0SstYVuvYWs', // 9R46+2H2
  'shops-المصرية-للاتصالات-فرع-العسيرات': 'ChIJ_b2a6ZNPTxQRaceNkfD92eY', // 9RWC+V3C
  'government-الوحدة-الصحية-بالنويرات': 'ChIJT0-BRQBPTxQRUBuD-9KWw-E', // CRC8+26W
  'education-مدرسة-اولاد-جبارة-الابتدائية-القديمة': 'ChIJ374EbGBPTxQRvydwEZislkg', // 9RPG+V67
  'restaurants-مخبز-وحلواني-احباب-الرسول-اولاد-حمزة': 'ChIJE5DbMOFPTxQRpFqIkleHqpA', // 9RVC+FV7
  'government-مكتب-بريد-الشهداء-العسيرات': 'ChIJ50sP1ddRTxQRnzH7dT3N7rU', // قرية الشهداء، الرشايدة
  'education-مدرسة-اولاد-بهيج-تعليم-اساسي-الاعدادية': 'ChIJ4xBGrnlPTxQRdUW6-TrPSBk', // 9R9J+8F5
  'education-المدرسة-الابتدائية-باولاد-بهيج': 'ChIJw6L7Om1PTxQRTfxs8ZV87L0', // 9R9J+H76
  'government-الوحدة-الصحية-باولاد-بهيج': 'ChIJn3CiaBJOTxQRFsiw-jjzwV0', // 9RCH+5W3
  'education-مدرسة-نجع-رشوان-الاعدادية-اولاد-بهيج': 'ChIJVXrcrQVOTxQRmgG56PkE43U', // 9R99+FR8
  'education-معهد-بنين-المساعيد-الاعدادي-الثانوي': 'ChIJIera4wdSTxQRxuXblneXpS0', // 9R35+9V4
  'education-مدرسة-اولاد-غازي-التجريبية-للغات': 'ChIJYe8ut4pPTxQRqz_F3uY4h-A', // 9R9Q+RP4
};

export function withReviewedMap(listing: DirectoryListing): DirectoryListing {
  const googlePlaceId = reviewedPlaceIds[listing.id];
  if (!googlePlaceId || hasListingMap(listing)) return listing;
  const mapped = { ...listing, googlePlaceId };
  return { ...mapped, googleMapsUrl: googleMapsHref(mapped) };
}
