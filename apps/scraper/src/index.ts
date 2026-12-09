import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { config, dateRange } from './config.ts';
import { buildReport, formatReport } from './health.ts';
import { createClient } from './http.ts';
import { log } from './log.ts';
import { buildManifest, loadRawPages, recordPages, writeRawPages } from './raw-pages.ts';
import { pruneOldMenus } from './retention.ts';
import { scrape } from './scrape.ts';
import { createSupabase } from './supabase.ts';
import { syncDishes, upload } from './upload.ts';

const DATA_DIR = join(import.meta.dirname, '..', 'data');

const seconds = (since: number) => `${((performance.now() - since) / 1000).toFixed(2)}s`;

const replayArg = () => {
  const index = process.argv.indexOf('--replay');
  return index === -1 ? undefined : process.argv[index + 1];
};

const openSource = async () => {
  const replayDir = replayArg();
  if (replayDir) {
    const saved = await loadRawPages(replayDir);
    log.info(
      `Replaying the FoodPro pages saved at ${saved.manifest.scrapedAt}; nothing is uploaded`,
    );
    return {
      kind: 'replay' as const,
      http: saved.http,
      dates: saved.manifest.dates,
      locations: saved.locations,
    };
  }
  const recorder = recordPages(createClient({ concurrency: config.concurrency }));
  return {
    kind: 'live' as const,
    http: recorder.http,
    pages: recorder.pages,
    dates: dateRange(config.days, config.startDate),
    locations: config.locations,
  };
};

const main = async () => {
  const started = performance.now();
  const scrapedAt = new Date();
  const source = await openSource();
  const { http, dates, locations } = source;
  const uploading = source.kind === 'live' && config.upload;
  log.info(
    `Scraping ${locations.length === 1 ? `${locations[0].name} ` : ''}${dates[0]}${dates.length > 1 ? ` to ${dates.at(-1)}` : ''} with ${config.concurrency} connections`,
  );

  const result = await scrape(http, dates, locations);

  const menus = result.days.flatMap((day) => day.menus);
  const items = menus.reduce(
    (sum, menu) =>
      sum + menu.menuCategories.reduce((count, category) => count + category.foods.length, 0),
    0,
  );
  log.info(
    `Scraped ${result.days.length} location-days, ${menus.length} menus, ${items} items, ${result.labels} unique labels in ${seconds(started)}`,
  );
  log.info(
    `HTTP: ${http.stats.requests} requests, ${http.stats.retries} retries, ${(http.stats.bytes / 1e6).toFixed(1)} MB`,
  );

  for (const day of result.days) {
    log.info(
      `  ${day.date} ${day.locationName}: ${day.menus.map((menu) => menu.type).join(', ') || 'no menus'}`,
    );
  }
  if (result.unrecognizedAllergens.size > 0) {
    log.warn(`Unrecognized label allergens: ${[...result.unrecognizedAllergens].join(', ')}`);
  }
  for (const failure of result.failures) {
    log.error(`Failed ${failure.stage} ${failure.locationName} ${failure.date}: ${failure.error}`);
  }

  const report = buildReport({
    dates,
    locationDays: dates.length * locations.length,
    served: result.days.filter((day) => day.menus.length > 0).length,
    notPosted: result.notPosted,
    labels: result.labels,
    blankLabels: result.blankLabels,
    problems: result.problems,
    unrecognizedAllergens: result.unrecognizedAllergens,
    unknownIconFiles: result.unknownIcons,
  });
  for (const problem of report.problems) {
    const where = [problem.locationName, problem.date].filter(Boolean).join(' ');
    log.error(`Health ${problem.kind}: ${where ? `${where}: ` : ''}${problem.detail}`);
  }
  log.info(
    report.healthy
      ? 'Health: FoodPro pages parsed cleanly'
      : `Health: ${report.problems.length} problems`,
  );

  await mkdir(DATA_DIR, { recursive: true });
  const file = join(DATA_DIR, `ut_menus_${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  await writeFile(file, JSON.stringify(result.days, null, 2));
  await writeFile(join(DATA_DIR, 'health.json'), JSON.stringify(report, null, 2));
  await writeFile(join(DATA_DIR, 'health.md'), formatReport(report, process.env.RUN_URL));
  log.info(`Saved ${file}`);

  if (source.kind === 'live' && config.saveRawPages) {
    const manifest = buildManifest({ pages: source.pages, dates, locations, scrapedAt });
    const files = await writeRawPages(join(DATA_DIR, 'raw'), source.pages, manifest);
    log.info(`Saved ${manifest.pages.length} FoodPro pages (${files} distinct) to data/raw`);
  }

  if (report.problems.some((problem) => problem.kind === 'layout')) process.exitCode = 1;

  if (uploading && config.retentionDays) {
    const supabase = createSupabase();
    const keepDays = config.retentionDays;
    const retention = await pruneOldMenus(
      (days, limit) => supabase.rpc('prune_old_menus', { arg_keep_days: days, arg_limit: limit }),
      keepDays,
    );
    switch (retention.status) {
      case 'done':
        log.info(`Retention: removed ${retention.removed} menus older than ${keepDays} days`);
        break;
      case 'failed':
        log.error(`Retention failed after removing ${retention.removed} menus: ${retention.error}`);
        process.exitCode = 1;
        break;
    }
  }

  if (items === 0) {
    if (report.healthy && report.notPosted === report.locationDays) {
      log.info('UT has not posted any menus for these days');
    } else {
      log.error('No menu items were scraped');
      process.exitCode = 1;
    }
    return;
  }

  if (uploading) {
    const uploadStarted = performance.now();
    const uploads = await upload(result.days);
    for (const { locationName, date, error, pruned } of uploads) {
      if (error) log.error(`Upload failed for ${locationName} ${date}: ${error}`);
      if (pruned > 0) log.info(`  Removed ${pruned} stale menus for ${locationName} ${date}`);
    }
    const failed = uploads.filter((entry) => entry.error).length;
    log.info(
      `Uploaded ${uploads.length - failed}/${uploads.length} location-days in ${seconds(uploadStarted)}`,
    );
    if (failed > 0) process.exitCode = 1;

    const dishes = await syncDishes();
    if ('error' in dishes) log.warn(`Dish list did not update: ${dishes.error}`);
    else log.info(`Dishes: ${dishes.added} new`);
  }

  if (result.failures.length > 0) process.exitCode = 1;
  log.info(`Done in ${seconds(started)}`);
};

main().catch((error) => {
  log.error(error);
  process.exitCode = 1;
});
