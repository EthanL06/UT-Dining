import { assertEquals } from 'jsr:@std/assert@1';
import { centralClock, favoriteAlertMessage, isAlertHour } from './favorite-alerts.ts';

Deno.test('one favorite names the dish, the hall and its meals', () => {
  assertEquals(
    favoriteAlertMessage([{ name: 'Chicken Tikka', location: 'J2 Dining', menus: ['Lunch'] }]),
    {
      title: "Chicken Tikka is on today's menu",
      body: "It's at J2 Dining for lunch.",
      redirect: '/location/J2%20Dining',
    },
  );
  assertEquals(
    favoriteAlertMessage([{ name: 'Pho', location: 'Kins Dining', menus: ['Dinner', 'Lunch'] }])
      ?.body,
    "It's at Kins Dining for dinner and lunch.",
  );
});

Deno.test('several favorites at one hall link to that hall', () => {
  const alert = favoriteAlertMessage([
    { name: 'Pho', location: 'Kins Dining', menus: [] },
    { name: 'Rice', location: 'Kins Dining', menus: [] },
    { name: 'Tofu', location: 'Kins Dining', menus: [] },
    { name: 'Tea', location: 'Kins Dining', menus: [] },
    { name: 'Soup', location: 'Kins Dining', menus: [] },
  ]);
  assertEquals(alert?.title, "5 of your favorites are on today's menu");
  assertEquals(alert?.body, 'Pho, Rice, Tofu and 2 more at Kins Dining.');
  assertEquals(alert?.redirect, '/location/Kins%20Dining');
});

Deno.test('favorites at several halls link to Favorites', () => {
  const alert = favoriteAlertMessage([
    { name: 'Pho', location: 'Kins Dining', menus: [] },
    { name: 'Burrito', location: 'J2 Dining', menus: [] },
    { name: 'Pizza', location: 'JCL Dining', menus: [] },
  ]);
  assertEquals(alert?.title, "3 of your favorites are on today's menus");
  assertEquals(alert?.body, 'Pho at Kins Dining, Burrito at J2 Dining and Pizza at JCL Dining.');
  assertEquals(alert?.redirect, '/favorites');
});

Deno.test('no matches means no alert', () => {
  assertEquals(favoriteAlertMessage([]), null);
});

Deno.test('the alert hour is 8 AM Central in winter and summer', () => {
  assertEquals(centralClock(new Date('2026-12-02T14:05:00Z')), { date: '2026-12-02', hour: 8 });
  assertEquals(isAlertHour(new Date('2026-12-02T13:05:00Z')), false);
  assertEquals(isAlertHour(new Date('2026-07-02T13:05:00Z')), true);
  assertEquals(isAlertHour(new Date('2026-07-02T14:05:00Z')), false);
  assertEquals(centralClock(new Date('2026-12-03T03:00:00Z')).date, '2026-12-02');
});
