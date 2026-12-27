import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';

const { listings } = load('../lib/data.ts', import.meta.url);
const { listingPreview } = load('../lib/listing-preview.ts', import.meta.url);
const { listingAvailability } = load('../lib/directory-query.ts', import.meta.url);

test('preview contact options match the filters for every published directory entry', () => {
  for (const row of listings) {
    const preview = listingPreview(row);
    assert.deepEqual({
      all: true, call: !!preview.phone, whatsapp: !!preview.whatsapp, map: !!preview.map,
    }, listingAvailability(row), row.id);
    assert.equal(preview.id, row.id);
    assert.equal(preview.slug, row.slug);
    assert.equal(preview.title, row.title);
    assert.ok(preview.specialty);
  }
});

test('copy uses the dialable number and WhatsApp may use a separate mobile', () => {
  const preview = listingPreview({
    ...listings[0], phone: '٠٩٣ ٢٣٤ ٥٦٧٨', whatsapp: '01001234567',
  });
  assert.equal(preview.phone, 'tel:0932345678');
  assert.equal(preview.whatsapp, 'https://wa.me/201001234567');
});

test('previews omit private metadata, invalid phones and map searches without an actual place', () => {
  const preview = listingPreview({
    ...listings[0], internal: 'test-only sentinel', phone: 'اتصل بنا', whatsapp: '',
    googlePlaceId: undefined, googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=Sohag',
  });
  assert.equal(preview.phone, undefined);
  assert.equal(preview.whatsapp, undefined);
  assert.equal(preview.map, undefined);
  assert.ok(!JSON.stringify(preview).includes('test-only sentinel'));
});
