import { normalizeDirectoryText } from './directory-text';
import type { DirectoryListing } from './types';

export const requestedServices = {
  tailoring: { label: 'الخياطة والتفصيل', category: 'crafts' },
  robes: { label: 'الجلابيات', category: 'shops' },
  nutrition: { label: 'التغذية', category: 'doctors' },
} as const;

export type RequestedService = keyof typeof requestedServices;

// Only match an explicit specialty. "تفاصيل" and "تقوية" are not service evidence.
const tailoring = /(?:^| )(?:ال)?(?:خياط|خياطه|خياطين|ترزي|ترزيه|خياطات|حياكه|تفصيل ملابس|تفصيل جلاليب|تفصيل جلابيات|تفصيل جلابيه|تفصيل رجالي|تفصيل حريمي)(?: |$)/;
const robes = /(?:^| )(?:ال)?(?:جلاليب|جلابيه|جلابيات)(?: |$)/;


export function requestedService(query: string): RequestedService | undefined {
  const value = normalizeDirectoryText(query).replace(/^(?:ال)?خياطه و(?:ال)?تفصيل$/, 'خياطه');
  if (/^(?:(?:محل|ورشه|مشغل|اتيليه) )?(?:ال)?(?:خياط|خياطه|خياطين|ترزي|ترزيه|خياطات|حياكه|تفصيل)(?: (?:ال)?(?:رجالي|حريمي|نسائي|رجال|سيدات|ملابس|جلاليب|جلابيه|جلابيات|بدل|فساتين))*$/.test(value)) return 'tailoring';
  if (/^(?:محل |بيع )?(?:ال)?(?:جلاليب|جلابيه|جلابيات)(?: رجالي| حريمي| بلدي)?$/.test(value)) return 'robes';
  if (/^(?:(?:دكتور|دكتوره|اخصايي|اخصاييه|استشاري|عياده|مركز|طبيب|طبيبه) )?(?:ال)?(?:تغذيه|تخسيس|سمنه|دايت)(?: (?:و)?(?:ال)?(?:علاجيه|تغذيه|تخسيس|سمنه|نحافه))*$/.test(value)) return 'nutrition';
}

// Use the provider's own title and specialty. Recently submitted records can
// also explicitly describe a service in their approved business description.
export function specialtyRank(listing: DirectoryListing, kind: RequestedService, query: string) {
  const summary = normalizeDirectoryText([listing.title, listing.subCategory].join(' '));
  const description = normalizeDirectoryText(listing.description || '');
  const evidence = (pattern: RegExp) => pattern.test(summary) ? 120 : pattern.test(description) ? 55 : 0;
  const normalized = normalizeDirectoryText(query);
  if (kind === 'nutrition') {
    if (listing.category !== 'doctors') return 0;
    if (normalized.includes('تغذيه')) {
      const nutrition = normalized.includes('علاجيه') ? /(?:^| )(?:ال)?تغذيه (?:ال)?علاجيه(?: |$)/ : /(?:^| )(?:ال)?تغذيه(?: |$)/;
      return evidence(nutrition);
    }
    return evidence(/(?:^| )(?:ال)?(?:تخسيس|سمنه|حميه|دايت)(?: |$)/);
  }
  if (listing.category !== 'crafts' && listing.category !== 'shops') return 0;
  if (kind === 'robes') return evidence(robes);
  if (robes.test(normalized) && !evidence(robes)) return 0;
  if (/(?:^| )(?:رجالي|رجال)(?: |$)/.test(normalized) && !evidence(/(?:^| )(?:رجالي|رجال|للرجال)(?: |$)/)) return 0;
  if (/(?:^| )(?:نسائي|حريمي|سيدات)(?: |$)/.test(normalized) && !evidence(/(?:^| )(?:نسائي|حريمي|سيدات|للسيدات)(?: |$)/)) return 0;
  return evidence(tailoring);
}
