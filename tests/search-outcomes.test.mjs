import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { require as load } from 'tsx/cjs/api';

const { listings } = load('../lib/data/index.ts', import.meta.url);
const { tailoringListings } = load('../lib/data/tailoring-2026-12-25.ts', import.meta.url);
const { imageForListing } = load('../lib/directory-images.ts', import.meta.url);
const { googleMapsHref } = load('../lib/site.ts', import.meta.url);
const { readDirectoryParams, queryDirectoryListings } = load('../lib/directory-query.ts', import.meta.url);
const { gapOutcome, reviewGap } = load('../lib/admin-audience.ts', import.meta.url);
const { localityCoverage } = load('../lib/directory-places.ts', import.meta.url);
const { contributionInvite, firstListingInvites } = load('../lib/directory-contribution.ts', import.meta.url);
const { recoveryOptions } = load('../lib/directory-recovery.ts', import.meta.url);

function search(q, extra = {}, catalog = listings) {
  const params = readDirectoryParams({ q, ...extra });
  return queryDirectoryListings(catalog, { ...params, query: params.q });
}

test('the tailoring entries have unique place links and illustrative covers, with no guessed contact data', () => {
  assert.equal(tailoringListings.length, 4);
  const covers = new Set();
  for (const item of tailoringListings) {
    for (const key of ['id', 'slug', 'googlePlaceId']) {
      assert.equal(listings.filter(l => l[key] === item[key]).length, 1);
    }
    assert.equal(new URL(googleMapsHref(item)).searchParams.get('query_place_id'), item.googlePlaceId);
    const cover = imageForListing(item);
    assert.equal(cover.kind, 'illustrative');
    assert.ok(existsSync('public' + cover.src));
    covers.add(cover.src);
    assert.ok(!item.phone && !item.whatsapp && !item.hours);
  }
  assert.equal(covers.size, 4);
});

test('local results, map and phone filters can be reproduced without assuming garment specialties', () => {
  for (const term of ['خياط', 'خياطة', 'ترزي', 'ترزى', 'تفصيل']) {
    const result = search(term, {}, tailoringListings);
    assert.deepEqual(result.counts, { all: 4, map: 4, call: 0, whatsapp: 0 });
    assert.equal(search(term + ' في أولاد حمزة', {}, tailoringListings).total, 2);
  }
  assert.equal(search('خياط رجالي', {}, tailoringListings).total, 2);
  assert.equal(search('ترزي في العجوبية', {}, tailoringListings).items[0].village, 'الرشايدة');
  for (const term of ['ترزي في نجع عمر','خياط في النبافوة الغربي','خياطة فساتين','ترزي حريمي','خياط بدل','جلابية','تفصيل جلاليب']) {
    assert.equal(search(term, {}, tailoringListings).total, 0, term);
  }
  const sample = [{ ...tailoringListings[1], subCategory:'تفصيل فساتين' }];
  assert.equal(search('خياطة فستان', {}, sample).total, 1);
  assert.equal(search('خياط بدل', {}, sample).total, 0);
  assert.equal(search('جلابيات رجالي', {}, [{ ...sample[0], subCategory:'جلابيات حريمي' }]).total, 0);
});

test('asking a tailor about a garment stays separate from exact local search results', () => {
  const scope = { query:'جلابية', village:'أولاد حمزة', contact:'map' };
  const { links, related, invitation } = recoveryOptions(tailoringListings, scope);
  assert.equal(links.length, 0);
  assert.equal(invitation.service, 'robes');
  const url = new URL(related.href, 'https://example.invalid');
  const query = Object.fromEntries(url.searchParams);
  assert.equal(query.contact, 'map');
  assert.equal(query.village, scope.village);
  assert.equal(search(query.q, query, tailoringListings).total, related.total);
  assert.equal(recoveryOptions(tailoringListings, { ...scope, contact:'call' }).related, undefined);
  assert.equal(recoveryOptions(tailoringListings, { ...scope, query:'تغذية' }).related, undefined);
});

test('follow-up evidence requires both a current result and a later matching search', () => {
  const phrase = { query:'خياط', village:'all', filterVillage:'all', category:'all', contact:'all',
    destination:'all', vehicle:'all', laterVisitors:0 };
  const replay = reviewGap(phrase, tailoringListings);
  assert.equal(gapOutcome(replay),'waiting');
  assert.equal(gapOutcome({ ...replay, laterVisitors:1 }),'observed');
  assert.equal(gapOutcome({ ...replay, laterVisitors:undefined }),'waiting');
  assert.equal(gapOutcome(reviewGap({ ...phrase, contact:'call', laterVisitors:1 }, tailoringListings)),'contact');
  assert.equal(gapOutcome(reviewGap({ ...phrase, laterVisitors:1 }, null)),'unknown');
});

test('calls for a first listing retire only on exact coverage, not landmarks or failed catalog reads', () => {
  const village = 'أولاد حمزة';
  const item = { ...tailoringListings[0], village, locality:undefined };
  assert.deepEqual(firstListingInvites(null), []);
  assert.deepEqual(firstListingInvites([]), []);
  const calls = location => firstListingInvites(localityCoverage([{ ...item, location }]));
  assert.equal(calls('النبافوة الشرقية').length, 2);
  assert.equal(calls('9RRC+XV7، أمام مدرسة النبافوة الغربي').length, 2);
  assert.deepEqual(calls('9RRC+XV7، النبافوة الغربي، شارع تجريبي'),
    [{ village:'عوامر العسيرات', locality:'نجع عمر' }]);
  const copy = contributionInvite({ village, locality:'النبافوة الغربي', service:'bad', q:'secret', next:'https://invalid.example' });
  assert.match(copy.message,/النبافوة الغربي/);
  assert.doesNotMatch(copy.message,/secret|bad|invalid\.example|[?&]q=/);
  assert.deepEqual(Object.fromEntries(new URL(copy.href).searchParams),{ village, locality:'النبافوة الغربي' });
});
