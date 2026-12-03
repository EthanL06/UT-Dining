'use server';

import { assertMealTimes, assertServiceHours } from '@ut-dining/core';
import type { Json } from '@ut-dining/supabase';
import { log } from '@/lib/log';
import { createAdminClient } from '@/lib/supabase/server';
import type { Location } from '@/types/location';

const checkSchedule = (location: Location) => {
  assertServiceHours(location.regular_service_hours);
  assertMealTimes(location.meal_times ?? []);
};

export async function addLocation(location: Location) {
  checkSchedule(location);
  const supabase = await createAdminClient();

  const { data, error } = await supabase
    .from('location')
    .insert({
      name: location.name,
      colloquial_name: location.colloquial_name,
      address: location.address,
      description: location.description,
      regular_service_hours: location.regular_service_hours as unknown as NonNullable<Json>,
      methods_of_payment: location.methods_of_payment,
      meal_times: location.meal_times as unknown as Json[],
      apple_maps_link: location.apple_maps_link,
      google_maps_link: location.google_maps_link,
      image: location.image,
      latitude: location.latitude,
      longitude: location.longitude,
      type_id: location.type_id,
      force_close: location.force_close || false,
      has_menus: location.has_menus || false,
    })
    .select()
    .single();

  if (error) {
    log.error('❌ Insert error:', error.message);
    throw error;
  }

  log.info('✅ Location added successfully:', data.name);
  return data as unknown as Location;
}

export async function deleteLocation(locationId: string) {
  const supabase = await createAdminClient();

  const { error } = await supabase.from('location').delete().eq('id', locationId);

  if (error) {
    log.error('❌ Delete error:', error.message);
    throw new Error(`Failed to delete location: ${error.message}`);
  }

  log.info('🗑️ Location deleted successfully');
  return { success: true };
}

export async function updateLocation(locationId: string, location: Location) {
  checkSchedule(location);
  const supabase = await createAdminClient();

  const { data, error } = await supabase
    .from('location')
    .update({
      name: location.name,
      colloquial_name: location.colloquial_name,
      address: location.address,
      description: location.description,
      regular_service_hours: location.regular_service_hours as unknown as NonNullable<Json>,
      methods_of_payment: location.methods_of_payment,
      meal_times: location.meal_times as unknown as Json[],
      apple_maps_link: location.apple_maps_link,
      google_maps_link: location.google_maps_link,
      image: location.image,
      latitude: location.latitude,
      longitude: location.longitude,
      type_id: location.type_id,
      force_close: location.force_close || false,
      has_menus: location.has_menus || false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', locationId)
    .select()
    .single();

  if (error) {
    log.error('❌ Update error:', error.message);
    throw new Error(`Failed to update location: ${error.message}`);
  }

  log.info('✏️ Location updated successfully:', data.name);
  return data as unknown as Location;
}

export async function toggleForceClose(locationId: string, forceClose: boolean) {
  const supabase = await createAdminClient();

  const { data, error } = await supabase
    .from('location')
    .update({
      force_close: forceClose,
      updated_at: new Date().toISOString(),
    })
    .eq('id', locationId)
    .select()
    .single();

  if (error) {
    log.error('❌ Force close toggle error:', error.message);
    throw new Error(`Failed to toggle force close: ${error.message}`);
  }

  log.info(`🔒 Location force close ${forceClose ? 'enabled' : 'disabled'}:`, data.name);
  return data as unknown as Location;
}

export async function checkLocationHasMenus(locationId: string): Promise<boolean> {
  const supabase = await createAdminClient();

  const { data, error } = await supabase
    .from('menu')
    .select('id')
    .eq('location_id', locationId)
    .limit(1);

  if (error) {
    log.error('❌ Menu check error:', error.message);
    return false;
  }

  const hasMenus = data && data.length > 0;
  log.info(`🍽️ Location ${locationId} has menus:`, hasMenus);
  return hasMenus;
}

export async function updateLocationDisplayOrder(locationId: string, displayOrder: number) {
  const supabase = await createAdminClient();

  const { error } = await supabase
    .from('location')
    .update({
      display_order: displayOrder,
      updated_at: new Date().toISOString(),
    })
    .eq('id', locationId);

  if (error) {
    log.error('❌ Display order update error:', error.message);
    throw new Error(`Failed to update display order: ${error.message}`);
  }

  log.info(`🔢 Location ${locationId} display_order set to ${displayOrder}`);
  return { success: true };
}
