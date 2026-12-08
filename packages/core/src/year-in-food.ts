import { BRAND_COLORS } from './brand.ts';
import { SHARE_ORIGIN } from './share-links.ts';

export const YEAR_TEXT_TRACKING = -0.025;

export const YEAR_BIG_TRACKING = 0.03;

export const YEAR_IN_FOOD_YEAR = 2026;

export const YEAR_IN_FOOD_COLORS = {
  background: BRAND_COLORS.burntOrange,
  text: '#FFF4E8',
  faint: 'rgba(255, 244, 232, 0.4)',
  bar: 'rgba(255, 244, 232, 0.4)',
  cardBar: 'rgba(255, 244, 232, 0.55)',
} as const;

export type YearReveal = 'mask' | 'words' | 'wipe' | 'drop';

export type YearAlign = 'start' | 'center' | 'end';

export type YearRow = { label: string; value: string };

export type YearTile = { value: string; label: string };

export type YearBlock =
  | { kind: 'head'; text: string }
  | { kind: 'big'; text: string; size: 'xl' | 'l' | 'q' }
  | { kind: 'line'; text: string }
  | { kind: 'rows'; rows: YearRow[] }
  | { kind: 'bars'; values: number[]; highlight: number; axis: string[]; label: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'quiz'; question: string }
  | { kind: 'start' }
  | { kind: 'summary'; tiles: YearTile[] }
  | { kind: 'end' };

export type YearCardId =
  | 'dishes'
  | 'guess'
  | 'rush-hour'
  | 'late-night'
  | 'halal-chicken'
  | 'mardi-gras'
  | 'one-night'
  | 'chicken'
  | 'weekends'
  | 'restaurants'
  | 'your-year'
  | 'summary';

export type YearCard = {
  id: YearCardId;
  align: YearAlign;
  reveal: YearReveal;
  blocks: YearBlock[];
  source: string;
  shareTitle: string;
  shareText: string;
};

export const YEAR_HOURS = [
  2891, 2062, 1332, 820, 428, 413, 813, 2320, 4216, 6712, 11199, 14836, 16953, 13997, 10106, 10285,
  12308, 13681, 14594, 14037, 12323, 5932, 2558, 2664,
];
const ONE_NIGHT_BY_MONTH = [2, 20, 0, 7, 4, 12, 9, 2, 19, 9, 12, 6];
const DISHES_BY_WEEKDAY = [623, 633, 620, 620, 556, 303, 345];

export type QuizOption = { id: string; label: string };

export const QUIZ_OPTIONS: QuizOption[] = [
  { id: 'breakfast', label: '8:00 AM' },
  { id: 'noon', label: '12:00 PM' },
  { id: 'dinner', label: '6:00 PM' },
  { id: 'late', label: '11:00 PM' },
];

export const QUIZ_ANSWER = 'noon';

export const quizVerdict = (picked: string) =>
  picked === QUIZ_ANSWER ? 'You got it.' : 'Close. It was 12:00 PM.';

