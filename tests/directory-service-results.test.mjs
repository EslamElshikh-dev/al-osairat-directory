import test from 'node:test';
import assert from 'node:assert/strict';
import { tsImport } from 'tsx/esm/api';

const { queryDirectoryListings, createDirectoryHref, readDirectoryParams } = (await tsImport('../lib/directory-query.ts', import.meta.url)).default;
const base = { title: 'خدمة محلية', category: 'crafts', village: 'أولاد حمزة', location: 'بجوار صيدلية' };
const listings = [
  { ...base, id: 'a', subCategory: 'سباك صحي', phone: '٠١٠١٢٣٤٥٦٧٨', googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=example' },
  { ...base, id: 'b', subCategory: 'غسيل سيارات', phone: '0931234567', googlePlaceId: 'place-b' },
  { ...base, id: 'c', subCategory: 'كهربائي', whatsapp: '01112345678', googleMapsUrl: 'https://maps.app.goo.gl/abc' },
  { ...base, id: 'd', village: 'النويرات', subCategory: 'سباك وكهربائي' },
];
test('specific trades and landmarks are distinguished across Arabic spellings and villages', () => {
  const results = query => queryDirectoryListings(listings, { query }).items.map(item => item.id).sort();
  assert.deepEqual(results('سباك'), ['a', 'd']);
  assert.deepEqual(results('كهربائى'), ['c', 'd']);
  assert.deepEqual(results('سباكة في أولاد حمزة'), ['a']);
  assert.deepEqual(results('صيدلية'), []);
  assert.deepEqual(results('نجار'), []);
  assert.deepEqual(results('السباك'), results('سباك'));
  assert.equal(queryDirectoryListings([{ ...base, title: 'السيد موجود' }], { query: 'اسمغيرموجودمطلقا' }).total, 0);
  assert.equal(queryDirectoryListings([{ ...base, category: 'shops', subCategory: 'أدوات السباكة' }], { query: 'السباك' }).total, 0);
  assert.equal(results('حرفي').length, 4);
});

test('repeated query keys keep the same first value for page rendering, counts and links', () => {
  const params = readDirectoryParams({ q: [' سباك ', 'محامي'], contact: ['call', 'map'], village: ['النويرات', 'أولاد حمزة'] });
  assert.equal(params.q, 'سباك');
  assert.equal(params.contact, 'call');
  assert.equal(params.village, 'النويرات');
});

test('contact options use the full local result before slicing and exclude address searches', () => {
  const maps = ['https://maps.google.com/?q=سوهاج', 'https://maps.google.com/?q=26.1,31.5', 'https://www.google.com/maps', 'https://www.google.com/maps/?cid=123'];
  const direct = queryDirectoryListings(maps.map((googleMapsUrl, id) => ({ ...base, googleMapsUrl, id })), { contact: 'map' });
  assert.deepEqual(direct.items.map(item => item.id), [1, 3]);
  const result = queryDirectoryListings(listings, { contact: 'map', village: 'أولاد حمزة', pageSize: 1, page: 2 });
  assert.deepEqual(result.counts, { all: 3, call: 2, whatsapp: 2, map: 2 });
  assert.equal(result.totalPages, 2);
  assert.equal(result.items[0].id, 'c');
  assert.equal(queryDirectoryListings(listings, { contact: 'unknown' }).total, 4);
  const href = createDirectoryHref('/directory/transport', { query: 'سائق', village: 'النويرات', destination: 'sohag', contact: 'call', page: 2 });
  const params = new URL(href, 'https://example.org').searchParams;
  assert.deepEqual([params.get('q'), params.get('village'), params.get('destination'), params.get('contact'), params.get('page')],
    ['سائق', 'النويرات', 'sohag', 'call', '2']);
});
