import type { DirectoryListing } from '../types';

// The map IDs identify four different pins. Use the directory's village for
// العجوبية and retain the source wording for نجع العبطة without guessing an alias.
// No contact, opening times or garment specializations were confirmed.
const source = {
  category: 'crafts', source: 'google_maps', sourceStatus: 'google_verified',
  reviewCount: 0, lastUpdatedAt: '2026-12-25',
} as const;

export const tailoringListings: DirectoryListing[] = [
  {
    ...source,
    id: 'crafts-ترزي-رجال-ابن-البلد-اولاد-حمزة',
    slug: 'ترزي-رجال-ابن-البلد-اولاد-حمزة',
    title: 'ترزي رجال ابن البلد',
    subCategory: 'خياطة رجالي',
    village: 'أولاد حمزة',
    location: 'أولاد حمزة، مركز العسيرات، سوهاج',
    description: 'ترزي للملابس الرجالي في أولاد حمزة. افتح موقع المحل على الخريطة لتحديد الطريق.',
    googlePlaceId: 'ChIJLwIETQ9PTxQRSx8L0hDjnpc',
  },
  {
    ...source,
    id: 'crafts-المحبة-للخياطة-شارع-السويقة',
    slug: 'المحبة-للخياطة-شارع-السويقة',
    title: 'المحبة للخياطة',
    subCategory: 'محل خياطة',
    village: 'أولاد حمزة',
    location: 'شارع السويقة، أولاد حمزة، مركز العسيرات، سوهاج',
    description: 'محل خياطة في شارع السويقة بأولاد حمزة. تأكد من نوع الشغل وموعد التسليم مع المحل.',
    googleMapsPlusCode: '9RRC+XV7',
    googlePlaceId: 'ChIJXQsGEvBPTxQRBroDd1UM_w0',
  },
  {
    ...source,
    id: 'crafts-ترزي-المحبه-العجوبية',
    slug: 'ترزي-المحبه-العجوبية',
    title: 'ترزي المحبه',
    subCategory: 'خياطة',
    village: 'الرشايدة',
    locality: 'العجوبية',
    location: 'العجوبية، بجوار المدرسة الابتدائية، مركز العسيرات، سوهاج',
    description: 'محل خياطة في العجوبية بجوار المدرسة الابتدائية. راجع موقع العجوبية على الخريطة عند تشابه أسماء المحلات.',
    googleMapsPlusCode: '9RM9+W78',
    googlePlaceId: 'ChIJE7gBFgBPTxQRn5qv-0Pgmsw',
  },
  {
    ...source,
    id: 'crafts-ترزي-البطل-المساعيد',
    slug: 'ترزي-البطل-المساعيد',
    title: 'ترزي البطل',
    subCategory: 'خياطة رجالي',
    village: 'المساعيد',
    location: 'نجع العبطة، المساعيد، مركز العسيرات، سوهاج',
    description: 'ترزي للملابس الرجالي في المساعيد. موقع المحل محدد على الخريطة في نجع العبطة.',
    googleMapsPlusCode: '9R33+WVP',
    googlePlaceId: 'ChIJ3aWAFwBTTxQR8569VdCQdEY',
  },
];
