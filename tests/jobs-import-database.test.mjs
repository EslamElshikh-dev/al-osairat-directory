import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, replayMigrations, asRole } from './helpers/supabase-postgres.mjs';
import { readStructuredJob } from '../supabase/functions/osairat-jobs/structured-job.ts';
import { saveJobBatch } from '../supabase/functions/osairat-jobs/save-batch.ts';

test('mixed job import saves valid rows under the actual PostgreSQL constraints and public read policy',
  { timeout: 60000 }, async () => {
    const db = await fresh();
    try {
      await replayMigrations(db);
      const now = Date.now();
      const base = 'https://example.invalid/jobs/';
      const source = { name: 'اختبار محلي', accepts: url => url.startsWith(base) };
      const offer = (url, title, description) => {
        const post = {
          '@type': 'JobPosting', title, description, datePosted: new Date(now).toISOString(),
          hiringOrganization: { name: 'شركة محلية' },
          jobLocation: { address: { addressRegion: 'سوهاج', addressLocality: 'العسيرات', addressCountry: 'EG' } },
        };
        return readStructuredJob(`<script type="application/ld+json">${JSON.stringify(post)}</script>`, url, source, now);
      };
      const first = offer(base.padEnd(500, 'a'), 'سائق', 'خبرة في قيادة سيارات النقل');
      const long = offer(base.padEnd(501, 'b'), 'مندوب مبيعات', 'عمل في سوهاج');
      const last = offer(base + 'accountant', 'محاسب', 'دوام كامل');
      const input = [first, long, last, first];
      const insert = async rows => {
        const { rows: data } = await asRole(db, 'service_role', null, `
          insert into public.osairat_jobs
            (kind, origin, title, organization, village, field, description, contact_kind,
             contact_value, source_name, source_url, status, published_at, expires_at)
          select kind, origin, title, organization, village, field, description, contact_kind,
                 contact_value, source_name, source_url, status, published_at, expires_at
          from jsonb_populate_recordset(null::public.osairat_jobs, $1::jsonb)
          on conflict (source_url) do nothing returning id`, [JSON.stringify(rows)]);
        return { data, error: null };
      };
      const result = await saveJobBatch(input, [], insert);
      assert.deepEqual(result, { ok: true, added: 2, skippedLinks: 1, duplicates: 1 });
      const { rows } = await asRole(db, 'anon', null,
        'select title, description, source_url, contact_value from public.osairat_jobs');
      assert.equal(rows.length, 2);
      assert.ok(rows.some(row => row.title === 'مطلوب سائق' && row.source_url === first.source_url));
      assert.ok(rows.some(row => row.title === 'محاسب' && row.description.startsWith('دوام كامل')));
      assert.ok(rows.every(row => row.source_url === row.contact_value));
      // A stale snapshot must not turn ignored unique conflicts into additional saves.
      assert.equal((await saveJobBatch(input, [], insert)).added, 0);
    } finally {
      await db.close();
    }
  });
