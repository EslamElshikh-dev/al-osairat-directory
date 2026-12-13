import { dedupeJobs, type JobIdentity } from './job-dedupe.ts';

type ImportedJob = JobIdentity & { source_url: string; contact_value: string };
type InsertResult = {
  data: unknown[] | null;
  error: { code: string; message: string } | null;
};

// Both columns store complete links. A truncated URL can point to a different
// job and also becomes a false identity for future imports.
function validLink(value: string) {
  if (!value || value.length < 6 || value.length > 500) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function saveJobBatch<T extends ImportedJob>(
  incoming: T[],
  recent: JobIdentity[],
  insert: (rows: T[]) => PromiseLike<InsertResult>,
) {
  // Validate before deduplication so an unusable link cannot take the place
  // of a valid copy of the same vacancy from a different feed.
  const valid = incoming.filter(job => validLink(job.source_url) && validLink(job.contact_value));
  const jobs = dedupeJobs(valid, recent);
  let skippedLinks = incoming.length - valid.length;
  let added = 0;

  async function write(rows: T[]): Promise<boolean> {
    if (!rows.length) return true;
    const { data, error } = await insert(rows);
    if (!error) {
      if (!data) return false;
      added += data.length;
      return true;
    }
    // A failed check rolls back this whole statement. Only split on these
    // two row-level link checks. Never fan out an outage or a permissions error.
    if (error.code !== '23514' || !/\bosairat_jobs_(contact_value|source_url)_check\b/.test(error.message)) {
      return false;
    }
    if (rows.length === 1) {
      skippedLinks++;
      return true;
    }
    const middle = Math.floor(rows.length / 2);
    return await write(rows.slice(0, middle)) && await write(rows.slice(middle));
  }

  const ok = await write(jobs);
  return { ok, added, skippedLinks, duplicates: valid.length - jobs.length };
}
