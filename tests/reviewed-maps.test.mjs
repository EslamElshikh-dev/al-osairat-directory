import assert from 'node:assert/strict';
import test from 'node:test';
import { require as load } from 'tsx/cjs/api';

const { listings } = load('../lib/data/index.ts', import.meta.url);
const { withReviewedMap, reviewedPlaceIds } = load('../lib/data/reviewed-maps.ts', import.meta.url);
const { googleMapsHref, hasListingMap } = load('../lib/site.ts', import.meta.url);

test('every reviewed pin reaches exactly one public listing through the Maps action', () => {
  const pins = Object.entries(reviewedPlaceIds);
  assert.equal(pins.length, 28);
  for (const [id, placeId] of pins) {
    const matches = listings.filter(item => item.googlePlaceId === placeId);
    assert.deepEqual(matches.map(item => item.id), [id]);
    const [item] = matches;
    assert.ok(hasListingMap(item));
    assert.equal(item.googleMapsUrl, googleMapsHref(item));
    const url = new URL(item.googleMapsUrl);
    assert.equal(url.origin, 'https://www.google.com');
    assert.equal(url.searchParams.get('query_place_id'), placeId);
    assert.equal(url.searchParams.get('query'), item.title);
  }
});

test('a pharmacy pin belongs to its branch even when both quote the same phone', () => {
  const branch = listings.find(item => item.id === 'pharmacies-صيدليات-دكتور-عصام-حسني-فرع-نجع-رضوان');
  const sibling = listings.find(item => item.id === 'pharmacies-صيدليات-دكتور-عصام-حسني-فرع-العسيرات');
  assert.equal(branch.googlePlaceId, 'ChIJdWBzkfFPTxQRbFYdwXzmh5Q');
  assert.notEqual(withReviewedMap({ ...sibling, phone: branch.phone }).googlePlaceId, branch.googlePlaceId);
});

test('reviewed maps preserve a later pin, address and contact fields', () => {
  const [id] = Object.keys(reviewedPlaceIds);
  const item = { id, title: 'فرع', location: 'القرية', phone: '01234567890' };
  const later = { ...item, googleMapsUrl: 'https://maps.app.goo.gl/updated' };
  assert.equal(withReviewedMap(later), later);
  const mapped = withReviewedMap(item);
  assert.deepEqual({ ...mapped, googleMapsUrl: undefined, googlePlaceId: undefined },
    { ...item, googleMapsUrl: undefined, googlePlaceId: undefined });
  assert.equal(withReviewedMap(mapped), mapped);
});
