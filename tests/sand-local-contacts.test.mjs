import assert from 'node:assert/strict';
import test from 'node:test';
import { require as load } from 'tsx/cjs/api';

const { listings, villages } = load('../lib/data/index.ts', import.meta.url);
const { queryDirectoryListings } = load('../lib/directory-query.ts', import.meta.url);
const { planSandRequest } = load('../lib/sand/intent.ts', import.meta.url);
const { toSandResult } = load('../lib/sand/grounding.ts', import.meta.url);
const { hasListingMap, googleMapsHref } = load('../lib/site.ts', import.meta.url);

function find(phrase) {
  const plan = planSandRequest(phrase, [], villages);
  assert.equal(plan.intent, 'directory', phrase);
  const { items } = queryDirectoryListings(listings, plan);
  return { plan, items };
}

test('contact requests retain the name, branch and parent village', () => {
  for (const [prefix, action] of [['لو سمحت عايز رقم تليفون', 'call'], ['لوكيشن', 'map'], ['رقم واتس اب', 'whatsapp']]) {
    const { items, plan } = find(prefix + ' صيدلية عصام حسني في نجع رضوان');
    assert.equal(plan.contact, action);
    assert.equal(plan.village, 'أولاد حمزة');
    assert.equal(items.length, 1);
    assert.match(items[0].title, /نجع رضوان/);
  }
  assert.match(find('عنوان مدرسة أولاد غازي').items[0].title, /أولاد غازي/);
  assert.match(find('خريطة وحدة صحة النويرات').items[0].title, /الوحدة الصحية بالنويرات/);
});

test('a missing pin does not switch an explicit district branch to a nearby one', () => {
  const { plan, items } = find('خريطة صيدلية عصام حسني فرع العسيرات');
  assert.match(plan.query, /فرع العسيرات/);
  assert.ok(items.every(item => item.title.endsWith('فرع العسيرات')));
  const unfiltered = queryDirectoryListings(listings, { ...plan, contact: 'all' });
  assert.equal(unfiltered.total, 1);
  assert.match(unfiltered.items[0].title, /فرع العسيرات$/);
});

test('service words never restrict a carpenter to a similar-sounding hamlet', () => {
  const { items, plan } = find('عايز رقم تليفون نجار');
  assert.equal(plan.village, undefined);
  assert.equal(plan.query, 'نجار');
  assert.ok(items.length);
  assert.equal(find('موقع ورشة نجار').plan.query, 'نجار');
  assert.equal(find('رقم دكتور أطفال في العسيرات').plan.query, 'اطفال');
  assert.ok(find('واتساب سباك').items.length);
});

test('bare contact words ask for clarification and number tokens in names survive', () => {
  for (const text of ['ممكن رقم', 'لوكيشن', 'واتساب']) {
    assert.equal(planSandRequest(text, [], villages).intent, 'clarify');
  }
  const plan = planSandRequest('محل رقم ١', [], villages);
  assert.equal(plan.contact, undefined);
  assert.match(plan.query, /رقم 1/);
});

test('every published static map reaches Sand intact, including long Arabic URLs and ID-only pins', () => {
  const pinned = listings.filter(hasListingMap);
  assert.ok(pinned.some(item => googleMapsHref(item).length > 300));
  assert.ok(pinned.some(item => item.googlePlaceId && !item.googleMapsUrl));
  for (const item of pinned) {
    const card = toSandResult(item);
    assert.equal(card.googleMapsUrl, googleMapsHref(item), item.id);
    assert.ok(!card.mapIsSearch);
  }
});

test('map searches and tentative WhatsApp actions are distinct from a confirmed pin or published WhatsApp', () => {
  const base = { ...listings[0], googlePlaceId: undefined, whatsapp: undefined,
    phone: '01012345678', googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=clinic' };
  const card = toSandResult(base, 'whatsapp');
  assert.equal(card.mapIsSearch, true);
  assert.equal(card.suggestedWhatsApp, true);
  assert.equal(card.whatsapp, undefined);
  assert.ok(!toSandResult({ ...base, phone: '0931234567' }, 'whatsapp').suggestedWhatsApp);
  assert.ok(!toSandResult(base).suggestedWhatsApp);
  for (const googleMapsUrl of ['https://example.org/maps', 'https://www.google.com/search?q=test',
    'https://www.google.com/maps/?q=' + 'a'.repeat(2100)]) {
    assert.equal(toSandResult({ ...base, googleMapsUrl }).googleMapsUrl, undefined);
  }
});
