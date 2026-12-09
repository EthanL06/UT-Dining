import { mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCATIONS } from './config.ts';
import type { HttpClient } from './http.ts';
import { buildManifest, loadRawPages, recordPages, writeRawPages } from './raw-pages.ts';

const BASE = 'https://hf-foodpro.austin.utexas.edu/foodpro/';
const labelUrl = (location: string, recipe: string) =>
  `${BASE}label.aspx?locationNum=${location}&dtdate=12%2f9%2f2026&RecNumAndPort=${recipe}`;

const fake = (pages: Record<string, string>): HttpClient => ({
  get: async (url) => {
    const page = pages[url];
    if (page === undefined) throw new Error(`HTTP 404 for ${url}`);
    return page;
  },
  stats: { requests: 0, retries: 0, bytes: 0 },
});

const save = async (pages: Record<string, string>) => {
  const recorder = recordPages(fake(pages));
  for (const url of Object.keys(pages)) await recorder.http.get(url);
  const manifest = buildManifest({
    pages: recorder.pages,
    dates: ['2026-12-09'],
    locations: [LOCATIONS[0]],
    scrapedAt: new Date('2026-12-09T07:00:00Z'),
  });
  const dir = await mkdtemp(join(tmpdir(), 'raw-pages-'));
  const files = await writeRawPages(dir, recorder.pages, manifest);
  return { dir, files, manifest };
};

describe('raw FoodPro pages', () => {
  it('stores identical pages once and replays every url', async () => {
    const noData = '<div class="shortmenuinstructs">No Data Available</div>';
    const pages = {
      [`${BASE}shortmenu.aspx?locationNum=12`]: noData,
      [`${BASE}shortmenu.aspx?locationNum=03`]: noData,
      [labelUrl('12', '100*1')]: '<span class="nutfactscaloriesval">120</span>',
    };
    const { dir, files, manifest } = await save(pages);

    expect(manifest.pages).toHaveLength(3);
    expect(files).toBe(2);
    expect(await readdir(join(dir, 'pages'))).toHaveLength(2);

    const saved = await loadRawPages(dir);
    expect(saved.manifest.dates).toEqual(['2026-12-09']);
    expect(saved.locations).toEqual([LOCATIONS[0]]);
    for (const [url, html] of Object.entries(pages)) {
      expect(await saved.http.get(url)).toBe(html);
    }
    expect(saved.http.stats.requests).toBe(3);
  });

  it('finds a label by its recipe when the replay reaches it through another location', async () => {
    const { dir } = await save({ [labelUrl('12', '214010*1')]: 'label' });
    const saved = await loadRawPages(dir);
    expect(await saved.http.get(labelUrl('03', '214010*1'))).toBe('label');
  });

  it('fails a page the run never fetched', async () => {
    const { dir } = await save({ [labelUrl('12', '1*1')]: 'label' });
    const saved = await loadRawPages(dir);
    await expect(saved.http.get(`${BASE}shortmenu.aspx?locationNum=08`)).rejects.toThrow(
      'Not in the saved run',
    );
  });
});
