import type { DirectoryCategory } from './types';

export type SearchItem = {
  kind: 'listing' | 'category' | 'village' | 'locality' | 'article' | 'page';
  title: string;
  subtitle: string;
  href: string;
  badge: string;
  category?: DirectoryCategory;
};
