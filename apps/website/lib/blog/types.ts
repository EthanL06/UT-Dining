import type { YearCardId } from '@ut-dining/core/year-in-food';

export type Tone = 'accent' | 'plain' | 'strong' | 'soft';

export type Category = 'Update' | 'Guide' | 'How to' | 'Data';

export type Screenshot = { src: string; alt: string };

export type RankedItem = { name: string; value: number; unit: string };

export type Alert = { title: string; body: string };

export type YearStat = { value: string; label: string };

export type Cover =
  | ({ kind: 'phone'; tone: Tone } & Screenshot)
  | { kind: 'bars'; tone: Tone; items: RankedItem[] }
  | { kind: 'hours'; tone: Tone }
  | { kind: 'dates'; tone: Tone }
  | { kind: 'code'; tone: Tone; lines: string[] }
  | ({ kind: 'notification'; tone: Tone } & Alert)
  | { kind: 'year'; tone: Tone; stats: YearStat[] };

export type Visual =
  | ({ kind: 'phone' } & Screenshot)
  | { kind: 'places'; items: { name: string; note: string }[] }
  | { kind: 'code'; code: string }
  | { kind: 'links'; links: PostLink[] }
  | ({ kind: 'notification' } & Alert)
  | { kind: 'yearCard'; id: YearCardId };

export type Step = { title: string; body?: string; visual?: Visual };

export type HallNote = { name: string; short: string; where: string };

export type PostBody =
  | { kind: 'steps'; numbered: boolean; steps: Step[] }
  | { kind: 'diningHalls'; halls: HallNote[] };

export type PostLink = { label: string; href: string };

export type Post = {
  slug: string;
  title: string;
  description: string;
  dek: string;
  category: Category;
  date: string;
  cover: Cover;
  body: PostBody;
  next: { title: string; links: PostLink[] };
  draft?: boolean;
};
