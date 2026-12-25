import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';

const { queryDirectoryListings: search, readDirectoryParams } = load('../lib/directory-query.ts', import.meta.url);
const { namedLocality } = load('../lib/directory-places.ts', import.meta.url);
const { recoveryOptions } = load('../lib/directory-recovery.ts', import.meta.url);
const { categoryShortcuts } = load('../lib/directory-shortcuts.ts', import.meta.url);
const { agriculturalServices } = load('../lib/data/agricultural-services.ts', import.meta.url);
const { listings } = load('../lib/data.ts', import.meta.url);
const { coveragePriorities, replaySummary } = load('../lib/coverage-priorities.ts', import.meta.url);
const { reviewGap } = load('../lib/admin-audience.ts', import.meta.url);
const { isListingIndexable } = load('../lib/seo-growth.ts', import.meta.url);
const { sourceLabel, hasListingMap } = load('../lib/site.ts', import.meta.url);

const village = 'جزيرة أولاد حمزة';
const base = { village, title: 'مركز محلي', location: 'وسط القرية', category: 'shops' };
const place = namedLocality('صبرة');
const phone = '01000000000';
const ids = (pool, query) => search(pool, { query }).items.map(row => row.id).sort();

test('a short Arabic word or a hamlet matches a whole name, not a substring or a different hamlet', () => {
  const pool = [
    { ...base, title: 'خياطة', id: 'tailor' },
    { ...base, title: 'شرطة', id: 'station' },
    { ...base, title: 'متجر طه', id: 'owner' },
    { ...base, id: 'other', title: 'محل جبرة', locality: 'جبرة' },
    { ...base, id: 'local', locality: place.name },
  ];
  assert.deepEqual(ids(pool, 'طه'), ['owner']);
  assert.deepEqual(ids(pool, 'صبره'), ['local']);
  assert.deepEqual(ids(pool, 'نجع صبرة'), ['local']);
  const provider = { ...base, title: 'مكتبة عباس', village: 'النويرات' };
  assert.equal(search([provider], { query: 'عباس' }).total, 1);
  assert.equal(search([provider], { query: 'نجع عباس' }).total, 0);
});

test('electrician requests are distinct from utilities and electrical shops', () => {
  const pool = [
    { ...base, id: 'store', title: 'مستلزمات الكهرباء' },
    { ...base, id: 'utility', category: 'government', title: 'شركة كهرباء' },
    { ...base, id: 'worker', category: 'crafts', subCategory: 'كهربائي' },
    { ...base, id: 'wood', category: 'crafts', subCategory: 'نجارة' },
  ];
  for (const q of ['كهربائي', 'الكهربائى']) assert.deepEqual(ids(pool, q), ['worker']);
  assert.deepEqual(ids(pool, 'كهرباء'), ['store', 'utility', 'worker']);
  assert.deepEqual(ids(pool, 'النجار'), ['wood']);
});

test('a long copied specialty clipped mid-word still matches within the original filters', () => {
  const subCategory = 'أخصائي الجراحة العامة وجراحة المناظير وعلاج الأورام وأمراض الجهاز الهضمي ماجستير الجراحة العامة والتخصصات الدقيقة';
  const query = readDirectoryParams({ q: subCategory }).q;
  assert.equal(query.length, 100);
  const pool = [
    { ...base, id: 'surgeon', category: 'doctors', subCategory },
    { ...base, id: 'unrelated', category: 'doctors', subCategory: subCategory.replace('المناظير', 'العظام') },
  ];
  assert.deepEqual(ids(pool, query), ['surgeon']);
  assert.equal(search(pool, { query, category: 'shops' }).total, 0);
  assert.equal(search(pool, { query, village: 'النويرات' }).total, 0);
  assert.equal(search(pool, { query, contact: 'call' }).total, 0);
});