export const YEAR_CARDS: YearCard[] = [
  {
    id: 'dishes',
    align: 'end',
    reveal: 'mask',
    blocks: [
      { kind: 'head', text: 'This year at the dining halls, we ate' },
      { kind: 'big', text: '175,612', size: 'xl' },
      { kind: 'line', text: 'dishes. 1,956 different ones, and 670 were brand new.' },
      { kind: 'start' },
    ],
    source:
      'Every dish on every menu at J2, Kins, JCL and the other UT dining halls from Jan 1 to Dec 7, 2026. A dish counts once for each meal it was served.',
    shareTitle: '175,612 dishes at UT dining halls in 2026',
    shareText: '1,956 different dishes, and 670 were brand new.',
  },
  {
    id: 'guess',
    align: 'start',
    reveal: 'words',
    blocks: [
      { kind: 'head', text: 'Quick guess first.' },
      { kind: 'quiz', question: 'When is everyone figuring out what to eat on a Monday?' },
    ],
    source: 'From the hours people looked at menus in UT Dining this year.',
    shareTitle: 'When does UT decide what to eat on a Monday?',
    shareText: 'Take a guess, then see the busiest hour of the week.',
  },
  {
    id: 'rush-hour',
    align: 'start',
    reveal: 'wipe',
    blocks: [
      { kind: 'head', text: 'The busiest time all week' },
      { kind: 'big', text: 'Monday at noon', size: 'l' },
      {
        kind: 'line',
        text: 'Everyone is deciding on lunch at once. Dinner plans pick up again around 6:00 PM.',
      },
      {
        kind: 'bars',
        values: YEAR_HOURS,
        highlight: 12,
        axis: ['12 AM', '6 AM', '12 PM', '6 PM', '11 PM'],
        label: 'Menu views by hour of the day. The tallest bar is 12:00 PM.',
      },
    ],
    source:
      'Menu views in UT Dining by hour, Central time, from thousands of people. Some weeks are missing, which changes the totals but not the shape of the day.',
    shareTitle: 'The busiest time all week at UT: Monday at noon',
    shareText: 'Dinner plans pick up again around 6:00 PM.',
  },
  {
    id: 'late-night',
    align: 'center',
    reveal: 'drop',
    blocks: [
      { kind: 'head', text: 'Some of you plan dinner really late.' },
      { kind: 'big', text: '1 in 14', size: 'xl' },
      { kind: 'line', text: 'people looking at J2 were doing it after 10:00 PM.' },
      { kind: 'line', text: 'The quietest time all year: 5:00 AM.' },
    ],
    source: 'Share of J2 menu views between 10:00 PM and 4:00 AM, Central time.',
    shareTitle: '1 in 14 J2 menu checks happen after 10:00 PM',
    shareText: 'The quietest time all year: 5:00 AM.',
  },
  {
    id: 'halal-chicken',
    align: 'end',
    reveal: 'mask',
    blocks: [
      {
        kind: 'head',
        text: 'The most dependable dish was Halal Grilled Chicken. You could get it',
      },
      { kind: 'big', text: '311', size: 'xl' },
      { kind: 'line', text: 'days this year. It was also the dish you all looked up the most.' },
    ],
    source:
      'Days Halal Grilled Chicken was on at least one dining hall menu, out of 330 days with menus. It was also the most opened dish in UT Dining.',
    shareTitle: 'Halal Grilled Chicken was on the menu 311 days in 2026',
    shareText: 'The most dependable dish at UT dining halls.',
  },
  {
    id: 'mardi-gras',
    align: 'start',
    reveal: 'words',
    blocks: [
      { kind: 'head', text: 'On Mardi Gras, J2 and Kins went all out.' },
      { kind: 'big', text: '16', size: 'xl' },
      { kind: 'line', text: 'dishes you could only get that one night, Feb 17.' },
      {
        kind: 'rows',
        rows: [
          { label: 'Crawfish Boil', value: '1 night' },
          { label: 'Calamari', value: '1 night' },
          { label: 'Mini King Cake', value: '1 night' },
        ],
      },
    ],
    source: 'Dishes on the Feb 17 menus at J2 and Kins that were not served on any other day.',
    shareTitle: '16 dishes UT served only on Mardi Gras',
    shareText: 'Crawfish Boil, Calamari and Mini King Cake, one night only.',
  },
  {
    id: 'one-night',
    align: 'center',
    reveal: 'wipe',
    blocks: [
      { kind: 'head', text: 'Some dishes showed up once and never came back.' },
      { kind: 'big', text: '102', size: 'xl' },
      {
        kind: 'line',
        text: 'of them. Like the Chocolate Fountain, Funnel Cake and Caramel Apples.',
      },
      {
        kind: 'bars',
        values: ONE_NIGHT_BY_MONTH,
        highlight: 1,
        axis: ['Jan', 'Apr', 'Jul', 'Oct', 'Dec'],
        label: 'One-day dishes by month. February had the most.',
      },
    ],
    source: 'Dishes that were on a dining hall menu on exactly one day in 2026.',
    shareTitle: '102 dishes UT served for just one day in 2026',
    shareText: 'Like the Chocolate Fountain, Funnel Cake and Caramel Apples.',
  },
  {
    id: 'chicken',
    align: 'end',
    reveal: 'drop',
    blocks: [
      { kind: 'head', text: 'Chicken was everywhere. We counted' },
      { kind: 'big', text: '172', size: 'xl' },
      { kind: 'line', text: 'different chicken dishes.' },
      {
        kind: 'list',
        items: [
          'Southern Fried Chicken',
          'Jerk Chicken',
          'Mediterranean Lemon Chicken',
          'Tandoori Chicken',
          'and 168 more',
        ],
      },
    ],
    source: 'Different dish names with "chicken" in them on 2026 dining hall menus.',
    shareTitle: '172 different chicken dishes at UT in 2026',
    shareText: 'Chicken was everywhere.',
  },
  {
    id: 'weekends',
    align: 'start',
    reveal: 'mask',
    blocks: [
      { kind: 'head', text: 'Weekends get' },
      { kind: 'big', text: 'half the menu', size: 'l' },
      { kind: 'line', text: 'A Saturday had about 300 dishes. A Tuesday had over 600.' },
      {
        kind: 'bars',
        values: DISHES_BY_WEEKDAY,
        highlight: 5,
        axis: ['Mon', '', 'Thu', '', 'Sun'],
        label: 'Average dishes by day of the week. Saturday has the fewest.',
      },
    ],
    source: 'Average number of dishes across all dining hall menus for each day of the week.',
    shareTitle: 'UT dining hall weekends get half the menu',
    shareText: 'A Saturday had about 300 dishes. A Tuesday had over 600.',
  },
  {
    id: 'restaurants',
    align: 'center',
    reveal: 'words',
    blocks: [
      {
        kind: 'head',
        text: 'Outside the dining halls, the restaurant you looked up most was',
      },
      { kind: 'big', text: 'Chick-fil-A at WCP', size: 'l' },
      {
        kind: 'rows',
        rows: [
          { label: "Jesta' Pizza", value: '2nd' },
          { label: 'Panda Express', value: '3rd' },
          { label: "Gabriel's Café", value: '4th' },
        ],
      },
    ],
    source: 'Restaurants on campus ranked by how many times people opened them in UT Dining.',
    shareTitle: 'The most looked up restaurant at UT in 2026',
    shareText: "Chick-fil-A at WCP, then Jesta' Pizza and Panda Express.",
  },
  {
    id: 'your-year',
    align: 'end',
    reveal: 'drop',
    blocks: [{ kind: 'head', text: 'And your year' }],
    source:
      'Worked out on your phone from your favorites and meal plan. It never leaves your phone unless you share it.',
    shareTitle: 'My year in food at UT',
    shareText: 'From UT Dining.',
  },
  {
    id: 'summary',
    align: 'start',
    reveal: 'mask',
    blocks: [
      { kind: 'head', text: `That was ${YEAR_IN_FOOD_YEAR}.` },
      {
        kind: 'summary',
        tiles: [
          { value: '175,612', label: 'dishes served' },
          { value: '311', label: 'days of Halal Grilled Chicken' },
          { value: '102', label: 'one-night-only dishes' },
          { value: 'Noon', label: 'Monday lunch rush' },
          { value: '172', label: 'chicken dishes' },
          { value: '670', label: 'brand-new dishes' },
        ],
      },
      { kind: 'end' },
    ],
    source: 'Dining hall menus from Jan 1 to Dec 7, 2026, and menu views in UT Dining.',
    shareTitle: `UT Dining: ${YEAR_IN_FOOD_YEAR} in food`,
    shareText: '175,612 dishes, 311 days of Halal Grilled Chicken and 172 chicken dishes.',
  },
];

