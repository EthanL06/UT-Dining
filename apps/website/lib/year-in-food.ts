import {
  PUBLIC_YEAR_CARDS,
  YEAR_IN_FOOD_YEAR,
  type YearCard,
  type YearCardId,
  yearCard,
} from '@ut-dining/core/year-in-food';
import { getPost } from '@/lib/blog/posts';
import { absoluteUrl, SITE_NAME } from '@/lib/site';

export const YEAR_POST_SLUG = `year-in-food-${YEAR_IN_FOOD_YEAR}`;

export const YEAR_STORY_PATH = `/year-in-food/${YEAR_IN_FOOD_YEAR}/`;

export const yearCardPath = (id: YearCardId) => `${YEAR_STORY_PATH}${id}/`;

export const yearImagePath = (id: YearCardId, kind: 'og' | 'story') =>
  `${YEAR_STORY_PATH}${id}/${kind}.png`;

export const yearInFoodLive = () => getPost(YEAR_POST_SLUG) !== undefined;

export const publicYearCard = (id: string): YearCard | null => {
  const card = yearCard(id);
  return card && PUBLIC_YEAR_CARDS.includes(card) ? card : null;
};

export const yearMetadata = ({
  title,
  description,
  path,
  image,
}: {
  title: string;
  description: string;
  path: string;
  image: YearCardId;
}) => {
  const url = absoluteUrl(path);
  const images = [{ url: absoluteUrl(yearImagePath(image, 'og')), width: 1200, height: 630 }];
  const fullTitle = `${title} · ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: yearInFoodLive() ? undefined : { index: false, follow: false },
    openGraph: {
      type: 'website' as const,
      siteName: SITE_NAME,
      locale: 'en_US',
      url,
      title: fullTitle,
      description,
      images,
    },
    twitter: { card: 'summary_large_image' as const, title: fullTitle, description, images },
  };
};
