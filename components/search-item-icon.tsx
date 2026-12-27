import type { SearchItem } from '@/lib/search-item';
import { SectionIcon } from './need-icon';

const shapes = {
  listing: 'M3 9h18L19 4H5L3 9Zm2 0v11h14V9M9 20v-6h6v6',
  category: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  village: 'm2 11 10-8 10 8M5 9v11h14V9M10 20v-6h4v6',
  locality: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  article: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  page: 'M19 5 5 19M5 8v11h11',
};

export function SearchItemIcon({ item, className }: { item: SearchItem; className: string }) {
  return (
    <span className={`${className} kind-${item.kind}`} aria-hidden="true">
      {item.category && <SectionIcon category={item.category} />}
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={shapes[item.kind]} />
      </svg>
    </span>
  );
}
