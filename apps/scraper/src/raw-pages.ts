import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { LOCATIONS } from './config.ts';
import type { HttpClient } from './http.ts';

type ScrapeLocation = (typeof LOCATIONS)[number];

export interface RawPage {
  url: string;
  sha256: string;
  bytes: number;
}

export interface RawManifest {
  version: 1;
  scrapedAt: string;
  dates: string[];
  locations: string[];
  pages: RawPage[];
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

const labelRecipe = (url: string) =>
  url.includes('label.aspx') ? new URL(url).searchParams.get('RecNumAndPort') : null;

const pageFile = (dir: string, hash: string) => join(dir, 'pages', `${hash}.html`);

export const recordPages = (http: HttpClient) => {
  const pages = new Map<string, string>();
  const recorded: HttpClient = {
    get: async (url) => {
      const html = await http.get(url);
      pages.set(url, html);
      return html;
    },
    stats: http.stats,
  };
  return { http: recorded, pages };
};

export const buildManifest = ({
  pages,
  dates,
  locations,
  scrapedAt,
}: {
  pages: Map<string, string>;
  dates: string[];
  locations: ScrapeLocation[];
  scrapedAt: Date;
}): RawManifest => ({
  version: 1,
  scrapedAt: scrapedAt.toISOString(),
  dates,
  locations: locations.map((location) => location.name),
  pages: [...pages]
    .map(([url, html]) => ({ url, sha256: sha256(html), bytes: Buffer.byteLength(html) }))
    .sort((a, b) => a.url.localeCompare(b.url)),
});

export const writeRawPages = async (
  dir: string,
  pages: Map<string, string>,
  manifest: RawManifest,
) => {
  await rm(dir, { recursive: true, force: true });
  await mkdir(join(dir, 'pages'), { recursive: true });
  const written = new Set<string>();
  for (const page of manifest.pages) {
    if (written.has(page.sha256)) continue;
    written.add(page.sha256);
    await writeFile(pageFile(dir, page.sha256), pages.get(page.url) ?? '');
  }
  await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return written.size;
};

const isManifest = (value: unknown): value is RawManifest =>
  typeof value === 'object' &&
  value !== null &&
  'version' in value &&
  value.version === 1 &&
  'pages' in value &&
  Array.isArray(value.pages);

export const loadRawPages = async (dir: string) => {
  const parsed: unknown = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'));
  if (!isManifest(parsed)) throw new Error(`${dir}/manifest.json is not a saved FoodPro run`);
  const byUrl = new Map(parsed.pages.map((page) => [page.url, page.sha256]));
  const byRecipe = new Map<string, string>();
  for (const page of parsed.pages) {
    const recipe = labelRecipe(page.url);
    if (recipe) byRecipe.set(recipe, page.sha256);
  }
  const stats = { requests: 0, retries: 0, bytes: 0 };
  const http: HttpClient = {
    get: async (url) => {
      stats.requests++;
      const recipe = labelRecipe(url);
      const hash = byUrl.get(url) ?? (recipe ? byRecipe.get(recipe) : undefined);
      if (!hash) throw new Error(`Not in the saved run: ${url}`);
      const html = await readFile(pageFile(dir, hash), 'utf8');
      stats.bytes += html.length;
      return html;
    },
    stats,
  };
  const locations = parsed.locations.map((name) => {
    const location = LOCATIONS.find((entry) => entry.name === name);
    if (!location)
      throw new Error(`The saved run has a location the scraper no longer knows: ${name}`);
    return location;
  });
  return { http, manifest: parsed, locations };
};
