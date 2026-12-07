export type OnboardingScreenKey = 'home' | 'menu' | 'map' | 'food' | 'notifications';

export type OnboardingAction =
  | 'continue'
  | 'allergies'
  | 'notifications'
  | 'location'
  | 'nearby'
  | 'favoriteAlerts'
  | 'finish';

export type SpotlightRect = { x: number; y: number; width: number; height: number; radius: number };

export type OnboardingBanner = { title: string; body: string };

export type OnboardingStep = {
  id: string;
  title: string;
  body: string;
  screen: OnboardingScreenKey;
  shift: number;
  spotlight: SpotlightRect | null;
  dim: number;
  action: OnboardingAction;
  primary: string;
  banner: OnboardingBanner | null;
};

export const SCREENSHOT_WIDTH = 390;
export const SCREENSHOT_ASPECT = 2622 / 1206;

const rect = (x: number, y: number, width: number, height: number, radius: number) => ({
  x,
  y,
  width,
  height,
  radius,
});

export const ONBOARDING_FLOW: OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to UT Dining',
    body: 'Menus, hours and every place to eat at UT.',
    screen: 'home',
    shift: 0,
    spotlight: null,
    dim: 0.3,
    action: 'continue',
    primary: 'Continue',
    banner: null,
  },
  {
    id: 'menus',
    title: 'Know what’s on the menu',
    body: 'See what every dining hall is serving this week, with calories and allergens.',
    screen: 'menu',
    shift: 0,
    spotlight: rect(12, 421, 366, 124, 26),
    dim: 0.45,
    action: 'continue',
    primary: 'Continue',
    banner: null,
  },
  {
    id: 'map',
    title: 'Find food near you',
    body: 'Every place to eat on campus, with hours and walking times.',
    screen: 'map',
    shift: 0,
    spotlight: rect(105, 130, 160, 140, 70),
    dim: 0.45,
    action: 'continue',
    primary: 'Continue',
    banner: null,
  },
  {
    id: 'favorites',
    title: 'Save what you love',
    body: 'Press and hold any dish to favorite it or add it to your meal plan.',
    screen: 'food',
    shift: -300,
    spotlight: rect(12, 452, 366, 58, 29),
    dim: 0.45,
    action: 'continue',
    primary: 'Continue',
    banner: null,
  },
  {
    id: 'allergies',
    title: 'Avoiding any foods?',
    body: 'We’ll flag dishes that contain them.',
    screen: 'menu',
    shift: 0,
    spotlight: rect(12, 421, 366, 124, 26),
    dim: 0.45,
    action: 'allergies',
    primary: 'Save',
    banner: null,
  },
  {
    id: 'notifications',
    title: 'Know when a hall closes',
    body: 'We’ll also tell you when something new is on the menu.',
    screen: 'notifications',
    shift: 0,
    spotlight: rect(10, 388, 370, 94, 22),
    dim: 0.45,
    action: 'notifications',
    primary: 'Turn On',
    banner: {
      title: 'J2 Temporarily Closed',
      body: 'J2 is temporarily closed. Check other spots open nearby.',
    },
  },
  {
    id: 'location',
    title: 'See what’s closest first',
    body: 'We’ll sort open places by distance. Your location never leaves your phone.',
    screen: 'home',
    shift: 0,
    spotlight: rect(12, 312, 366, 230, 26),
    dim: 0.45,
    action: 'location',
    primary: 'Turn On',
    banner: null,
  },
  {
    id: 'nearby',
    title: 'See the menu when you walk in',
    body: 'Choose Always to see the menu as you arrive. Your location never leaves your phone.',
    screen: 'map',
    shift: 0,
    spotlight: rect(10, 410, 370, 52, 18),
    dim: 0.45,
    action: 'nearby',
    primary: 'Turn On',
    banner: {
      title: 'You’re near J2 Dining',
      body: 'Lunch is being served until 02:00 PM. Tap to see the menu.',
    },
  },
  {
    id: 'favorite-alerts',
    title: 'Know when a favorite is served',
    body: 'Get a morning heads-up when a favorite is on the menu. Your name is never shared.',
    screen: 'notifications',
    shift: 0,
    spotlight: rect(10, 388, 370, 94, 22),
    dim: 0.45,
    action: 'favoriteAlerts',
    primary: 'Turn On',
    banner: {
      title: 'Chicken Tikka is on today’s menu',
      body: 'It’s at J2 Dining for lunch.',
    },
  },
  {
    id: 'complete',
    title: 'You’re all set',
    body: 'Time to find your next meal.',
    screen: 'home',
    shift: 0,
    spotlight: null,
    dim: 0,
    action: 'finish',
    primary: 'Start Exploring',
    banner: null,
  },
];

export const ONBOARDING_SCREENS: OnboardingScreenKey[] = [
  'home',
  'menu',
  'map',
  'food',
  'notifications',
];

export const clampStep = (step: number) =>
  Math.max(0, Math.min(ONBOARDING_FLOW.length - 1, Math.floor(step)));

export const hasDecline = (step: OnboardingStep) =>
  step.action === 'allergies' ||
  step.action === 'notifications' ||
  step.action === 'location' ||
  step.action === 'nearby' ||
  step.action === 'favoriteAlerts';

export const nextOnboardingStep = (
  current: number,
  options: { locationGranted: boolean; favoriteAlertsAvailable?: boolean },
) => {
  const skipped = (index: number) => {
    const action = ONBOARDING_FLOW[index]?.action;
    if (action === 'location') return options.locationGranted;
    if (action === 'favoriteAlerts') return options.favoriteAlertsAvailable === false;
    return false;
  };
  let next = clampStep(current + 1);
  while (skipped(next) && next < ONBOARDING_FLOW.length - 1) {
    next = clampStep(next + 1);
  }
  return next;
};

export type OnboardingFrame = {
  shift: number;
  spotlight: SpotlightRect;
  dim: number;
};

const SPOTLIGHT_GAP = 16;

export const onboardingFrame = (
  step: OnboardingStep,
  screen: { width: number; height: number },
  sheetHeight: number,
): OnboardingFrame => {
  const scale = screen.width / SCREENSHOT_WIDTH;
  const baseShift = step.shift * scale;
  if (!step.spotlight) {
    return {
      shift: baseShift,
      spotlight: { x: screen.width / 2, y: screen.height / 2, width: 0, height: 0, radius: 0 },
      dim: step.dim,
    };
  }
  const spot = step.spotlight;
  const top = spot.y * scale;
  const bottom = (spot.y + spot.height) * scale;
  const limit = screen.height - sheetHeight - SPOTLIGHT_GAP;
  const lift = Math.min(0, limit - bottom);
  const shift = baseShift + lift;
  return {
    shift,
    spotlight: {
      x: spot.x * scale,
      y: top + lift,
      width: spot.width * scale,
      height: spot.height * scale,
      radius: spot.radius * scale,
    },
    dim: step.dim,
  };
};
