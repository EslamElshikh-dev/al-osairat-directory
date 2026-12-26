import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const { quickNeeds, NeedIcon } = load('../components/need-icon.tsx', import.meta.url);
const { listings } = load('../lib/data.ts', import.meta.url);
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
