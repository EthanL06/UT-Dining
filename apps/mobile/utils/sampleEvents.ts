import {
  addDaysToDateKey,
  centralDateTimeToInstant,
  type DiningEventRow,
  daysBetweenDateKeys,
  type Hhmm,
  matchEventLocations,
  toCentralTime,
} from '@ut-dining/core';

const UT = 'https://housing.utexas.edu';
const LNB_IMAGE = `${UT}/sites/default/files/styles/large/public/2026-11/Late_Night_Breakfast_event_12.8.jpg`;
const CONCHAS_IMAGE = `${UT}/sites/default/files/styles/large/public/2026-11/Conchas_and_Hot_Chocolate_Pop_Up_event_12.4.jpg`;

interface Sample {
  slug: string;
  title: string;
  description: string | null;
  day: number;
  start: Hhmm;
  end: Hhmm;
  endDay?: number;
  allDay?: boolean;
  location: string;
  image: string | null;
  imageAlt: string | null;
}

const SAMPLES: Sample[] = [
  {
    slug: 'sample-conchas',
    title: 'Conchas and Hot Chocolate Pop-Up',
    description:
      'Kick off the season’s festivities at this pop-up where you’ll enjoy conchas, hot chocolate, cookies and more.',
    day: 0,
    start: -1,
    end: 2,
    location: 'J2 and Kins Dining',
    image: CONCHAS_IMAGE,
    imageAlt: 'Students holding bowls of chocolate covered strawberries in J2 Dining',
  },
  {
    slug: 'sample-late-night-breakfast',
    title: 'Late Night Breakfast',
    description:
      'Take a well-deserved study break when you need it most with this nighttime meal featuring breakfast food and more.',
    day: 0,
    start: 2200,
    end: 2359,
    location: 'J2 and Kins Dining',
    image: LNB_IMAGE,
    imageAlt: 'Two students holding plates of breakfast food in Kins Dining',
  },
  {
    slug: 'sample-creation-kitchen',
    title: 'Creation Kitchen: Korean Street Corn Beef Bowl Cooking Demo',
    description: 'Watch our chefs make this month’s bowl and try a sample.',
    day: 1,
    start: 1700,
    end: 1800,
    location: 'Cypress Bend Cafe',
    image: null,
    imageAlt: null,
  },
  {
    slug: 'sample-farm-stand',
    title: 'UT Farm Stand Market',
    description: 'Fresh produce grown by students at the UT Farm.',
    day: 2,
    start: 1100,
    end: 1500,
    location: 'Jester Corner (21st and Speedway)',
    image: null,
    imageAlt: null,
  },
  {
    slug: 'sample-coffee-crawl',
    title: 'Coffee Crawl',
    description: 'Visit every coffee shop on the list for a prize.',
    day: 3,
    endDay: 5,
    start: 0,
    end: 2359,
    allDay: true,
    location: 'Participating Coffee Shops',
    image: null,
    imageAlt: null,
  },
];

const clockOffset = (now: Date, hours: number): { day: number; time: Hhmm } => {
  const central = toCentralTime(new Date(now.getTime() + hours * 3_600_000));
  return { day: daysBetweenDateKeys(toCentralTime(now).date, central.date), time: central.time };
};

export const sampleEvents = (
  now: Date,
  locations: readonly { id: string; name: string }[],
): DiningEventRow[] => {
  const today = toCentralTime(now).date;
  return SAMPLES.map((sample) => {
    const start =
      sample.start < 0 ? clockOffset(now, sample.start) : { day: sample.day, time: sample.start };
    const end =
      sample.start < 0
        ? clockOffset(now, sample.end)
        : { day: sample.endDay ?? sample.day, time: sample.end };
    return {
      slug: sample.slug,
      title: sample.title,
      description: sample.description,
      starts_at: centralDateTimeToInstant(
        addDaysToDateKey(today, start.day),
        start.time,
      ).toISOString(),
      ends_at: centralDateTimeToInstant(addDaysToDateKey(today, end.day), end.time).toISOString(),
      all_day: sample.allDay ?? false,
      location_text: sample.location,
      location_ids: matchEventLocations(sample.location, locations),
      image_url: sample.image,
      image_alt: sample.imageAlt,
      source_url: `${UT}/events`,
      calendar_url: `${UT}/events`,
    };
  });
};
