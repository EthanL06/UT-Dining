import { describe, expect, it } from 'vitest';
import {
  clampStep,
  hasDecline,
  nextOnboardingStep,
  ONBOARDING_FLOW,
  ONBOARDING_SCREENS,
  onboardingFrame,
} from './onboardingSteps';

const iphone = { width: 390, height: 844 };
const SHEET = 205;

const stepById = (id: string) => {
  const step = ONBOARDING_FLOW.find((candidate) => candidate.id === id);
  if (!step) throw new Error(`missing step ${id}`);
  return step;
};

describe('ONBOARDING_FLOW', () => {
  it('starts with the welcome and ends with the finish step', () => {
    expect(ONBOARDING_FLOW[0]?.id).toBe('welcome');
    expect(ONBOARDING_FLOW.at(-1)?.action).toBe('finish');
  });

  it('asks about allergies right after showing how to save dishes', () => {
    const favorites = ONBOARDING_FLOW.findIndex((step) => step.id === 'favorites');
    expect(ONBOARDING_FLOW[favorites + 1]?.action).toBe('allergies');
  });

  it('no longer asks what brings people here or how they heard about the app', () => {
    const ids = ONBOARDING_FLOW.map((step) => step.id);
    expect(ids).not.toContain('data_collection');
    expect(ids).not.toContain('referral_source');
  });

  it('asks for notifications, location, Nearby Menus, then Favorite Alerts, each with Not Now', () => {
    const notifications = ONBOARDING_FLOW.findIndex((step) => step.action === 'notifications');
    const location = ONBOARDING_FLOW.findIndex((step) => step.action === 'location');
    const nearby = ONBOARDING_FLOW.findIndex((step) => step.action === 'nearby');
    const favorites = ONBOARDING_FLOW.findIndex((step) => step.action === 'favoriteAlerts');
    expect(notifications).toBeGreaterThan(0);
    expect(location).toBe(notifications + 1);
    expect(nearby).toBe(location + 1);
    expect(favorites).toBe(nearby + 1);
    expect(ONBOARDING_FLOW.filter(hasDecline).map((step) => step.id)).toEqual([
      'allergies',
      'notifications',
      'location',
      'nearby',
      'favorite-alerts',
    ]);
  });

  it('skips the location step when location is already on', () => {
    const location = ONBOARDING_FLOW.findIndex((step) => step.action === 'location');
    expect(nextOnboardingStep(location - 1, { locationGranted: false })).toBe(location);
    expect(nextOnboardingStep(location - 1, { locationGranted: true })).toBe(location + 1);
    expect(nextOnboardingStep(0, { locationGranted: true })).toBe(1);
    expect(nextOnboardingStep(ONBOARDING_FLOW.length - 1, { locationGranted: false })).toBe(
      ONBOARDING_FLOW.length - 1,
    );
  });

  it('skips the Favorite Alerts step when the feature is switched off', () => {
    const favoriteStep = ONBOARDING_FLOW.findIndex((step) => step.action === 'favoriteAlerts');
    expect(
      nextOnboardingStep(favoriteStep - 1, {
        locationGranted: false,
        favoriteAlertsAvailable: false,
      }),
    ).toBe(favoriteStep + 1);
    expect(
      nextOnboardingStep(favoriteStep - 1, {
        locationGranted: false,
        favoriteAlertsAvailable: true,
      }),
    ).toBe(favoriteStep);
  });

  it('keeps every title short enough for one line and every body to two', () => {
    for (const step of ONBOARDING_FLOW) {
      expect(step.title.length).toBeLessThanOrEqual(30);
      expect(step.body.length).toBeLessThanOrEqual(90);
      expect(step.body).not.toMatch(/—|->|→/);
    }
  });

  it('only uses screenshots that exist', () => {
    for (const step of ONBOARDING_FLOW) expect(ONBOARDING_SCREENS).toContain(step.screen);
  });
});

describe('clampStep', () => {
  it('keeps a saved step from the old, longer flow inside the new one', () => {
    expect(clampStep(12)).toBe(ONBOARDING_FLOW.length - 1);
    expect(clampStep(-1)).toBe(0);
    expect(clampStep(2.6)).toBe(2);
  });
});

describe('onboardingFrame', () => {
  it('dims the whole screen with no hole when a step has no spotlight', () => {
    const frame = onboardingFrame(stepById('welcome'), iphone, SHEET);
    expect(frame.spotlight.width).toBe(0);
    expect(frame.spotlight.height).toBe(0);
    expect(frame.dim).toBe(0.3);
    expect(frame.shift).toBe(0);
  });

  it('places the spotlight where it was measured on a 390 pt wide phone', () => {
    const frame = onboardingFrame(stepById('menus'), iphone, SHEET);
    expect(frame.spotlight).toEqual({ x: 12, y: 421, width: 366, height: 124, radius: 26 });
    expect(frame.shift).toBe(0);
  });

  it('scales the spotlight with the screen width', () => {
    const frame = onboardingFrame(stepById('menus'), { width: 430, height: 932 }, SHEET);
    expect(frame.spotlight.x).toBeCloseTo((12 * 430) / 390);
    expect(frame.spotlight.width).toBeCloseTo((366 * 430) / 390);
  });

  it('keeps the base shift of the food screen', () => {
    const frame = onboardingFrame(stepById('favorites'), iphone, SHEET);
    expect(frame.shift).toBe(-300);
    expect(frame.spotlight.y).toBe(452);
  });

  it('lifts the screenshot so the spotlight stays above the sheet on a short phone', () => {
    const small = { width: 375, height: 667 };
    const frame = onboardingFrame(stepById('menus'), small, SHEET);
    const bottom = frame.spotlight.y + frame.spotlight.height;
    expect(bottom).toBeLessThanOrEqual(small.height - SHEET - 16 + 0.001);
    expect(frame.shift).toBeLessThan(0);
  });
});
