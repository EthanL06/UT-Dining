import { Skeleton, Stack, Title } from '@mantine/core';
import React from 'react';
import {
  AboutSection,
  CreditsSection,
  FeatureSwitchesSection,
  HelpSupportSection,
  UpdateMessageSection,
} from '@/components/dashboard/configuration';
import type { AppConfig, CreditsConfig, HelpSupportConfig } from '@/types/config';
import { getAppConfig, getCreditsConfig, getHelpSupportConfig } from './action';
import { getSwitchSettings, type SwitchSettings } from './switches-action';

function ConfigurationContent() {
  const appConfigPromise = getAppConfig();
  const creditsConfigPromise = getCreditsConfig();
  const helpSupportConfigPromise = getHelpSupportConfig();
  const switchSettingsPromise = getSwitchSettings();

  return (
    <React.Suspense
      fallback={
        <Stack gap="xl">
          <Skeleton height={36} width={320} />
          <Skeleton height={400} />
          <Skeleton height={400} />
          <Skeleton height={400} />
          <Skeleton height={340} />
          <Skeleton height={240} />
        </Stack>
      }
    >
      <ConfigurationSections
        appConfigPromise={appConfigPromise}
        creditsConfigPromise={creditsConfigPromise}
        helpSupportConfigPromise={helpSupportConfigPromise}
        switchSettingsPromise={switchSettingsPromise}
      />
    </React.Suspense>
  );
}

async function ConfigurationSections({
  appConfigPromise,
  creditsConfigPromise,
  helpSupportConfigPromise,
  switchSettingsPromise,
}: {
  appConfigPromise: Promise<AppConfig>;
  creditsConfigPromise: Promise<CreditsConfig>;
  helpSupportConfigPromise: Promise<HelpSupportConfig>;
  switchSettingsPromise: Promise<SwitchSettings>;
}) {
  const [appConfig, creditsConfig, helpSupportConfig, switchSettings] = await Promise.all([
    appConfigPromise,
    creditsConfigPromise,
    helpSupportConfigPromise,
    switchSettingsPromise,
  ]);

  return (
    <Stack gap="xl">
      <Title order={1}>App Configuration</Title>

      <AboutSection initialConfig={appConfig} />
      <CreditsSection initialConfig={creditsConfig} />
      <HelpSupportSection initialConfig={helpSupportConfig} />
      <FeatureSwitchesSection initialSwitches={switchSettings.switches} />
      <UpdateMessageSection
        initialMessage={switchSettings.updateMessage}
        requiredVersion={switchSettings.requiredVersion}
      />
    </Stack>
  );
}

export default function ConfigurationPage() {
  return (
    <Stack component="main" py="md" px="lg">
      <ConfigurationContent />
    </Stack>
  );
}
