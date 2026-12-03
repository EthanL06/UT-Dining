'use server';

import { log } from '@/lib/log';
import { createAdminClient } from '@/lib/supabase/server';
import type {
  AppConfig,
  Contributor,
  CreditsConfig,
  HelpSupportConfig,
  HelpSupportLink,
} from '@/types/config';

export async function getAppConfig(): Promise<AppConfig> {
  const supabase = await createAdminClient();

  const { data, error } = await supabase
    .from('app_information')
    .select('about_title, about_description')
    .single();

  if (error) {
    log.error('Error fetching app configuration:', error);
    return {
      title: 'UT Dining',
      description: 'Find dining locations, menus, and meal times across UT Austin campus.',
    };
  }

  return {
    title: data?.about_title || 'UT Dining',
    description:
      data?.about_description ||
      'Find dining locations, menus, and meal times across UT Austin campus.',
  };
}

export async function updateAppConfig(config: AppConfig): Promise<AppConfig> {
  const supabase = await createAdminClient();

  const { data: existingData, error: fetchError } = await supabase
    .from('app_information')
    .select('id')
    .limit(1)
    .single();

  if (fetchError && fetchError.code === 'PGRST116') {
    const { data: insertData, error: insertError } = await supabase
      .from('app_information')
      .insert({
        about_title: config.title,
        about_description: config.description,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select('about_title, about_description')
      .single();

    if (insertError) {
      log.error('Error creating app configuration:', insertError);
      return config;
    }

    return {
      title: insertData.about_title || config.title,
      description: insertData.about_description || config.description,
    };
  }
  if (fetchError) {
    log.error('Error checking existing app configuration:', fetchError);
    return config;
  }

  const { data, error } = await supabase
    .from('app_information')
    .update({
      about_title: config.title,
      about_description: config.description,
      updated_at: new Date().toISOString(),
    })
    .eq('id', existingData.id)
    .select('about_title, about_description')
    .single();

  if (error) {
    log.error('Error updating app configuration:', error);
    return config;
  }

  return {
    title: data.about_title || config.title,
    description: data.about_description || config.description,
  };
}

export async function getCreditsConfig(): Promise<CreditsConfig> {
  const supabase = await createAdminClient();

  const { data, error } = await supabase
    .from('app_information')
    .select('credits_contributors')
    .single();

  if (error) {
    log.error('Error fetching credits configuration:', error);
    return {
      contributors: [],
    };
  }

  const contributors = (data?.credits_contributors as Contributor[] | null) || [];
  return {
    contributors: contributors.map((contributor) => ({
      id: contributor.id,
      name: contributor.name,
      order: contributor.order,
    })),
  };
}

export async function updateCreditsConfig(config: CreditsConfig): Promise<CreditsConfig> {
  const supabase = await createAdminClient();

  const { data: existingData, error: fetchError } = await supabase
    .from('app_information')
    .select('id')
    .limit(1)
    .single();

  if (fetchError && fetchError.code === 'PGRST116') {
    const { data: insertData, error: insertError } = await supabase
      .from('app_information')
      .insert({
        about_title: 'UT Dining',
        about_description: 'Find dining locations, menus, and meal times across UT Austin campus.',
        credits_contributors: config.contributors,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select('credits_contributors')
      .single();

    if (insertError) {
      log.error('Error creating credits configuration:', insertError);
      return config;
    }

    const contributors = (insertData.credits_contributors as Contributor[] | null) || [];
    return {
      contributors: contributors.map((contributor) => ({
        id: contributor.id,
        name: contributor.name,
        order: contributor.order,
      })),
    };
  }
  if (fetchError) {
    log.error('Error checking existing credits configuration:', fetchError);
    return config;
  }

  const { data, error } = await supabase
    .from('app_information')
    .update({
      credits_contributors: config.contributors,
      updated_at: new Date().toISOString(),
    })
    .eq('id', existingData.id)
    .select('credits_contributors')
    .single();

  if (error) {
    log.error('Error updating credits configuration:', error);
    return config;
  }

  const contributors = (data.credits_contributors as Contributor[] | null) || [];
  return {
    contributors: contributors.map((contributor) => ({
      id: contributor.id,
      name: contributor.name,
      order: contributor.order,
    })),
  };
}

export async function getHelpSupportConfig(): Promise<HelpSupportConfig> {
  const supabase = await createAdminClient();

  const { data, error } = await supabase.from('app_information').select('support_links').single();

  if (error) {
    log.error('Error fetching help & support configuration:', error);
    return {
      links: [],
    };
  }

  const links = (data?.support_links as HelpSupportLink[] | null) || [];
  return {
    links: links.map((link) => ({
      id: link.id,
      label: link.label,
      url: link.url,
      order: link.order,
    })),
  };
}

export async function updateHelpSupportConfig(
  config: HelpSupportConfig,
): Promise<HelpSupportConfig> {
  const supabase = await createAdminClient();

  const { data: existingData, error: fetchError } = await supabase
    .from('app_information')
    .select('id')
    .limit(1)
    .single();

  if (fetchError && fetchError.code === 'PGRST116') {
    const { data: insertData, error: insertError } = await supabase
      .from('app_information')
      .insert({
        about_title: 'UT Dining',
        about_description: 'Find dining locations, menus, and meal times across UT Austin campus.',
        support_links: config.links,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select('support_links')
      .single();

    if (insertError) {
      log.error('Error creating help & support configuration:', insertError);
      return config;
    }

    const links = (insertData.support_links as HelpSupportLink[] | null) || [];
    return {
      links: links.map((link) => ({
        id: link.id,
        label: link.label,
        url: link.url,
        order: link.order,
      })),
    };
  }
  if (fetchError) {
    log.error('Error checking existing help & support configuration:', fetchError);
    return config;
  }

  const { data, error } = await supabase
    .from('app_information')
    .update({
      support_links: config.links,
      updated_at: new Date().toISOString(),
    })
    .eq('id', existingData.id)
    .select('support_links')
    .single();

  if (error) {
    log.error('Error updating help & support configuration:', error);
    return config;
  }

  const links = (data.support_links as HelpSupportLink[] | null) || [];
  return {
    links: links.map((link) => ({
      id: link.id,
      label: link.label,
      url: link.url,
      order: link.order,
    })),
  };
}
