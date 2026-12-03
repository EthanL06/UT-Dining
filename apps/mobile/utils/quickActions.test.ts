import { describe, expect, it } from 'vitest';
import { hallQuickActions, quickActionTarget } from './quickActions';

const hall = (
  name: string,
  extra: Partial<{ label: string; isDiningHall: boolean; hasMenus: boolean }> = {},
) => ({
  name,
  label: extra.label ?? name,
  isDiningHall: extra.isDiningHall ?? true,
  hasMenus: extra.hasMenus ?? true,
});

const favorite = (location: string, servedToday = false) => ({ location, servedToday });

describe('hallQuickActions', () => {
  it('has no hall actions without favorites', () => {
    expect(hallQuickActions([hall('J2 Dining')], [])).toEqual([]);
  });

  it('ranks halls by favorites served today, then by total favorites', () => {
    const actions = hallQuickActions(
      [hall('J2 Dining'), hall('JCL Dining'), hall('Kins Dining')],
      [
        favorite('J2 Dining'),
        favorite('J2 Dining'),
        favorite('J2 Dining'),
        favorite('JCL Dining'),
        favorite('Kins Dining', true),
      ],
    );
    expect(actions.map((action) => action.params.location)).toEqual(['Kins Dining', 'J2 Dining']);
    expect(actions.map((action) => action.subtitle)).toEqual(['1 favorite today', '3 favorites']);
  });

  it('keeps the listed order when counts tie', () => {
    const actions = hallQuickActions(
      [hall('JCL Dining'), hall('J2 Dining')],
      [favorite('J2 Dining'), favorite('JCL Dining')],
    );
    expect(actions.map((action) => action.params.location)).toEqual(['JCL Dining', 'J2 Dining']);
  });

  it('shows at most two halls', () => {
    const actions = hallQuickActions(
      [hall('A'), hall('B'), hall('C')],
      [favorite('A'), favorite('B'), favorite('C')],
    );
    expect(actions).toHaveLength(2);
  });

  it('skips places that are not dining halls with menus', () => {
    const actions = hallQuickActions(
      [hall('Cafe', { isDiningHall: false }), hall('Closed Hall', { hasMenus: false })],
      [favorite('Cafe'), favorite('Closed Hall')],
    );
    expect(actions).toEqual([]);
  });

  it('uses the display label as the title', () => {
    const [action] = hallQuickActions(
      [hall('Jester 2nd Floor Dining', { label: 'J2' })],
      [favorite('Jester 2nd Floor Dining', true), favorite('Jester 2nd Floor Dining', true)],
    );
    expect(action).toEqual({
      id: 'hall',
      title: 'J2',
      subtitle: '2 favorites today',
      icon: 'symbol:fork.knife',
      params: { location: 'Jester 2nd Floor Dining' },
    });
  });
});

describe('quickActionTarget', () => {
  it('opens the static tabs', () => {
    expect(quickActionTarget({ id: 'map' })).toEqual({ kind: 'map' });
    expect(quickActionTarget({ id: 'favorites', params: null })).toEqual({ kind: 'favorites' });
  });

  it('opens a hall menu', () => {
    expect(quickActionTarget({ id: 'hall', params: { location: 'J2 Dining' } })).toEqual({
      kind: 'hall',
      location: 'J2 Dining',
    });
  });

  it('ignores unknown or broken actions', () => {
    expect(quickActionTarget({ id: 'search' })).toBeNull();
    expect(quickActionTarget({ id: 'hall', params: {} })).toBeNull();
    expect(quickActionTarget({ id: 'hall', params: { location: '' } })).toBeNull();
  });
});
