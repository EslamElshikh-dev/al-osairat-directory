import test from 'node:test';
import assert from 'node:assert/strict';
import { require as load } from 'tsx/cjs/api';

const { listings, categories, villages } = load('../lib/data.ts', import.meta.url);
const { directorySections } = load('../lib/directory-sections.ts', import.meta.url);
const { queryDirectoryListings } = load('../lib/directory-query.ts', import.meta.url);

test('phone sections match the real directory for each village and contact option', () => {
  const sections = directorySections(listings);
  assert.deepEqual(sections.map(s => s.id), categories.map(c => c.id));
  for (const section of sections) {
    for (const village of ['all', ...villages.map(item => item.name)]) {
      const expected = queryDirectoryListings(listings, { category: section.id, village }).counts;
      const actual = village === 'all' ? section.totals : section.villages[village];
      assert.deepEqual(actual ?? { all: 0, call: 0, whatsapp: 0, map: 0 }, expected, section.id + ' · ' + village);
    }
  }
});

test('the section picker sends only aggregate counts and empty categories remain empty', () => {
  const row = { ...listings[0], title: 'Private listing sentinel' };
  const sections = directorySections([row]);
  assert.equal(sections.filter(item => item.totals.all > 0).length, 1);
  assert.ok(!JSON.stringify(sections).includes(row.title));
  assert.ok(directorySections([]).every(section => !section.totals.all));
});