export const PUBLIC_YEAR_CARDS = YEAR_CARDS.filter((card) => card.id !== 'your-year');

export const yearCard = (id: string) => YEAR_CARDS.find((card) => card.id === id) ?? null;

export const yearCardUrl = (id: YearCardId, origin: string = SHARE_ORIGIN) =>
  id === 'your-year' || id === 'summary'
    ? `${origin}/year-in-food/${YEAR_IN_FOOD_YEAR}/`
    : `${origin}/year-in-food/${YEAR_IN_FOOD_YEAR}/${id}/`;

export type YourYearInput = { favorites: number; onToday: number; mealPlan: number };

export type YourYear = { big: string; label: string; rows: YearRow[] };

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

export const yourYear = ({ favorites, onToday, mealPlan }: YourYearInput): YourYear | null => {
  if (favorites > 0) {
    const rows: YearRow[] = [];
    if (onToday > 0) rows.push({ label: 'On today’s menus', value: String(onToday) });
    if (mealPlan > 0) rows.push({ label: 'In your meal plan', value: String(mealPlan) });
    return {
      big: String(favorites),
      label: plural(favorites, 'dish you saved as a favorite', 'dishes you saved as favorites'),
      rows,
    };
  }
  if (mealPlan > 0) {
    return {
      big: String(mealPlan),
      label: plural(mealPlan, 'dish in your meal plan', 'dishes in your meal plan'),
      rows: [],
    };
  }
  return null;
};

