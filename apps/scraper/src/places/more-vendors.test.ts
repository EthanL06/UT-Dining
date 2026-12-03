import { describe, expect, it } from 'vitest';
import { parseDaySpec } from './pages.ts';
import { buildSchedule } from './schedule.ts';
import {
  parseAttHotelHours,
  parseOpenSentenceHours,
  parseRecSportsHours,
  parseWendysHours,
} from './vendors.ts';

const attPage = `<section class="module gallery-module"><div class="content-wrapper side-padding col-6"><figure><div class="img-wrapper"><img src="/assets/images/logos/Gabriels-Logo.png" alt></div></figure>
<p>Enjoy chef-driven food.</p>
<p dir="ltr">Sunday - Thursday: 11 a.m. - 11 p.m.<br>Friday and Saturday: 11 a.m. - 12 a.m.<br></p></div></section>
<section><div class="content-wrapper side-padding"><figure class="col-3"><div class="img-wrapper"><img src="/assets/images/logos/One-Twenty-5-Logo.png" alt></div></figure>
<p>Grab-and-go staples.</p><p>Daily: 6:30 a.m. - 1 p.m.<br></p></div></section>
<section><div class="content-wrapper side-padding col-6"><figure><div class="img-wrapper"><img src="/assets/images/logos/Carillon-Logo-Black.png" alt></div></figure>
<p dir="ltr">Monday - Friday: 6:30 - 10 a.m.<br>Saturday and Sunday: 7 - 11 a.m.<br><a href="/menu.pdf">Click to view BREAKFAST menu</a></p>
<p dir="ltr">Monday - Friday: 11:30 a.m. - 1:30 p.m.<br></p>
<p dir="ltr">Tuesday - Saturday: 5 - 10 p.m.<br></p></div></section>
<section><h2>Thanksgiving Brunch at The Carillon</h2><p>Thursday, November 26, 2026 | 10:30 am - 2:30 pm</p></section>`;

const wendysPage = `<span class="c-location-hours-today js-location-hours" data-days='[{"day":"MONDAY","intervals":null}]'></span>
<div class="c-location-hours-details-wrapper js-location-hours" data-days='[{"day":"MONDAY","intervals":[{"end":400,"start":1000}]},{"day":"TUESDAY","intervals":[{"end":2200,"start":1000}]},{"day":"WEDNESDAY","intervals":null},{"day":"THURSDAY","intervals":null},{"day":"FRIDAY","intervals":null},{"day":"SATURDAY","intervals":[{"end":0,"start":1000}]},{"day":"SUNDAY","intervals":[{"end":200,"start":1100}]}]'></div>`;

const recPage = `<h4>Shake Smart</h4><table summary="Fall term hours for Shake Smart"><thead><tr><th>Aug. 24-Dec. 7</th><th>Hours</th></tr></thead>
<tbody><tr><td>Monday-Thursday</td><td>7am-10pm</td></tr><tr><td>Friday</td><td>7am-8pm</td></tr><tr><td>Saturday</td><td>10am-8pm</td></tr><tr><td>Sunday</td><td>11am-8pm</td></tr></tbody></table>
<table summary="Fall term hours for UFCU"><tbody><tr><td>Monday-Friday</td><td>9am-5pm</td></tr></tbody></table>`;

const oaksPage = `<nav><a>Open Monday</a></nav><main><p>The café is open <strong>Monday through Friday, 7:30 a.m. – 2:00 p.m.</strong>, and accepts credit cards only.</p></main>`;
const commonsPage = `<p>Commons Café is open Monday thru Friday from 7:30am-2:00pm. Catering is available.</p>`;

describe('day specs', () => {
  it('reads Daily, thru and ranges that wrap past Sunday', () => {
    expect(parseDaySpec('Daily')).toHaveLength(7);
    expect(parseDaySpec('Monday thru Friday')).toEqual([
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
    ]);
    expect(parseDaySpec('Sunday - Thursday')).toEqual([
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
    ]);
  });
});

