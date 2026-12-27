'use client';

import Link, { useLinkStatus } from 'next/link';
import { ActionIcon } from './action-icon';
import { SectionPicker } from './section-picker';
import type { DirectorySections } from '@/lib/directory-sections';
import { NeedIcon, quickNeeds, SectionIcon } from './need-icon';
import { markSearchIntent, recordSuggestion, safeAnalyticsTerm, type SuggestionScope } from '@/lib/operational-analytics';
import { useRouter } from 'next/navigation';
import { KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';

import { useLocalStorageValue, setLocalStorageValue } from '@/lib/use-browser-state';

type SearchItem = {
  kind: 'listing' | 'category' | 'village' | 'locality' | 'article' | 'page';
  title: string;
  subtitle: string;
  href: string;
  badge: string;
};

type SearchResponse = {
  listingScope?: SuggestionScope;
  items?: SearchItem[];
  error?: string;
};

type VillageOption = {
  name: string;
  slug: string;
};

type RecentSearch = {
  query: string;
  village: string;
};

const recentSearchesKey = 'osairat-smart-searches-v1';
const ways = [
  ['all', 'الكل'], ['call', 'اتصال'], ['whatsapp', 'واتساب'], ['map', 'خريطة'],
] as const;

function safeRecentSearches(value: string | null): RecentSearch[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is RecentSearch => Boolean(
        item && typeof item === 'object'
        && typeof (item as RecentSearch).query === 'string'
        && safeAnalyticsTerm((item as RecentSearch).query)
        && typeof (item as RecentSearch).village === 'string',
      ))
      .slice(0, 3);
  } catch {
    return [];
  }
}

function glyphForKind(kind: SearchItem['kind']) {
  if (kind === 'listing') return '⌖';
  if (kind === 'category') return '▦';
  if (kind === 'village') return '⌂';
  if (kind === 'locality') return '◇';
  if (kind === 'article') return '≡';
  return '↗';
}

function SuggestionIcon({ item, sections }: { item: SearchItem; sections?: DirectorySections }) {
  const section = sections?.find(({ id, label }) =>
    (item.kind === 'listing' && item.badge === label) ||
    (item.kind === 'category' && item.href.split('?')[0] === '/directory/' + id)
  );
  return (
    <span className={`smart-compass__result-icon kind-${item.kind}`} aria-hidden="true">
      {section && <SectionIcon category={section.id} />}
      <span>{glyphForKind(item.kind)}</span>
    </span>
  );
}

function ShortcutProgress() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" className="smart-compass__pending"><span className="sr-only">جاري البحث</span></span> : null;
}