test('specialty links carry the scope and their counts equal the destination results', () => {
  for (const scope of [
    { category: 'doctors', contact: 'all' },
    { category: 'shops', contact: 'call', village: 'أولاد حمزة' },
  ]) {
    const links = categoryShortcuts(listings, scope);
    assert.ok(links.length);
    for (const link of links) {
      const url = new URL(link.href, 'https://example.org');
      const params = readDirectoryParams(Object.fromEntries(url.searchParams));
      assert.equal(params.village, scope.village);
      assert.equal(params.contact || 'all', scope.contact);
      assert.equal(url.pathname, '/directory/' + scope.category);
      assert.ok(link.label.length <= 42 && link.count > 0);
      assert.equal(search(listings, { ...scope, query: params.q }).total, link.count);
    }
  }
  const transport = { category: 'transport', village, contact: 'call', vehicle: 'taxi', destination: 'sohag' };
  const [link] = categoryShortcuts([{ ...base, category: 'transport', subCategory: 'تاكسي', phone }], transport);
  const params = new URL(link.href, 'https://example.org').searchParams;
  assert.equal(params.get('vehicle'), transport.vehicle);
  assert.equal(params.get('destination'), transport.destination);
});

test('parent village suggestions never inflate local counts, bypass contact, or change a service search', () => {
  const pool = [
    { ...base, category: 'pharmacies', phone }, { ...base, category: 'pharmacies' },
    { ...base, category: 'doctors' }, { ...base, category: 'crafts', village: 'النويرات', phone },
  ];
  const scope = { query: place.name, village: 'all', contact: 'call' };
  assert.equal(search(pool, scope).total, 0);
  const result = recoveryOptions(pool, scope);
  assert.equal(result.possible, true);
  assert.deepEqual(result.nearby.map(r => [r.category, r.total]), [['pharmacies', 1]]);
  const params = new URL(result.nearby[0].href, 'https://example.org').searchParams;
  assert.equal(params.get('village'), village);
  assert.equal(params.get('contact'), 'call');
  assert.equal(params.get('q'), null);
  assert.deepEqual(recoveryOptions(pool, { ...scope, village: 'النويرات' }).nearby, []);
  assert.deepEqual(recoveryOptions(pool, { ...scope, query: 'صيدلية في نجع صبرة' }).nearby, []);
});

test('press-only association has a source and no unsupported address pin, hours or contact', () => {
  const [entry] = agriculturalServices;
  assert.equal(sourceLabel(entry), 'مصدر صحفي منشور');
  assert.equal(hasListingMap(entry), false);
  assert.equal(entry.phone || entry.whatsapp || entry.hours, undefined);
  assert.equal(isListingIndexable(entry), false);
  assert.ok(entry.publication.url.startsWith('https://'));
  for (const q of ['جمعية زراعية', 'الجمعية الزراعية', entry.title]) {
    const params = readDirectoryParams({ q });
    const result = search(listings, { query: params.q, village: params.village });
    assert.ok(result.items.some(item => item.id === entry.id));
  }
  assert.deepEqual(search(agriculturalServices).counts, { all: 1, call: 0, whatsapp: 0, map: 0 });
});

test('coverage ranks verified repeated demand before attempts, without adding distinct browsers across phrases', () => {
  const a = { name: 'أ', village, total: 0 };
  const b = { ...a, name: 'ب' };
  const c = { ...a, name: 'ج', total: 1 };
  const gap = (row, missed, missedVisitors) => ({
    status: 'place', invitation: { village: row.village, locality: row.name }, missed, missedVisitors,
  });
  const priorities = coveragePriorities([a, b, c, { ...a, village: 'النويرات' }], [
    gap(a, 2, 1), gap(a, 1, 1), gap(b, 2, 2), gap(c, 5, 4),
    { ...gap(b, 7, 3), status: 'resolved' }, { ...gap(a, 8, 6), invitation: null },
  ]);
  assert.deepEqual(priorities.map(r => [r.name, r.attempts, r.phrases, r.repeatedByBrowsers]), [
    ['ب', 2, 1, true], ['أ', 3, 2, false], ['ج', 0, 0, false], ['أ', 0, 0, false],
  ]);
  const review = reviewGap({ query: place.name, filterVillage: village, category: 'all', contact: 'all' }, [base]);
  assert.equal(review.status, 'place');
  assert.equal(review.invitation.locality, place.name);
});

test('replay totals use historical attempts, leaving omitted or unavailable searches unchecked', () => {
  const rows = [
    { status: 'place', missed: 2 }, { status: 'filters', missed: 1 }, { status: 'resolved', missed: 3 },
    { status: 'resource', missed: 1 }, { status: 'unknown', missed: 2 },
  ];
  assert.deepEqual(replaySummary(rows, 12), { matched: 3, open: 3, resource: 1, unchecked: 5 });
  assert.deepEqual(replaySummary([], 0), { matched: 0, open: 0, resource: 0, unchecked: 0 });
});
