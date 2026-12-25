import { normalizeDirectoryText } from './directory-text';
import type { DirectoryListing } from './types';

export const requestedServices = {
  tailoring: { label: 'الخياطة والتفصيل', category: 'crafts' },
  robes: { label: 'الجلابيات', category: 'shops' },
  nutrition: { label: 'التغذية', category: 'doctors' },
} as const;

export type RequestedService = keyof typeof requestedServices;

// Only match an explicit specialty. "تفاصيل" and "تقوية" are not service evidence.
const tailoring = /(?:^| )(?:ال|لل)?(?:خياط|خياطه|خياطين|ترزي|ترزيه|خياطات|حياكه|تفصيل ملابس|تفصيل جلاليب|تفصيل جلابيات|تفصيل جلابيه|تفصيل رجالي|تفصيل حريمي|تفصيل فساتين|تفصيل بدل)(?: |$)/;
const robes = /(?:^| )(?:ال|لل)?(?:جلاليب|جلابيه|جلابيات)(?: |$)/;
const requirements = [
  robes,
  /(?:^| )(?:ال)?بلدي(?: |$)/,
  /(?:^| )(?:ال|لل)?(?:بدل|بدله)(?: |$)/,
  /(?:^| )(?:ال|لل)?(?:فساتين|فستان)(?: |$)/,
  /(?:^| )(?:ال|لل)?(?:رجالي|رجال)(?: |$)/,
  /(?:^| )(?:ال|لل)?(?:نسائي|حريمي|سيدات)(?: |$)/,
];

export function requestedService(query: string): RequestedService | undefined {
  const value = normalizeDirectoryText(query).replace(/^(?:ال)?خياطه و(?:ال)?تفصيل$/, 'خياطه');
  if (/^(?:(?:محل|ورشه|مشغل|اتيليه) )?(?:ال)?(?:خياط|خياطه|خياطين|ترزي|ترزيه|خياطات|حياكه|تفصيل)(?: (?:ال|لل)?(?:رجالي|حريمي|نسائي|رجال|سيدات|ملابس|جلاليب|جلابيه|جلابيات|بدل|بدله|فساتين|فستان))*$/.test(value)) return 'tailoring';
  if (/^(?:محل |بيع )?(?:ال)?(?:جلاليب|جلابيه|جلابيات)(?: رجالي| حريمي| بلدي)?$/.test(value)) return 'robes';
  const health = value.replace(/ (?:في )?(?:محافظه )?سوهاج$/, '');
  if (/^(?:(?:دكتور|دكتوره|دكاتره|اطباء|اخصايي|اخصاييه|استشاري|عياده|عيادات|مركز|طبيب|طبيبه) )?(?:ال)?(?:تغذيه|تخسيس|سمنه|دايت)(?: (?:و)?(?:ال)?(?:علاجيه|تغذيه|تخسيس|سمنه|نحافه))*$/.test(health)) return 'nutrition';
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
  if (requirements.some(pattern => pattern.test(normalized) && !evidence(pattern))) return 0;
  return evidence(kind === 'robes' ? robes : tailoring);
}
