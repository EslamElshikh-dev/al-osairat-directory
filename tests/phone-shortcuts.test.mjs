import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const { quickNeeds, NeedIcon, SectionIcon } = load('../components/need-icon.tsx', import.meta.url);
const { CategoryVisual } = load('../components/category-visual.tsx', import.meta.url);
const { SearchItemIcon } = load('../components/search-item-icon.tsx', import.meta.url);
const { categories, listings } = load('../lib/data.ts', import.meta.url);
const { queryDirectoryListings } = load('../lib/directory-query.ts', import.meta.url);

test('phone shortcuts have a distinct label and a decorative icon', () => {
  const keys = new Set();
  const labels = new Set();
  for (const [kind, label] of quickNeeds) {
    assert.ok(label.trim());
    keys.add(kind);
    labels.add(label);
    const html = renderToStaticMarkup(createElement(NeedIcon, { kind }));
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /<svg[^>]*>.+<\/svg>/);
  }
  assert.equal(keys.size, quickNeeds.length);
  assert.equal(labels.size, quickNeeds.length);
});

test('sections have distinct decorative drawings and reuse the corresponding quick service icon', () => {
  const shared = {
    doctors: 'doctor', pharmacies: 'pharmacy', education: 'school',
    transport: 'transport', restaurants: 'restaurant', lawyers: 'lawyer',
  };
  const drawings = new Set();
  const svg = (component, props) => {
    const html = renderToStaticMarkup(createElement(component, props));
    assert.match(html, /aria-hidden="true"/);
    const drawing = html.match(/<svg[^>]*>.+<\/svg>/)?.[0];
    assert.ok(drawing);
    return drawing;
  };
  for (const { id } of categories) {
    const drawing = svg(SectionIcon, { category: id });
    drawings.add(drawing);
    if (shared[id]) assert.equal(drawing, svg(NeedIcon, { kind: shared[id] }), id);
  }
  assert.equal(drawings.size, categories.length);
});

test('each quick service opens a relevant nonempty directory search', () => {
  const expected = {
    doctor: 'doctors', pharmacy: 'pharmacies', school: 'education', electrician: 'crafts',
    plumber: 'crafts', transport: 'transport', restaurant: 'restaurants', lawyer: 'lawyers',
  };
  for (const [kind, query] of quickNeeds) {
    const results = queryDirectoryListings(listings, { query });
    assert.ok(results.items.some(item => item.category === expected[kind]), query);
  }
});

test('result cards, previews and both suggestion types use the same symbol as the section picker', () => {
  const render = (Component, props) => renderToStaticMarkup(createElement(Component, props));
  for (const { id } of categories) {
    const tile = render(SectionIcon, { category: id });
    assert.ok(render(CategoryVisual, { category: id }).includes(tile), id);
    for (const kind of ['listing', 'category']) {
      const item = { kind, category: id, badge: 'تسمية عرض' };
      const html = render(SearchItemIcon, { item, className: 'result' });
      assert.ok(html.includes(tile), id);
      assert.match(html, /aria-hidden="true"/);
    }
    assert.doesNotMatch(render(CategoryVisual, { category: id, desktopOnly: true }), /data-symbol=/);
  }
});

test('suggestions without a category keep a decorative fallback drawing', () => {
  for (const kind of ['village', 'locality', 'article', 'page', 'listing', 'category']) {
    const html = renderToStaticMarkup(createElement(SearchItemIcon, { item: { kind }, className: 'result' }));
    assert.match(html, /<svg[^>]+><path d="M?.+"><\/path><\/svg>/);
    assert.doesNotMatch(html, /data-symbol=|undefined/);
  }
});
