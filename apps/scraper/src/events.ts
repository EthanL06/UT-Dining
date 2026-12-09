import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { matchEventLocations } from '@ut-dining/core';
import { config } from './config.ts';
import { foodEventVerdict } from './events/filter.ts';
import { planEvents } from './events/plan.ts';
import { createClient } from './http.ts';
import { log } from './log.ts';
import { createSupabase } from './supabase.ts';
import { withRetry } from './upload.ts';

const DATA_DIR = join(import.meta.dirname, '..', 'data');

const loadLocations = async (): Promise<{ id: string; name: string }[]> => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY) return [];
  const { data, error } = await createSupabase().from('location').select('id, name');
  if (error) throw new Error(`Could not read locations: ${error.message}`);
  return data.flatMap((row) => (row.name ? [{ id: row.id, name: row.name }] : []));
};

const loadStoredSlugs = async (): Promise<
  { slug: string; starts_at: string; ends_at: string }[]
> => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_KEY) return [];
  const { data, error } = await createSupabase()
    .from('dining_events')
    .select('slug, starts_at, ends_at');
  if (error) throw new Error(`Could not read stored events: ${error.message}`);
  return data;
};

const main = async () => {
  const started = performance.now();
  const http = createClient({ concurrency: 4 });
  const locations = await loadLocations();
  const plan = await planEvents({
    get: (url) => http.get(url),
    matchLocations: (text) => matchEventLocations(text, locations),
    verdict: foodEventVerdict,
    stored: await loadStoredSlugs(),
    now: new Date(),
  });

  for (const event of plan.kept)
    log.info(`  keep ${event.slug}: ${event.title} (${event.starts_at})`);
  for (const skipped of plan.skipped) log.info(`  skip ${skipped.slug}: ${skipped.reason}`);

  if (config.upload) {
    const supabase = createSupabase();
    if (plan.kept.length > 0) {
      const result = await withRetry(() =>
        supabase.from('dining_events').upsert(plan.kept, { onConflict: 'slug' }),
      );
      if (result.error) plan.problems.push(`Saving events: ${result.error.message}`);
    }
    if (plan.remove.length > 0) {
      const result = await withRetry(() =>
        supabase.from('dining_events').delete().in('slug', plan.remove),
      );
      if (result.error) plan.problems.push(`Removing events: ${result.error.message}`);
    }
    log.info(`Saved ${plan.kept.length} events, removed ${plan.remove.length}`);
  } else {
    log.info(
      `Dry run: ${plan.kept.length} events would be saved and ${plan.remove.length} removed (set ENABLE_SUPABASE=true)`,
    );
  }

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(join(DATA_DIR, 'events.json'), JSON.stringify(plan, null, 2));
  for (const problem of plan.problems) log.error(`Events: ${problem}`);
  if (plan.problems.length > 0) process.exitCode = 1;
  log.info(
    `Events: ${plan.listed} listed, ${plan.kept.length} kept, ${plan.skipped.length} skipped, in ${((performance.now() - started) / 1000).toFixed(1)}s`,
  );
};

main().catch((error) => {
  log.error(error);
  process.exitCode = 1;
});
