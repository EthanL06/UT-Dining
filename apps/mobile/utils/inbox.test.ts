import { describe, expect, it } from 'vitest';
import { inboxDestination, mergeInbox } from './inbox';

describe('inboxDestination', () => {
  it('keeps Nearby Menus out of the inbox', () => {
    expect(inboxDestination({ type: 'nearby' })).toEqual({ kind: 'skip' });
  });

  it('files favorite alerts and meal reminders as personal', () => {
    expect(inboxDestination({ type: 'favorite', audience: 'personal' })).toEqual({
      kind: 'personal',
      personalKind: 'favorite',
    });
    expect(inboxDestination({ type: 'meal-reminder' })).toEqual({
      kind: 'personal',
      personalKind: 'meal-reminder',
    });
  });

  it('files a push sent to one phone as personal with its type', () => {
    expect(inboxDestination({ type: 'uuid-1', audience: 'personal' })).toEqual({
      kind: 'personal',
      personalKind: 'uuid-1',
    });
  });

  it('files everything else as shared', () => {
    expect(inboxDestination({ type: 'uuid-1' })).toEqual({ kind: 'shared' });
    expect(inboxDestination(undefined)).toEqual({ kind: 'shared' });
  });
});

describe('mergeInbox', () => {
  const shared = {
    id: 's1',
    title: 'J2 is closed',
    body: 'Back tomorrow.',
    redirect_url: null,
    type: 'uuid-1',
    sent_at: '2026-12-02T15:00:00.000Z',
    type_name: 'Location Update',
  };

  it('mixes personal and shared notifications, newest first', () => {
    const rows = mergeInbox(
      [shared],
      [
        {
          id: 'p1',
          title: 'Pho is on today’s menu',
          body: 'It’s at Kins Dining.',
          redirect_url: '/location/Kins%20Dining',
          kind: 'favorite',
          sent_at: '2026-12-02T16:00:00.000Z',
        },
        {
          id: 'p2',
          title: 'Lunch at J2 Dining in 30 minutes',
          body: 'You planned Pho.',
          redirect_url: '/meal-plan',
          kind: 'meal-reminder',
          sent_at: '2026-12-02T14:00:00.000Z',
        },
      ],
    );
    expect(rows.map((row) => [row.id, row.type_name])).toEqual([
      ['p1', 'Favorite Alert'],
      ['s1', 'Location Update'],
      ['p2', 'Meal Reminder'],
    ]);
  });

  it('names a push sent to one phone by its type and drops copies of shared ones', () => {
    const rows = mergeInbox(
      [shared],
      [
        { ...shared, id: 's1', title: 'x', body: 'x', kind: 'uuid-1', sent_at: shared.sent_at },
        {
          id: 'p3',
          title: 'Test',
          body: 'Only you',
          redirect_url: null,
          kind: 'uuid-1',
          sent_at: '2026-12-01T10:00:00.000Z',
        },
      ],
      { 'uuid-1': 'Location Update' },
    );
    expect(rows.map((row) => [row.id, row.type_name])).toEqual([
      ['s1', 'Location Update'],
      ['p3', 'Location Update'],
    ]);
  });
});