export const withYourYear = (card: YearCard, you: YourYear): YearCard => ({
  ...card,
  blocks: [
    ...card.blocks,
    { kind: 'big', text: you.big, size: 'xl' },
    { kind: 'line', text: you.label },
    ...(you.rows.length > 0 ? [{ kind: 'rows' as const, rows: you.rows }] : []),
  ],
  shareTitle: `${you.big} ${you.label}`,
});

export const storyCards = (you: YourYear | null): YearCard[] =>
  YEAR_CARDS.flatMap((card) => {
    if (card.id !== 'your-year') return [card];
    return you ? [withYourYear(card, you)] : [];
  });

export type YearScale = { bigBase: number; bigLarge: number; barHeight: number };

export const YEAR_SCALE_FULL: YearScale = { bigBase: 210, bigLarge: 88, barHeight: 150 };

export const YEAR_SCALE_COMPACT: YearScale = { bigBase: 150, bigLarge: 76, barHeight: 100 };

export const COMPACT_BELOW = 560;

export const SHARE_FRAME = { width: 360, height: 640, side: 24, top: 72, footerGap: 16 };

export const yearScaleFor = (frameHeight: number) =>
  frameHeight < COMPACT_BELOW ? YEAR_SCALE_COMPACT : YEAR_SCALE_FULL;

export const COUNT_MS = 1800;

export const AUTO_ADVANCE_MS = 9000;

export const blockDelays = (blocks: YearBlock[]): number[] => {
  let rest = 0;
  const quick = blocks.some((block) => block.kind === 'summary');
  return blocks.map((block) => {
    if (block.kind === 'head') return 200;
    if (block.kind === 'big') return 1400;
    const delay = quick ? 500 + rest * 700 : 2500 + rest * 500;
    rest += 1;
    return delay;
  });
};

export const waitsForTap = (card: YearCard, index: number, total: number, guessed: boolean) =>
  index === 0 || index === total - 1 || (card.id === 'guess' && !guessed);

export const isCountable = (text: string) => /\d/.test(text) && text.length <= 8;

export const countProgress = (elapsedMs: number, delayMs: number) => {
  const linear = Math.min(1, Math.max(0, (elapsedMs - delayMs) / COUNT_MS));
  return 1 - (1 - linear) ** 4;
};

export const countedText = (target: string, progress: number) =>
  target.replace(/\d[\d,]*/g, (group) => {
    const value = Math.round(Number(group.replace(/,/g, '')) * progress);
    return group.includes(',') ? value.toLocaleString('en-US') : String(value);
  });
