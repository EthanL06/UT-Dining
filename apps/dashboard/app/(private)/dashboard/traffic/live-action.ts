'use server';

import type { LiveReport } from '@ut-dining/core';
import { createClient } from '@/lib/supabase/server';

export async function fetchLiveTraffic(): Promise<LiveReport | null> {
  const supabase = await createClient();
  const { data } = await supabase.functions.invoke<LiveReport>('admin-tools', {
    body: { action: 'live' },
  });
  return data ?? null;
}
