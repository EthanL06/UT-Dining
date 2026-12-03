import { describe, expect, it } from 'vitest';
import { LOCATIONS, shortMenuUrl } from './config.ts';
import type { HttpClient } from './http.ts';
import { scrape } from './scrape.ts';

const BASE = 'https://hf-foodpro.austin.utexas.edu/foodpro/';
const DATE = '2026-12-02';
const [j2, jcl] = LOCATIONS;

const mealLink = (meal: string, number: string) =>
  `${BASE}longmenu.aspx?locationNum=${number}&dtdate=12%2f2%2f2026&mealName=${meal}`;

const shortMenu = (meals: string[], number: string) =>
  meals
    .map(
      (meal) =>
        `<div class="shortmenumeals">${meal}</div><a href="longmenu.aspx?locationNum=${number}&dtdate=12%2f2%2f2026&mealName=${meal}">Nutritive Analysis</a>`,
    )
    .join('');

const noData = '<div class="shortmenuinstructs">No Data Available</div>';

const labelLink = (recipe: string) => `${BASE}label.aspx?RecNumAndPort=${recipe}`;

const row = (name: string, recipe: string, icons: string[] = []) => `
  <tr><td><table><tr>
    <td><div class='longmenucoldispname'><a href='label.aspx?RecNumAndPort=${recipe}' target=_top>${name}</a></div></td>
    <td>${icons.map((icon) => `<img src="LegendImages/${icon}.png" alt="${icon} Icon">`).join('')}</td>
  </tr></table></td></tr>`;

const category = (name: string) =>
  `<tr><td><div class='longmenucolmenucat'>-- ${name} --</div></td></tr>`;

const mealPage = (meal: string, rows: string) => `
  <table><tr><td class="longmenugridheader">
    <a name="${meal}"><div class="longmenugridheader">${meal}&nbsp;Menu for Wednesday, December 2, 2026</div></a>
  </td></tr>${rows}</table>`;

const label = (calories: number, allergens = '') => `
  <div class="nutfactsservsize">Serving Size</div><div class="nutfactsservsize">1 each</div>
  <span class="nutfactscaloriesval">${calories}</span>
  <div class="nutfactstopnutrient">Protein&nbsp;8g</div>
  <span class="labelallergensvalue">${allergens}</span>`;

const fakeHttp = (pages: Record<string, string | Error>) => {
  const requests: string[] = [];
  const http: HttpClient = {
    get: async (url) => {
      requests.push(url);
      const page = pages[url];
      if (page instanceof Error) throw page;
      if (page === undefined) throw new Error(`HTTP 404 for ${url}`);
      return page;
    },
    stats: { requests: 0, retries: 0, bytes: 0 },
  };
  return { http, requests };
};

const j2Pages = (): Record<string, string | Error> => ({
  [shortMenuUrl(j2, DATE)]: shortMenu(['Breakfast', 'Lunch'], j2.number),
  [mealLink('Breakfast', j2.number)]: mealPage(
    'Breakfast',
    category('Grill') + row('Pancakes', '100*1', ['Veggie']),
  ),
  [mealLink('Lunch', j2.number)]: mealPage(
    'Lunch',
    category('Comfort') +
      row('Mac and Cheese', '200*1', ['Veggie']) +
      row('Mac and Cheese', '201*1', ['Vegan']) +
      row('Pancakes', '100*1', ['Veggie']),
  ),
  [labelLink('100*1')]: label(350, 'Wheat, Milk'),
  [labelLink('200*1')]: label(500, 'Milk'),
  [labelLink('201*1')]: label(420),
});

