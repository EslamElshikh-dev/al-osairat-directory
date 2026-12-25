import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';

const { listings, villages } = load('../lib/data/index.ts', import.meta.url);
const { createDirectoryHref, queryDirectoryListings, readDirectoryParams } = load('../lib/directory-query.ts', import.meta.url);
const { findReportable, savedJobIds, localMatcher } = load('../lib/local-filters.ts', import.meta.url);
const { rememberListingCorrection, consumeMemberReturn } = load('../lib/auth/member-return.ts', import.meta.url);
const { inferCategory } = load('../lib/directory-demand-intelligence.ts', import.meta.url);

function search(q, params = {}) {
  const intent = readDirectoryParams({ q, ...params });
  return queryDirectoryListings(listings, { query: intent.q, village: intent.village, contact: intent.contact });
}

test('contact words and overlapping villages give the same results as the explicit controls', () => {
  for (const { name } of villages.filter(v => v.name !== 'مركز العسيرات')) {
    for (const [prefix, contact] of [['رقم تليفون', 'call'], ['واتس اب', 'whatsapp'], ['لوكيشن', 'map']]) {
      const result = search(`لو سمحت عايز ${prefix} صيدلية في ${name}`, { village: 'all', contact: 'all' });
      const expected = queryDirectoryListings(listings, { query: 'صيدلية', village: name, contact });
      assert.deepEqual(result, expected, name);
      assert.ok(result.items.every(item => item.category === 'pharmacies' && item.village === name));
    }
  }
  assert.ok(search('رقم صيدلية في أولاد حمزة').total > 0);
  assert.ok(search('صيدليه بجزيرة اولاد حمزه').total > 0);
  assert.equal(inferCategory('رقم صيدلية في أولاد حمزة', ''), 'pharmacies');
});

test('a manually selected scope, branch names and numbers survive parsing', () => {
  const explicit = readDirectoryParams({ q: 'رقم صيدلية', contact: 'map', village: 'النويرات' });
  assert.equal(explicit.contact, 'map');
  assert.equal(explicit.village, 'النويرات');
  assert.equal(readDirectoryParams({ q: 'صيدلية في جزيرة أولاد حمزة', village:'أولاد حمزة' }).village, 'أولاد حمزة');
  assert.equal(readDirectoryParams({ q: 'محل رقم ١' }).q, 'محل رقم ١');
  assert.equal(readDirectoryParams({ q: 'رقم ١' }).contact, undefined);
  assert.equal(readDirectoryParams({ q: 'صيانة موبايل' }).q, 'صيانة موبايل');
  assert.equal(readDirectoryParams({ q: 'صيدلية عصام حسني فرع العسيرات' }).q, 'صيدلية عصام حسني فرع العسيرات');
  assert.ok(search('رقم دكتور أسنان').items.every(item => item.phone && item.category === 'doctors'));
  assert.equal(readDirectoryParams({ q: 'واتساب' }).q, 'واتساب');
  assert.equal(readDirectoryParams({ q: 'النويرات' }).village, 'النويرات');
});

test('changing contact or village after a full sentence does not reinstate old filters', () => {
  const parsed = readDirectoryParams({ q: 'رقم صيدلية في أولاد حمزة' });
  const href = createDirectoryHref('/directory', { query: parsed.q, village: 'جزيرة أولاد حمزة', contact: 'all' });
  const next = readDirectoryParams(Object.fromEntries(new URL(href, 'https://example.test').searchParams));
  assert.equal(next.q, 'صيدلية');
  assert.equal(next.village, 'جزيرة أولاد حمزة');
  assert.equal(next.contact, undefined);
});

