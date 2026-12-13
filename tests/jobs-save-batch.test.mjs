import test from 'node:test';
import assert from 'node:assert/strict';
import { saveJobBatch } from '../supabase/functions/osairat-jobs/save-batch.ts';
import { readForasna } from '../supabase/functions/osairat-jobs/forasna.ts';

const link = length => 'https://example.org/jobs/'.padEnd(length, 'x');
function job(id, url = 'https://example.org/jobs/' + id) {
  return {
    title: 'محاسب في سوهاج ' + id,
    organization: 'شركة محلية',
    village: 'العسيرات',
    published_at: '2026-12-12T07:00:00Z',
    source_url: url,
    contact_value: url,
    contact_kind: 'link',
  };
}
const saved = rows => ({ data: rows.map((_, id) => ({ id })), error: null });
const rejected = (name, code = '23514') => ({
  data: null, error: { code, message: 'violates check constraint "' + name + '"' },
});

test('one mixed bulk insert preserves both valid neighbours and the full 500-character URL', async () => {
  const first = job(1, link(500));
  const last = job(5);
  const calls = [];
  const result = await saveJobBatch([
    first, job(2, link(501)), { ...job(3), contact_value: link(501) },
    { ...job(4), source_url: link(501) }, last,
  ], [], async rows => {
    calls.push(rows);
    return saved(rows);
  });
  assert.deepEqual(calls, [[first, last]]);
  assert.deepEqual(result, { ok: true, added: 2, skippedLinks: 3, duplicates: 0 });
});

test('an encoded Forasna slug cannot mask a shorter link with the same job ID', async () => {
  const path = 'https://forasna.com/job/p/';
  const card = slug => '<div class="result-wrp"><h2 class="job-title"><a href="' + path + slug
    + '-123">محاسب محلي</a></h2><span class="company-name"><a>شركة محلية</a></span>'
    + '<span class="location location-desktop"><span>العسيرات - سوهاج</span></span>'
    + '<time datetime="2026-12-12T08:00:00Z"></time></div>';
  const offers = readForasna(card(encodeURIComponent('محاسب'.repeat(20))) + card('accountant'),
    Date.parse('2026-12-13T06:00:00Z'));
  assert.equal(offers.length, 2);
  assert.ok(offers[0].source_url.length > 500);
  const result = await saveJobBatch(offers, [], async rows => {
    assert.deepEqual(rows, [offers[1]]);
    return saved(rows);
  });
  assert.deepEqual(result, { ok: true, added: 1, skippedLinks: 1, duplicates: 0 });
  const existing = [{ ...offers[1], source_url: path + 'older-name-123' }];
  const replay = await saveJobBatch(offers, existing, () => assert.fail('existing job must not be revived'));
  assert.deepEqual(replay, { ok: true, added: 0, skippedLinks: 1, duplicates: 1 });
});

test('invalid or empty batches perform no writes and never truncate or substitute links', async () => {
  const invalid = ['', 'http://example.org/', 'not a url', 'https://name@example.org/', link(1000)];
  for (const urls of [invalid, []]) {
    const result = await saveJobBatch(urls.map((url, i) => job(i, url)), [], () => assert.fail('unexpected write'));
    assert.deepEqual(result, { ok: true, added: 0, skippedLinks: urls.length, duplicates: 0 });
  }
});

test('database link checks isolate the rejected row without resubmitting successful halves', async () => {
  for (const name of ['osairat_jobs_contact_value_check', 'osairat_jobs_source_url_check']) {
    const jobs = [job(1), job(2), job(3), job(4), job(5)];
    const persisted = [];
    const result = await saveJobBatch(jobs, [], async rows => {
      if (rows.includes(jobs[2])) return rejected(name);
      persisted.push(...rows);
      return saved(rows);
    });
    assert.deepEqual(persisted, [jobs[0], jobs[1], jobs[3], jobs[4]]);
    assert.deepEqual(result, { ok: true, added: 4, skippedLinks: 1, duplicates: 0 });
  }
});

test('added counts only the returned rows, including when a concurrent insert wins', async () => {
  const result = await saveJobBatch([job(1), job(1), job(2)], [], async rows => {
    assert.equal(rows.length, 2);
    return saved(rows.slice(1));
  });
  assert.deepEqual(result, { ok: true, added: 1, skippedLinks: 0, duplicates: 1 });
});

test('non-link failures stay visible without a per-row retry storm', async () => {
  for (const failure of [rejected('osairat_jobs_status_check'), rejected('osairat_jobs_source_url_check', '42501'),
    { data: null, error: { code: '', message: 'network' } }]) {
    let calls = 0;
    const result = await saveJobBatch([job(1), job(2)], [], async () => { calls++; return failure; });
    assert.equal(calls, 1);
    assert.deepEqual(result, { ok: false, added: 0, skippedLinks: 0, duplicates: 0 });
  }
});

test('a later service failure reports earlier successful writes without claiming batch success', async () => {
  const jobs = [job(1), job(2), job(3), job(4)];
  const result = await saveJobBatch(jobs, [], async rows => {
    if (rows.length === 4) return rejected('osairat_jobs_contact_value_check');
    if (rows.includes(jobs[3])) return rejected('unavailable', '53300');
    return saved(rows);
  });
  assert.deepEqual(result, { ok: false, added: 2, skippedLinks: 0, duplicates: 0 });
});
