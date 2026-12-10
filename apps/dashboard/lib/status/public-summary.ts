import { PUBLIC_STATUS_LABELS } from '@ut-dining/core';
import { createAnonClient } from '@/lib/supabase/anon';
import { describeTodayMenus, todayMenusNote } from './menu-copy';
import type { Health } from './menu-health';
import { worstHealth } from './menu-health';
import { getMenuStatus, type MenuStatus } from './menu-status';
import { describePlaceHours, getPlaceHoursCheck } from './place-hours';
import { probeSupabase, probeWebsite } from './probes';
import { getLatestWorkflowRun, SCRAPER_WORKFLOW } from './workflows';

const WEBSITE_URL = process.env.STATUS_WEBSITE_URL ?? 'https://utdining.app';

export const STATUS_LABEL: Record<Health, string> = PUBLIC_STATUS_LABELS;

export interface PublicComponent {
  id: 'menus' | 'places' | 'app' | 'website';
  name: string;
  description: string;
  note?: string | null;
  health: Health;
}

export interface PublicSummary {
  overall: Health;
  components: PublicComponent[];
  menus: MenuStatus;
  checkedAt: string;
}

const describeMenus = (menus: MenuStatus) => {
  if (!menus.ok) return "We couldn't check menus just now.";
  if (menus.freshnessDetail) return menus.freshnessDetail;
  return describeTodayMenus(menus.todayHealth);
};

export const getPublicSummary = async (): Promise<PublicSummary> => {
  const scraper = await getLatestWorkflowRun(SCRAPER_WORKFLOW, 'Scraper');
  const supabase = createAnonClient();
  const [menus, placeCheck, backend, website] = await Promise.all([
    getMenuStatus(supabase, scraper.startedAt ? scraper : null, 'dining-halls'),
    getPlaceHoursCheck(supabase),
    probeSupabase(),
    probeWebsite(WEBSITE_URL),
  ]);
  const places = describePlaceHours(placeCheck, Date.now());

  const menuHealth: Health = menus.ok
    ? menus.freshness
    : backend.health === 'operational'
      ? 'unknown'
      : 'outage';

  const components: PublicComponent[] = [
    {
      id: 'menus',
      name: 'Menus',
      description: describeMenus(menus),
      note: menus.ok && !menus.freshnessDetail ? todayMenusNote(menus.todayHealth) : null,
      health: menuHealth,
    },
    {
      id: 'places',
      name: 'Place Hours',
      description: places.description,
      health: places.health,
    },
    {
      id: 'app',
      name: 'App',
      description:
        backend.health === 'operational'
          ? 'Menus, hours and favorites are loading normally.'
          : 'The app might not show the latest menus or hours.',
      health: backend.health,
    },
    {
      id: 'website',
      name: 'Website',
      description:
        website.health === 'operational'
          ? 'utdining.app is loading normally.'
          : "utdining.app isn't loading right now.",
      health: website.health,
    },
  ];

  return {
    overall: worstHealth(components.map((component) => component.health)),
    components,
    menus,
    checkedAt: new Date().toISOString(),
  };
};
