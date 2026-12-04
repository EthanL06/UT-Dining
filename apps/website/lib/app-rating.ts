import { log } from '@/lib/log';
import { APP_STORE_ID } from '@/lib/site';

export type AppRating = { rating: string; count: number };

const MIN_RATINGS = 10;

export const parseAppRating = (body: unknown): AppRating | null => {
  if (typeof body !== 'object' || body === null || !('results' in body)) return null;
  const [app] = Array.isArray(body.results) ? body.results : [];
  if (typeof app !== 'object' || app === null) return null;
  const { averageUserRating: average, userRatingCount: count } = app as Record<string, unknown>;
  if (typeof average !== 'number' || typeof count !== 'number' || count < MIN_RATINGS) return null;
  return { rating: average.toFixed(1), count };
};

export const getAppRating = async (): Promise<AppRating | null> => {
  try {
    const response = await fetch(`https://itunes.apple.com/lookup?id=${APP_STORE_ID}&country=us`, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 3600 },
    });
    if (!response.ok) {
      log.warn(`App Store rating lookup failed with ${response.status}`);
      return null;
    }
    return parseAppRating(await response.json());
  } catch (error) {
    log.warn('App Store rating lookup failed', error);
    return null;
  }
};
