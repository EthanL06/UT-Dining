'use client';

import { Paper, Stack, Switch, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { FEATURE_SWITCHES, type FeatureSwitch, type FeatureSwitches } from '@ut-dining/core';
import { useState } from 'react';
import { setFeatureSwitch } from '@/app/(private)/dashboard/configuration/switches-action';
import { log } from '@/lib/log';

export function FeatureSwitchesSection({ initialSwitches }: { initialSwitches: FeatureSwitches }) {
  const [switches, setSwitches] = useState(initialSwitches);
  const [saving, setSaving] = useState<FeatureSwitch | null>(null);

  const toggle = async (key: FeatureSwitch, label: string, enabled: boolean) => {
    setSaving(key);
    try {
      setSwitches(await setFeatureSwitch(key, enabled));
      notifications.show({
        title: `${label} ${enabled ? 'on' : 'off'}`,
        message: 'Phones pick this up on their next menu refresh.',
        color: enabled ? 'green' : 'orange',
        autoClose: 4000,
      });
    } catch (error) {
      log.error('Failed to save a feature switch:', error);
      notifications.show({
        title: 'Not saved',
        message: `${label} did not change. Try again.`,
        color: 'red',
        autoClose: 5000,
      });
    } finally {
      setSaving(null);
    }
  };

  return (
    <Paper p="xl" withBorder>
      <Stack gap="lg">
        <div>
          <Title order={2} mb="xs">
            Feature Switches
          </Title>
          <Text size="sm" c="dimmed">
            Turn a feature on or off for everyone without an app update.
          </Text>
        </div>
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
      </Stack>
    </Paper>
  );
}