export function SmartLocalCompass({
  villages,
  sections,
  initialQuery = '',
  initialVillage = 'all',
  contact: initialContact = 'all',
  variant = 'hero',
}: {
  villages: VillageOption[];
  sections?: DirectorySections;
  initialQuery?: string;
  initialVillage?: string;
  contact?: 'all' | 'call' | 'whatsapp' | 'map';
  variant?: 'hero' | 'catalog';
}) {
  const router = useRouter();
  const listId = useId();
  const queryId = variant === 'catalog' ? 'directory-search' : `${listId}-query`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const suggestionsRef = useRef<HTMLDivElement | null>(null);
  const selection = useRef<SuggestionScope | undefined>(undefined);
  const requestRef = useRef<AbortController | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [village, setVillage] = useState(initialVillage || 'all');
  const [contact, setContact] = useState(initialContact);
  const [showWays, setShowWays] = useState(false);
  const [items, setItems] = useState<SearchItem[]>([]);
  const storedSearches = useLocalStorageValue(recentSearchesKey);
  const recentSearches = useMemo(() => safeRecentSearches(storedSearches), [storedSearches]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const normalizedQuery = query.trim();
  const searchScope = (village !== 'all' ? `&village=${encodeURIComponent(village)}` : '')
    + (contact !== 'all' ? `&contact=${contact}` : '');
  const canSuggest = normalizedQuery.length >= 2;
  const panelOpen = focused && canSuggest;

  useEffect(() => {
    if (!panelOpen) {
      requestRef.current?.abort();
      return;
    }

    const timer = window.setTimeout(async () => {
      requestRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;
      setLoading(true);
      setError('');

      try {
        const response = await fetch(`/api/site-search?q=${encodeURIComponent(normalizedQuery)}${searchScope}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({})) as SearchResponse;
        if (controller.signal.aborted) return;
        if (!response.ok) throw new Error(data.error || 'تعذر البحث الآن.');
        selection.current = data.listingScope;
        setItems(Array.isArray(data.items) ? data.items.slice(0, 6) : []);
        setActiveIndex(-1);
      } catch (searchError) {
        if (controller.signal.aborted || (searchError as Error)?.name === 'AbortError') return;
        setItems([]);
        setError(searchError instanceof Error ? searchError.message : 'تعذر البحث الآن.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);

    return () => { window.clearTimeout(timer); requestRef.current?.abort(); };
  }, [panelOpen, normalizedQuery, searchScope]);

  // The keyboard can shrink the visible area without resizing the layout viewport.
  useEffect(() => {
    const panel = suggestionsRef.current;
    const input = inputRef.current;
    if (!panelOpen || !panel || !input || variant !== 'hero') return;

    const viewport = window.visualViewport;
    let lastHeight = Infinity;
    function fitSuggestions() {
      if (!panel || !input || !window.matchMedia('(max-width: 760px)').matches) return;
      const height = viewport?.height ?? window.innerHeight;
      const room = Math.max(128, height - 152);
      panel.style.setProperty('--results-room', room + 'px');
      const available = height + (viewport?.offsetTop ?? 0) - input.getBoundingClientRect().bottom;
      if (height < lastHeight && available < Math.min(room, window.innerHeight / 2, 385) + 18) {
        input.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      lastHeight = height;
    }
    fitSuggestions();
    viewport?.addEventListener('resize', fitSuggestions);
    return () => viewport?.removeEventListener('resize', fitSuggestions);
  }, [panelOpen, variant]);

  function changeQuery(next: string) {
    if (next.trim() === normalizedQuery) {
      setQuery(next);
      return;
    }
    resetSuggestions();
    setQuery(next);
    setFocused(true);
  }

  function rememberSearch(nextQuery: string, nextVillage: string) {
    const cleanQuery = safeAnalyticsTerm(nextQuery).slice(0, 100);
    if (!cleanQuery) return;

    const next = [
      { query: cleanQuery, village: nextVillage || 'all' },
      ...recentSearches.filter((item) => item.query !== cleanQuery || item.village !== nextVillage),
    ].slice(0, 3);
    setLocalStorageValue(recentSearchesKey, JSON.stringify(next));
  }

  function villageLabel(value: string) {
    return value === 'all' ? 'كل العسيرات' : value;
  }

  function openItem(item: SearchItem, trusted: boolean) {
    if (!item.href.startsWith('/') || item.href.startsWith('//')) return;
    if (item.kind === 'locality') markSearchIntent(item.href, trusted);
    if (item.kind === 'listing') recordSuggestion(selection.current, trusted, item.href);
    rememberSearch(item.title, village);
    setFocused(false);
    router.push(item.href);
  }

  function handleSubmit() {
    setFocused(false);
    rememberSearch(normalizedQuery, village);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setFocused(false);
      setActiveIndex(-1);
      return;
    }
    if (!panelOpen || !items.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown'
        ? (activeIndex + 1) % items.length
        : activeIndex <= 0 ? items.length - 1 : activeIndex - 1;
      setActiveIndex(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && activeIndex >= 0 && items[activeIndex]) {
      event.preventDefault();
      openItem(items[activeIndex], event.nativeEvent.isTrusted);
    }
  }

  function resetSuggestions() {
    requestRef.current?.abort();
    setItems([]);
    setActiveIndex(-1);
    setLoading(false);
    setError('');
  }

  function shortcutHref(nextQuery: string, nextVillage = village) {
    const params = new URLSearchParams({ q: nextQuery });
    if (nextVillage !== 'all') params.set('village', nextVillage);
    if (contact !== 'all') params.set('contact', contact);
    return '/directory?' + params.toString() + '#reach-options';
  }

  function rememberShortcut(nextQuery: string, trusted: boolean, nextVillage = village) {
    rememberSearch(nextQuery, nextVillage);
    setFocused(false);
    markSearchIntent(shortcutHref(nextQuery, nextVillage), trusted);
  }

  return (
    <section className={`smart-compass smart-compass--${variant}`} aria-label="بوصلة البحث المحلي">
      <div className="smart-compass__heading">
        <div className="smart-compass__seal" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="18" stroke="currentColor" strokeWidth="1.2" /><path d="M24 3v6m0 30v6M3 24h6m30 0h6" stroke="currentColor" strokeWidth="1.5" /><g className="smart-compass__needle"><path d="m31 13-4 14-14 8 8-14Z" fill="#b88b33" /><path d="m31 13-10 8 6 6Z" fill="#174837" /></g><circle cx="24" cy="24" r="2.4" fill="#fffdf5" stroke="#174837" /></svg>
        </div>
        <div>
          <span>دليل العسيرات</span>
          <strong>بتدور على إيه النهارده؟</strong>
        </div>
        <Link href="/contribute" className="smart-compass__contribute" prefetch={false}>أضف أو صحّح</Link>
      </div>

      <form className="smart-compass__form" action="/directory" method="get" role="search" onSubmit={handleSubmit}>

        <div className="smart-compass__field smart-compass__query" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
          <label htmlFor={queryId}>الخدمة أو المكان</label>
          <div className="smart-compass__input-row">
            <svg className="smart-compass__search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" strokeLinecap="round" /></svg>
            <input
              ref={inputRef}
              id={queryId}
              name="q"
              value={query}
              onChange={(event) => changeQuery(event.target.value.slice(0, 100))}
              onFocus={() => setFocused(true)}
              onKeyDown={handleInputKeyDown}
              placeholder="بتدوّر على إيه؟"
              maxLength={100}
              autoComplete="off"
              inputMode="search"
              enterKeyHint="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={panelOpen}
              aria-controls={panelOpen ? `${listId}-options` : undefined}
              aria-activedescendant={panelOpen && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            />
            {query && <button className="smart-compass__clear" type="button" aria-label="مسح البحث" onClick={() => { changeQuery(''); inputRef.current?.focus(); }}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m6 6 8 8M6 14l8-8" /></svg></button>}
          </div>

          {panelOpen && (
            <div className="smart-compass__suggestions" ref={suggestionsRef}>
              <div className="smart-compass__suggestions-status" aria-live="polite">
                {loading ? 'بنفتش في الدليل…' : error || (items.length ? 'نتائج سريعة من الدليل' : 'جرّب البحث في كل النتائج')}
              </div>
              <div id={`${listId}-options`} role="listbox" aria-label="اقتراحات البحث">
                {!loading && items.map((item, index) => (
                  <button
                    key={`${item.kind}-${item.href}`}
                    id={`${listId}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === index}
                    className={activeIndex === index ? 'is-active' : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={(event) => openItem(item, event.nativeEvent.isTrusted)}
                  >
                    <SuggestionIcon item={item} sections={sections} />
                    <span><strong>{item.title}</strong><small>{item.subtitle}</small></span>
                    <i>{item.badge}</i>
                  </button>
                ))}
              </div>
              {!loading && (
                <Link prefetch={false} href={`/directory?q=${encodeURIComponent(normalizedQuery)}${searchScope}#reach-options`}>
                  عرض كل النتائج لـ «{normalizedQuery}» <b aria-hidden="true">←</b>
                </Link>
              )}
            </div>
          )}
        </div>

        <label className="smart-compass__field smart-compass__village" htmlFor={`${listId}-village`}>
          <span><ActionIcon name="pin" /><span>نطاق البحث</span></span>
          <span className="smart-compass__selection" aria-hidden="true">{villageLabel(village)}</span>
          <select id={`${listId}-village`} name="village" value={village} onChange={(event) => { resetSuggestions(); setVillage(event.target.value); }}>
            <option value="all">كل العسيرات</option>
            {villages.map((item) => <option key={item.slug} value={item.name}>{item.name}</option>)}
          </select>
          <ActionIcon name="chevron" className="smart-compass__chevron" />
        </label>

        <button className="smart-compass__submit" type="submit" formAction="/directory#reach-options">
          <span>{normalizedQuery || village !== 'all' || contact !== 'all' ? 'دوّر' : 'كل الدليل'}</span>
          <b aria-hidden="true">←</b>
          {variant === 'hero' && <span className="smart-compass__phone-search">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="7.4" /><path d="m16 16 5 5" strokeLinecap="round" />
            </svg>
            بحث
          </span>}
        </button>
        <button className="smart-compass__filters" type="button"
          aria-expanded={showWays} aria-controls={listId + '-ways'}
          onClick={() => setShowWays(open => !open)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M3 7h9m5 0h4M3 17h4m5 0h9"/><circle cx="14.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>
          </svg>
          {contact === 'all' ? 'طرق التواصل' : ways.find(([value]) => value === contact)?.[1]}
          <ActionIcon name="chevron" className="smart-compass__chevron" />
        </button>
        <fieldset className="smart-compass__ways" id={listId + '-ways'}>
          <legend className="sr-only">وسيلة الوصول</legend>
          {ways.map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="contact" value={value} checked={contact === value}
                onChange={() => { resetSuggestions(); setContact(value); }}
                onClick={(event) => { if (event.detail > 0) setShowWays(false); }} />
              {value !== 'all' && <ActionIcon name={value} />}
              {label}
            </label>
          ))}
        </fieldset>
      </form>

      {variant === 'hero' && sections && (
        <SectionPicker
          sections={sections}
          village={village}
          contact={contact}
          scopeLabel={[villageLabel(village), contact !== 'all' && ways.find(([value]) => value === contact)?.[1]].filter(Boolean).join(' · ')}
          reset={() => { resetSuggestions(); setVillage('all'); setContact('all'); setShowWays(false); }}
        />
      )}
      <div className="smart-compass__shortcuts">
        <div>
          {quickNeeds.map(([key, need]) => (
            <Link key={key} prefetch={false} rel="nofollow" href={shortcutHref(need)}
              onClick={event => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                  rememberShortcut(need, event.nativeEvent.isTrusted);
                }
              }}>
              {variant === 'hero' && <NeedIcon kind={key} />}
              {need}
              <ShortcutProgress />
            </Link>
          ))}
        </div>
      </div>

      {recentSearches.length > 0 && (
        <details className="smart-compass__recent" aria-label="آخر عمليات البحث على هذا الجهاز">
          <summary><span>آخر بحث عندك</span><span aria-hidden="true">⌄</span></summary>
          <div>
            {recentSearches.map((item) => (
              <button
                key={`${item.query}-${item.village}`}
                type="button"
                onClick={(event) => {
                  rememberShortcut(item.query, event.nativeEvent.isTrusted, item.village);
                  router.push(shortcutHref(item.query, item.village));
                }}
              >
                <strong>{item.query}</strong>
                <small>{villageLabel(item.village)}</small>
              </button>
            ))}
            <button type="button" onClick={() => setLocalStorageValue(recentSearchesKey, '[]')}>مسح السجل</button>
          </div>
        </details>
      )}
    </section>
  );
}
