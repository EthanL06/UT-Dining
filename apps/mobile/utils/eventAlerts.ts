import {
  centralDateTimeToInstant,
  type DiningEventRow,
  formatEventTimes,
  upcomingEventOccurrences,
} from '@ut-dining/core';
import { EVENT_ALERT_KIND } from './inbox';

export const EVENT_ALERT_LEAD_MINUTES = 30;
export const ALL_DAY_ALERT_TIME = 900;
export const MAX_EVENT_ALERTS = 20;

export interface EventAlert {
  id: string;
  at: Date;
  title: string;
  body: string;
  data: { type: string; audience: 'personal'; redirect_url: string };
}

export const planEventAlerts = (events: readonly DiningEventRow[], now: Date): EventAlert[] =>
  upcomingEventOccurrences(events, now)
    .flatMap((item): EventAlert[] => {
      const allDay = item.times.kind === 'all-day';
      const at = allDay
        ? centralDateTimeToInstant(item.date, ALL_DAY_ALERT_TIME)
        : new Date(item.startsAt - EVENT_ALERT_LEAD_MINUTES * 60_000);
      if (at.getTime() <= now.getTime()) return [];
      const place = item.event.location_text ? ` at ${item.event.location_text}` : '';
      return [
        {
          id: `${EVENT_ALERT_KIND}:${item.key}`,
          at,
          title: allDay
            ? `${item.event.title} is on today`
            : `${item.event.title} starts in ${EVENT_ALERT_LEAD_MINUTES} minutes`,
          body: allDay ? `All day${place}.` : `${formatEventTimes(item.times)}${place}.`,
          data: {
            type: EVENT_ALERT_KIND,
            audience: 'personal',
            redirect_url: `/event?key=${encodeURIComponent(item.key)}`,
          },
        },
      ];
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_EVENT_ALERTS);