describe('scrape', () => {
  it('builds each meal with its foods, nutrition and allergens', async () => {
    const { http } = fakeHttp(j2Pages());
    const result = await scrape(http, [DATE], [j2]);

    expect(result.failures).toEqual([]);
    expect(result.problems).toEqual([]);
    expect(result.days).toHaveLength(1);
    const [day] = result.days;
    expect(day).toMatchObject({ locationName: 'J2 Dining', date: DATE, complete: true });
    expect(day.menus.map((menu) => menu.type)).toEqual(['Breakfast', 'Lunch']);
    const [pancakes] = day.menus[0].menuCategories[0].foods;
    expect(pancakes.name).toBe('Pancakes');
    expect(pancakes.nutrition.calories).toBe(350);
    expect(pancakes.allergens).toMatchObject({ wheat: true, milk: true, vegan: false });
  });

  it('merges two recipes with one name into one food', async () => {
    const { http } = fakeHttp(j2Pages());
    const [day] = (await scrape(http, [DATE], [j2])).days;
    const lunch = day.menus[1].menuCategories[0].foods;

    expect(lunch.map((food) => food.name)).toEqual(['Mac and Cheese', 'Pancakes']);
    const [mac] = lunch;
    expect(mac.nutrition.calories).toBe(500);
    expect(mac.allergens.milk).toBe(true);
    expect(mac.allergens.vegan).toBe(false);
  });

  it('fetches each nutrition label once even when a dish is in two meals', async () => {
    const { http, requests } = fakeHttp(j2Pages());
    const result = await scrape(http, [DATE], [j2]);

    expect(result.labels).toBe(3);
    expect(requests.filter((url) => url === labelLink('100*1'))).toHaveLength(1);
  });

  it('counts a day UT has not posted without calling it a problem', async () => {
    const { http } = fakeHttp({ [shortMenuUrl(jcl, DATE)]: noData });
    const result = await scrape(http, [DATE], [jcl]);

    expect(result.notPosted).toBe(1);
    expect(result.problems).toEqual([]);
    expect(result.days).toEqual([
      { locationName: 'JCL Dining', date: DATE, menus: [], complete: true },
    ]);
  });

  it('reports an unreachable location page and leaves that day out', async () => {
    const { http } = fakeHttp({
      ...j2Pages(),
      [shortMenuUrl(jcl, DATE)]: new Error('The operation was aborted due to timeout'),
    });
    const result = await scrape(http, [DATE], [j2, jcl]);

    expect(result.days.map((day) => day.locationName)).toEqual(['J2 Dining']);
    expect(result.failures).toEqual([
      {
        locationName: 'JCL Dining',
        date: DATE,
        stage: 'location',
        url: shortMenuUrl(jcl, DATE),
        error: 'The operation was aborted due to timeout',
      },
    ]);
    expect(result.problems.map((problem) => problem.kind)).toEqual(['unreachable']);
  });

  it('keeps the meals that loaded and marks the day incomplete when one fails', async () => {
    const { http } = fakeHttp({
      ...j2Pages(),
      [mealLink('Lunch', j2.number)]: new Error('HTTP 500 for lunch'),
    });
    const result = await scrape(http, [DATE], [j2]);

    const [day] = result.days;
    expect(day.complete).toBe(false);
    expect(day.menus.map((menu) => menu.type)).toEqual(['Breakfast']);
    expect(result.failures.map((failure) => failure.stage)).toEqual(['menu']);
  });

  it('flags a location page it cannot read as a layout problem', async () => {
    const { http } = fakeHttp({
      [shortMenuUrl(jcl, DATE)]: '<html><body>Maintenance</body></html>',
    });
    const result = await scrape(http, [DATE], [jcl]);

    expect(result.problems).toMatchObject([{ kind: 'layout', locationName: 'JCL Dining' }]);
    expect(result.notPosted).toBe(0);
  });

  it('flags a meal page with no items as a layout problem and marks the day incomplete', async () => {
    const { http } = fakeHttp({
      [shortMenuUrl(jcl, DATE)]: shortMenu(['Dinner'], jcl.number),
      [mealLink('Dinner', jcl.number)]: '<html><body>Something else</body></html>',
    });
    const result = await scrape(http, [DATE], [jcl]);

    expect(result.days[0]).toMatchObject({ menus: [], complete: false });
    expect(result.problems).toMatchObject([
      { kind: 'layout', url: mealLink('Dinner', jcl.number) },
    ]);
  });

  it('collects allergen names and icons it does not know', async () => {
    const { http } = fakeHttp({
      [shortMenuUrl(jcl, DATE)]: shortMenu(['Dinner'], jcl.number),
      [mealLink('Dinner', jcl.number)]: mealPage(
        'Dinner',
        category('Grill') + row('Burger', '300*1', ['Beef', 'Sparkle']),
      ),
      [labelLink('300*1')]: label(700, 'Beef, Lupin'),
    });
    const result = await scrape(http, [DATE], [jcl]);

    expect([...result.unrecognizedAllergens]).toEqual(['Lupin']);
    expect([...result.unknownIcons]).toEqual(['Sparkle.png']);
  });

  it('scrapes every location for every date', async () => {
    const { http, requests } = fakeHttp({});
    const result = await scrape(http, ['2026-12-02', '2026-12-03'], [j2, jcl]);

    expect(requests.sort()).toEqual(
      [
        shortMenuUrl(j2, '2026-12-02'),
        shortMenuUrl(jcl, '2026-12-02'),
        shortMenuUrl(j2, '2026-12-03'),
        shortMenuUrl(jcl, '2026-12-03'),
      ].sort(),
    );
    expect(result.failures).toHaveLength(4);
  });
});
