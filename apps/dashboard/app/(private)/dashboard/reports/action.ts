'use server';

import type { ReportStatus } from '@ut-dining/core';
import { revalidatePath } from 'next/cache';
import { log } from '@/lib/log';
import { createClient } from '@/lib/supabase/server';

type ActionResult = { success: true } | { success: false; message: string };

export async function setReportsStatus(ids: number[], status: ReportStatus): Promise<ActionResult> {
  if (ids.length === 0) return { success: true };
  const supabase = await createClient();
  const { error } = await supabase
    .from('data_reports')
    .update({ status, resolved_at: status === 'open' ? null : new Date().toISOString() })
    .in('id', ids);
  if (error) {
    log.error('Error updating reports:', error);
    return { success: false, message: error.message };
  }
  revalidatePath('/dashboard/reports');
  return { success: true };
}
