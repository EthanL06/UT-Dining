'use client';

import { Button, Group, NumberInput, SimpleGrid, Text } from '@mantine/core';
import { IconDeviceFloppy, IconRestore } from '@tabler/icons-react';
import {
  CROWD_SETTING_FIELDS,
  type CrowdSettings,
  crowdSettingsError,
  DEFAULT_CROWD_SETTINGS,
} from '@ut-dining/core';
import { useState } from 'react';
import { saveCrowdSettings } from '@/app/(private)/dashboard/configuration/crowd-action';
import { log } from '@/lib/log';
import { ConfigSection, showNotSaved, showSaved } from './config-section';

const same = (a: CrowdSettings, b: CrowdSettings) =>
  CROWD_SETTING_FIELDS.every((field) => a[field.key] === b[field.key]);

export function CrowdSettingsSection({ initialSettings }: { initialSettings: CrowdSettings }) {
  const [saved, setSaved] = useState(initialSettings);
  const [value, setValue] = useState(initialSettings);
  const [isSaving, setIsSaving] = useState(false);
  const problem = crowdSettingsError(value);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const stored = await saveCrowdSettings(value);
      setSaved(stored);
      setValue(stored);
      showSaved('How Busy uses the new numbers within 5 minutes. No app update needed.');
    } catch (error) {
      log.error('Failed to save How Busy settings:', error);
      showNotSaved('The How Busy settings did not save. Try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ConfigSection
      title="How Busy"
      description="Reports from the last few minutes decide the level. Without reports, people opening the menu now are compared with the usual busiest half hour."
    >
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
        {CROWD_SETTING_FIELDS.map((field) => (
          <NumberInput
            key={field.key}
            label={field.label}
            description={`${field.description} Default ${DEFAULT_CROWD_SETTINGS[field.key]}.`}
            min={field.min}
            max={field.max}
            step={field.step}
            decimalScale={field.integer ? 0 : 2}
            allowDecimal={!field.integer}
            allowNegative={false}
            value={value[field.key]}
            onChange={(next) =>
              setValue((current) => ({
                ...current,
                [field.key]: typeof next === 'number' ? next : Number.NaN,
              }))
            }
          />
        ))}
      </SimpleGrid>
      {problem && (
        <Text size="sm" c="red">
          {problem}
        </Text>
      )}
      <Group justify="flex-end">
        <Button
          variant="default"
          leftSection={<IconRestore size={16} />}
          onClick={() => setValue(DEFAULT_CROWD_SETTINGS)}
          disabled={same(value, DEFAULT_CROWD_SETTINGS)}
        >
          Use Defaults
        </Button>
        <Button
          leftSection={<IconDeviceFloppy size={16} />}
          onClick={handleSave}
          loading={isSaving}
          disabled={problem !== null || same(value, saved)}
        >
          Save
        </Button>
      </Group>
    </ConfigSection>
  );
}
