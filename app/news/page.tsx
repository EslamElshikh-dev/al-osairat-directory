import type { Metadata } from 'next';
import { villages } from '@/lib/data/base';
import { buildPageMetadata } from '@/lib/metadata';
import { NEWS_DESCRIPTION, NEWS_KEYWORDS, NEWS_TITLE, NewsIndex } from './news-index';

export const revalidate = 1800;

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: NEWS_TITLE,
    description: NEWS_DESCRIPTION,
    path: '/news',
    imageAlt: 'أخبار العسيرات وقراها من المصادر الموثوقة',
  }),
  keywords: NEWS_KEYWORDS,
};

export default async function NewsPage({ searchParams }: {
  searchParams: Promise<{ village?: string | string[] }>;
}) {
  const { village } = await searchParams;
  const initialVillage = villages.find(item => item.name === village)?.name;
  return <NewsIndex initialVillage={initialVillage} />;
}
