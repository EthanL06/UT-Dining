'use client';

import { Stack, Switch } from '@mantine/core';
import { FEATURE_SWITCHES, type FeatureSwitch, type FeatureSwitches } from '@ut-dining/core';
import { useState } from 'react';
import { setFeatureSwitch } from '@/app/(private)/dashboard/configuration/switches-action';
import { log } from '@/lib/log';
import { ConfigSection, showNotSaved, showSaved } from './config-section';

export function FeatureSwitchesSection({ initialSwitches }: { initialSwitches: FeatureSwitches }) {
  const [switches, setSwitches] = useState(initialSwitches);
  const [saving, setSaving] = useState<FeatureSwitch | null>(null);

  const toggle = async (key: FeatureSwitch, label: string, enabled: boolean) => {
    setSaving(key);
    try {
      setSwitches(await setFeatureSwitch(key, enabled));
      showSaved(
        'Phones pick this up on their next menu refresh.',
        `${label} ${enabled ? 'on' : 'off'}`,
        enabled ? 'green' : 'orange',
        4000,
      );
    } catch (error) {
      log.error('Failed to save a feature switch:', error);
      showNotSaved(`${label} did not change. Try again.`);
    } finally {
      setSaving(null);
    }
  };

  return (
    <ConfigSection
      title="Feature Switches"
      description="Turn a feature on or off for everyone without an app update."
    >
      <Stack gap="md">
        {FEATURE_SWITCHES.map(({ key, label, off }) => (
          <Switch
            key={key}
            size="md"
            label={label}
            description={`Off: ${off}`}
            checked={switches[key]}
            disabled={saving !== null}
            onChange={(event) => void toggle(key, label, event.currentTarget.checked)}
          />
        ))}
      </Stack>
    </ConfigSection>
  );
}
