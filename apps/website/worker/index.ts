import {
  DEFAULT_SHARE_LOOK,
  parseShareLook,
  parseSharePath,
  shareImageSlug,
  sharePath,
} from '@ut-dining/core';
import { getShareView, type ShareView } from '@/lib/share-data';
import { embedShareView } from '@/lib/share-embed';
import { shareMeta } from '@/lib/share-meta';
import { fullTitle, metaTags, REPLACED_TAGS } from './html';
import { imageCandidates } from './og';

type Env = {
  ASSETS: Fetcher;
  WEBSITE_ENV?: string;
  WEBSITE_SITE_URL?: string;
};

const SHARE_KINDS = new Set(['menu', 'dish', 'place']);
const CACHE_SECONDS = 300;

const withHeaders = (response: Response, env: Env, headers: Record<string, string>) => {
  const next = new Response(response.body, response);
  for (const [key, value] of Object.entries(headers)) next.headers.set(key, value);
  if (env.WEBSITE_ENV !== 'production') next.headers.set('X-Robots-Tag', 'noindex');
  return next;
};

const notFound = (url: URL, env: Env) => env.ASSETS.fetch(new URL('/404-not-found/', url));

const viewCacheKey = (url: URL) => new Request(`https://share-view.cache${url.pathname}`);

const cachedView = async (
  url: URL,
  context: ExecutionContext,
  load: () => Promise<ShareView>,
): Promise<ShareView> => {
  const key = viewCacheKey(url);
  const hit = await caches.default.match(key);
  if (hit) return hit.json<ShareView>();
  const view = await load();
  if (view.kind !== 'missing') {
    const stored = new Response(JSON.stringify(view), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
      },
    });
    context.waitUntil(caches.default.put(key, stored));
  }
  return view;
};

const prebuiltPlace = async (path: string, url: URL, env: Env): Promise<Response | null> => {
  const page = await env.ASSETS.fetch(new URL(path, url));
  if (!page.ok) return null;
  const look = parseShareLook(url.searchParams.get('look'));
  if (look === DEFAULT_SHARE_LOOK) return page;
  const origin = (env.WEBSITE_SITE_URL ?? url.origin).replace(/\/$/, '');
  const image = `${origin}/og/${shareImageSlug(path.split('/').filter(Boolean), look).join('/')}`;
  return new HTMLRewriter()
    .on('meta[property="og:image"], meta[name="twitter:image"]', {
      element: (element) => {
        element.setAttribute('content', image);
      },
    })
    .transform(page);
};

const sharePage = async (url: URL, env: Env, context: ExecutionContext): Promise<Response> => {
  const target = parseSharePath(url.pathname);
  if (!target) return notFound(url, env);
  if (target.kind === 'place') {
    const page = await prebuiltPlace(sharePath(target), url, env);
    if (page) {
      return withHeaders(page, env, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=0, must-revalidate',
      });
    }
  }
  const [view, shell] = await Promise.all([
    cachedView(url, context, () => getShareView(target)),
    env.ASSETS.fetch(new URL(`/${target.kind}/_/`, url)),
  ]);
  if (view.kind === 'missing' || !shell.ok) return notFound(url, env);
  const look = parseShareLook(url.searchParams.get('look'));
  const meta = shareMeta(target, view, env.WEBSITE_SITE_URL ?? url.origin, look);
  const page = new HTMLRewriter()
    .on(REPLACED_TAGS, {
      element: (element) => {
        element.remove();
      },
    })
    .on('title', {
      element: (element) => {
        element.setInnerContent(fullTitle(meta));
      },
    })
    .on('head', {
      element: (element) => {
        element.append(metaTags(meta), { html: true });
      },
    })
    .on('body', {
      element: (element) => {
        element.append(embedShareView(view), { html: true });
      },
    })
    .transform(shell);
  return withHeaders(page, env, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
  });
};

const shareImage = async (url: URL, env: Env): Promise<Response> => {
  for (const path of imageCandidates(url.pathname)) {
    const image = await env.ASSETS.fetch(new URL(path, url));
    if (image.ok) {
      return withHeaders(image, env, {
        'Content-Type': 'image/png',
        'Cache-Control': `public, max-age=${CACHE_SECONDS}, s-maxage=3600`,
      });
    }
  }
  return notFound(url, env);
};

const cached = async (
  request: Request,
  context: ExecutionContext,
  build: () => Promise<Response>,
): Promise<Response> => {
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await build();
  if (response.ok) context.waitUntil(cache.put(request, response.clone()));
  return response;
};

export default {
  fetch(request, env, context) {
    const url = new URL(request.url);
    const [, kind] = url.pathname.split('/');
    if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
    if (kind === 'og') return cached(request, context, () => shareImage(url, env));
    if (kind && SHARE_KINDS.has(kind) && !url.pathname.startsWith(`/${kind}/_/`)) {
      return sharePage(url, env, context);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
