export const ALERT_HOUR = 8;
export const FAVORITE_ALERT_TYPE = 'favorite';

export interface FavoriteMatch {
  name: string;
  location: string;
  menus: string[];
}

export interface FavoriteAlert {
  title: string;
  body: string;
  redirect: string;
}

const centralFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

export const centralClock = (instant: Date) => {
  const parts = Object.fromEntries(
    centralFormatter.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
};

export const isAlertHour = (instant: Date) => centralClock(instant).hour === ALERT_HOUR;

const joinList = (items: string[]) => {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
};

const listWithMore = (items: string[], shown: number) => {
  if (items.length <= shown + 1) return joinList(items);
  return `${items.slice(0, shown).join(', ')} and ${items.length - shown} more`;
};

const hallRoute = (name: string) => `/location/${encodeURIComponent(name)}`;

const mealPhrase = (menus: string[]) => {
  const meals = menus.map((menu) => menu.toLowerCase());
  return meals.length > 0 ? ` for ${joinList(meals)}` : '';
};

export const favoriteAlertMessage = (matches: FavoriteMatch[]): FavoriteAlert | null => {
  if (matches.length === 0) return null;
  const halls = [...new Set(matches.map((match) => match.location))];

  if (matches.length === 1) {
    const [match] = matches;
    return {
      title: `${match.name} is on today's menu`,
      body: `It's at ${match.location}${mealPhrase(match.menus)}.`,
      redirect: hallRoute(match.location),
    };
  }

  if (halls.length === 1) {
    return {
      title: `${matches.length} of your favorites are on today's menu`,
      body: `${listWithMore(
        matches.map((match) => match.name),
        3,
      )} at ${halls[0]}.`,
      redirect: hallRoute(halls[0]),
    };
  }

  return {
    title: `${matches.length} of your favorites are on today's menus`,
    body: `${listWithMore(
      matches.map((match) => `${match.name} at ${match.location}`),
      2,
    )}.`,
    redirect: '/favorites',
  };
};