describe('AT&T Hotel hours', () => {
  it('reads each restaurant by its logo', () => {
    const gabriels = parseAttHotelHours(attPage, 'Gabriels');
    expect('week' in gabriels && gabriels.week.sunday).toEqual([{ open: 1100, close: 2300 }]);
    expect('week' in gabriels && gabriels.week.saturday).toEqual([{ open: 1100, close: 2359 }]);
    const cafe = parseAttHotelHours(attPage, 'One-Twenty-5');
    expect('week' in cafe && cafe.week.wednesday).toEqual([{ open: 630, close: 1300 }]);
  });

  it('combines breakfast, lunch and dinner and ignores one-off events', () => {
    const carillon = parseAttHotelHours(attPage, 'Carillon');
    expect('week' in carillon && carillon.week.tuesday).toEqual([
      { open: 630, close: 1000 },
      { open: 1130, close: 1330 },
      { open: 1700, close: 2200 },
    ]);
    expect('week' in carillon && carillon.week.thursday).toHaveLength(3);
    expect('week' in carillon && carillon.week.sunday).toEqual([{ open: 700, close: 1100 }]);
  });

  it('reports a missing section', () => {
    expect(parseAttHotelHours(attPage, 'Moontower')).toEqual({
      error: 'No Moontower section on the page',
    });
  });
});

describe("Wendy's hours", () => {
  it('splits hours past midnight onto the next day', () => {
    const result = parseWendysHours(wendysPage);
    if (!('week' in result)) throw new Error(result.error);
    expect(result.week.monday).toEqual([
      { open: 0, close: 200 },
      { open: 1000, close: 2359 },
    ]);
    expect(result.week.tuesday).toEqual([
      { open: 0, close: 400 },
      { open: 1000, close: 2200 },
    ]);
    expect(result.week.wednesday).toEqual([]);
    expect(result.week.saturday).toEqual([{ open: 1000, close: 2359 }]);
  });

  it('reports a page without hours', () => {
    expect(parseWendysHours('<p>Closed</p>')).toEqual({ error: 'No hours on the page' });
  });
});

describe('RecSports vendor hours', () => {
  it('reads the table for the named vendor', () => {
    const result = parseRecSportsHours(recPage, 'Shake Smart');
    expect('week' in result && result.week.thursday).toEqual([{ open: 700, close: 2200 }]);
    expect('week' in result && result.week.sunday).toEqual([{ open: 1100, close: 2000 }]);
  });
});

describe('hours written in a sentence', () => {
  it('reads Under the Oaks and Commons', () => {
    for (const page of [oaksPage, commonsPage]) {
      const result = parseOpenSentenceHours(page);
      expect('week' in result && result.week.friday).toEqual([{ open: 730, close: 1400 }]);
      expect('week' in result && result.week.saturday).toEqual([]);
    }
  });

  it('reports a page without the sentence', () => {
    expect('error' in parseOpenSentenceHours('<p>Closed for a private event.</p>')).toBe(true);
  });
});

describe('vendors that stay open on breaks', () => {
  const periods = [
    {
      title: 'Winter Break (12/21/26 - 01/03/27)',
      start: '2026-12-21',
      end: '2027-01-03',
      rows: new Map(),
    },
  ];
  const week = {
    sunday: [{ open: 900, close: 1700 }],
    monday: [{ open: 900, close: 1700 }],
    tuesday: [{ open: 900, close: 1700 }],
    wednesday: [{ open: 900, close: 1700 }],
    thursday: [{ open: 900, close: 1700 }],
    friday: [{ open: 900, close: 1700 }],
    saturday: [{ open: 900, close: 1700 }],
  };

  it('keeps weekly hours through a UT break only when asked', () => {
    const base = { current: null, today: '2026-12-21', periods, truckWeek: week };
    expect(buildSchedule(base).hours.monday.isClosed).toBe(true);
    expect(buildSchedule({ ...base, openOnBreaks: true }).hours.monday.isClosed).toBe(false);
  });
});