test('name lookup excludes emergency contacts, separates villages and ranks exact names first', () => {
  const entry = { category: 'pharmacies', title: 'صيدلية الأمل', village: 'أولاد حمزة' };
  const data = [
    { ...entry, title: 'صيدلية الأمل الجديدة' }, { ...entry, category: 'emergency' },
    { ...entry, village: 'جزيرة أولاد حمزة' }, entry,
  ];
  assert.deepEqual(findReportable(data, 'صيدليه الامل', 'أولاد حمزة'), [entry, data[0]]);
  assert.equal(findReportable(data, 'ت', '').length, 0);
  assert.equal(findReportable(data, '؟؟؟', '').length, 0);
  assert.equal(findReportable(data, 'الامل', '').length, 3);
});

test('Arabic search matches across visible fields in any word order and keeps all terms', () => {
  const match = localMatcher('محاسب 2026 سوهاج');
  assert.ok(match('مُحَاسِب مالي', 'سوهاج', '٢٠٢٦'));
  assert.equal(match('محاسب مالي', 'سوهاج', null), false);
  assert.ok(localMatcher('مدرسه اولاد حمزه')('أولاد حمزة', 'مدرسة'));
  assert.ok(localMatcher('')());
});

test('saved job selection is limited to the current available IDs and tolerates invalid storage', () => {
  const available = new Set(['active']);
  assert.deepEqual([...savedJobIds('["expired","active","active",42]', available)], ['active']);
  for (const raw of ['{}', 'not-json', null]) assert.equal(savedJobIds(raw, available).size, 0);
});

test('after login only the selected local correction can be resumed once', () => {
  const storage = new Map();
  globalThis.window = {
    location: { pathname: '/listing/' + encodeURIComponent('صيدلية-١') },
    sessionStorage: {
      setItem: (key, value) => storage.set(key, value),
      getItem: key => storage.get(key), removeItem: key => storage.delete(key),
    },
  };
  try {
    rememberListingCorrection();
    assert.equal(decodeURIComponent(consumeMemberReturn()), '/listing/صيدلية-١#correct-data');
    assert.equal(consumeMemberReturn(), '/account');
    for (const target of ['correct:../admin', 'correct://example.test', 'correct:foo?x=y', 'https://example.test/']) {
      storage.set('osairat.memberReturn', target);
      assert.equal(consumeMemberReturn(), '/account');
    }
  } finally {
    delete globalThis.window;
  }
});

test('service search distinguishes pharmacies from equipment, nurseries from schools, and doctors from labs', () => {
  const row = { village: 'أولاد حمزة', location: 'أمام صيدلية بجوار مدرسة', phone: '01012345678' };
  const data = [
    ['pharmacies', 'صيدلية أولى', 'صيدلية'],
    ['pharmacies', 'الرائد للمستلزمات الطبية', 'مستلزمات طبية'],
    ['education', 'المدرسة الابتدائية', 'مدرسة ابتدائية'],
    ['education', 'روضة البستان', 'حضانة ورياض أطفال'],
    ['education', 'معهد تعليم', 'معهد أزهري'],
    ['doctors', 'د/ طبيب', 'أطفال'],
    ['doctors', 'معمل تحاليل', 'دكتورة متخصصة'],
  ].map(([category, title, subCategory], id) => ({ ...row, category, title, subCategory, id }));
  for (const [query, id] of [['صيدليات', 0], ['مدارس', 2], ['حضانة', 3], ['معاهد', 4], ['دكتور', 5], ['معمل', 6]]) {
    assert.deepEqual(queryDirectoryListings(data, { query }).items.map(item => item.id), [id], query);
  }
  assert.equal(queryDirectoryListings(data, { category: 'pharmacies' }).total, 2);
  assert.equal(queryDirectoryListings(data, { category: 'education' }).total, 3);
});

test('a conversational prefix and broad district can be omitted without dropping a village name', () => {
  assert.deepEqual(search('عايز صيدلية في العسيرات'), search('صيدلية'));
  assert.deepEqual(search('ممكن صيدلية في مركز العسيرات'), search('صيدلية'));
  assert.equal(readDirectoryParams({ q: 'رقم صيدلية في عوامر العسيرات' }).village, 'عوامر العسيرات');
});
