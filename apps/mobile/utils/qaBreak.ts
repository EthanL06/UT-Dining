export const QA_BREAK_PARTS = {
  ratings: {
    title: 'Ratings',
    sections: ['menu-score', 'vote-button', 'meal-checkin-card'],
  },
  allergies: {
    title: 'Allergy Warnings',
    sections: ['allergy-warning', 'allergy-banner'],
  },
  nutrition: {
    title: 'Calories Card',
    sections: ['calories-card'],
  },
  toasts: {
    title: 'Toasts',
    sections: [
      'status-toast',
      'menu-freshness-toast',
      'tab-menu-freshness-toast',
      'countdown-toast',
      'report-sent-toast',
    ],
  },
  'home-extras': {
    title: 'Home Shortcuts and Chips',
    sections: ['home-quick-links', 'home-chips', 'home-nearest-prompt', 'home-refresh-drop'],
  },
  'meal-strip': {
    title: 'Meal Strip',
    sections: ['meal-strip'],
  },
  'report-link': {
    title: 'Report Wrong Info Link',
    sections: ['report-menu-footer'],
  },
  'whats-new': {
    title: "What's New Popup",
    sections: ['changelog-modal'],
  },
  background: {
    title: 'Widgets, Alerts and Quick Actions',
    sections: [
      'push-notifications',
      'nearby-alerts',
      'personal-notifications',
      'home-widgets',
      'quick-actions',
    ],
  },
  'extra-tables': {
    title: 'Notifications and About Download',
    sections: [],
  },
} as const satisfies Record<string, { title: string; sections: readonly string[] }>;

export type QaBreakPart = keyof typeof QA_BREAK_PARTS;

export const QA_BREAK_PART_IDS = Object.keys(QA_BREAK_PARTS) as QaBreakPart[];

export const isQaBreakPart = (value: string): value is QaBreakPart =>
  Object.hasOwn(QA_BREAK_PARTS, value);

export const parseQaBreakParts = (value: string | null | undefined): QaBreakPart[] =>
  [...new Set((value ?? '').split(',').map((part) => part.trim()))].filter(isQaBreakPart);

export const isSectionBroken = (parts: readonly QaBreakPart[], section: string) =>
  parts.some((part) => (QA_BREAK_PARTS[part].sections as readonly string[]).includes(section));
