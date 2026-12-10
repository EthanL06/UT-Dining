import { describe, expect, it } from 'vitest';
import { type Pages, planPlaces } from './plan.ts';
import type { PlaceSource } from './sources.ts';
import { UHD_HOURS_URL } from './uhd-hours.ts';
import { LUCKY_LAB_URL, parseLuckyLabHours, parseOsCafeHours } from './vendors.ts';

const luckyLabPage = `<div class="_101"><h4>Gates Dell<br/>Complex (GDC)</h4><a class="link-block-copy trim">2317 Speedway,<br/>Austin, TX</a><div class="locations-hours-campus"><div class="location-hours-heading">mon-fri</div><div class="trim">7:30am - 5pm<em>‍</em><br/></div></div></div>
<div class="_101"><h4>Jackson Geoscience<br/>Building (JGB)</h4><a class="link-block-copy trim">2305 Speedway,<br/>Austin, TX</a><div class="locations-hours-campus"><div class="locations-hours-campus"><div class="location-hours-heading">mon-thurs</div><div class="trim">8:30am - 5pm<br/></div></div><div class="location-hours-heading">fri</div><div class="trim">8:30am - 3pm<em>‍</em><br/></div></div></div>`;

const osPob = `<p><strong>Description:</strong> Full service café.</p>
<p>Hours of Operation August 24 &#8211; December 11<br />
Monday-Friday 7:30 am-2:00 pm</p>
<p>No Banh Mi station.</p>
<div class="os-menu-hours"><p><strong>Hours of Operation</strong></p><p>Monday-Thursday 7:30 am-6:00 pm</p><p>Friday 7:30 am-4:00 pm</p></div>`;

const osEer = `<div class="os-menu-hours"><p><strong>Hours of Operation:</strong> Beginning 8/24 <br />
        Monday-Thursday 7:30 am &#8211; 6:00 pm <br />  Friday 7:30 am-4:00 pm</p></div><p><strong>View Menus</strong></p>`;

const osClosed = `<p><strong>Description:</strong> Breakfast tacos.</p><p>Closed for the Summer. Re-open on August 24, 2026</p>`;

describe('Lucky Lab hours', () => {
  it('reads each campus location by building code', () => {
    const gdc = parseLuckyLabHours(luckyLabPage, 'GDC');
    expect('week' in gdc && gdc.week.friday).toEqual([{ open: 730, close: 1700 }]);
    const jgb = parseLuckyLabHours(luckyLabPage, 'JGB');
    expect('week' in jgb && jgb.week.thursday).toEqual([{ open: 830, close: 1700 }]);
    expect('week' in jgb && jgb.week.friday).toEqual([{ open: 830, close: 1500 }]);
    expect('week' in jgb && jgb.week.saturday).toEqual([]);
  });

  it('reports a building that is not on the page', () => {
    expect(parseLuckyLabHours(luckyLabPage, 'CMA')).toEqual({
      error: 'No CMA location on the page',
    });
  });
});

describe("O's Campus Café hours", () => {
  it('reads only the first hours block, so a dated semester schedule wins', () => {
    const pob = parseOsCafeHours(osPob);
    expect('week' in pob && pob.week.monday).toEqual([{ open: 730, close: 1400 }]);
    expect('week' in pob && pob.week.friday).toEqual([{ open: 730, close: 1400 }]);
  });

  it('reads lines split by line breaks', () => {
    const eer = parseOsCafeHours(osEer);
    expect('week' in eer && eer.week.thursday).toEqual([{ open: 730, close: 1800 }]);
    expect('week' in eer && eer.week.friday).toEqual([{ open: 730, close: 1600 }]);
    expect('week' in eer && eer.week.sunday).toEqual([]);
  });

  it('reports a page without hours', () => {
    expect(parseOsCafeHours(osClosed)).toEqual({ error: 'No hours on the page' });
  });
});

describe('vendor places in the plan', () => {
  const sources: PlaceSource[] = [
    {
      location: 'Lucky Lab Coffee — JGB',
      vendor: { kind: 'lucky-lab', url: LUCKY_LAB_URL, building: 'JGB' },
    },
    {
      location: "O's Campus Café — LBJ",
      vendor: { kind: 'os-cafe', url: 'https://www.oscampuscafe.com/locations/lbj/' },
    },
  ];
  const pages: Pages = new Map<string, string | Error>([
    [UHD_HOURS_URL, ''],
    [LUCKY_LAB_URL, luckyLabPage],
    ['https://www.oscampuscafe.com/locations/lbj/', osClosed],
  ]);
  const row = (id: string, name: string) => ({
    id,
    name,
    regular_service_hours: {},
    methods_of_payment: [],
  });

  it('syncs vendor hours and keeps a place whose page has none', () => {
    const plan = planPlaces({
      pages,
      sources,
      locations: [row('jgb', 'Lucky Lab Coffee — JGB'), row('lbj', 'O’s Campus Cafè — LBJ')],
      today: '2026-12-07',
    });
    const jgb = plan.updates.find((update) => update.id === 'jgb');
    expect(jgb?.regular_service_hours?.friday.timeRanges).toEqual([{ open: 830, close: 1500 }]);
    expect(plan.preview.find((place) => place.location === sources[0].location)?.from).toEqual([
      'Vendor weekly hours',
    ]);
    expect(plan.problems.map((problem) => `${problem.kind}: ${problem.detail}`)).toContain(
      "vendor: O's Campus Café — LBJ: No hours on the page",
    );
    expect(plan.updates.some((update) => update.id === 'lbj')).toBe(false);
    expect(plan.unchecked).toEqual(["O's Campus Café — LBJ"]);
  });
});
