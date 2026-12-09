'use client';

import { Button, Card, Group, NumberInput, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconDeviceFloppy } from '@tabler/icons-react';
import { useState } from 'react';
import { updateMinDishRatings } from '@/app/(private)/dashboard/ratings/action';
import { log } from '@/lib/log';

export function MinRatingsForm({ initialValue }: { initialValue: number }) {
  const [saved, setSaved] = useState(initialValue);
  const [value, setValue] = useState<number | string>(initialValue);
  const [isSaving, setIsSaving] = useState(false);
  const next = typeof value === 'number' ? value : Number.NaN;
  const valid = Number.isInteger(next) && next >= 1;

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const stored = await updateMinDishRatings(next);
      setSaved(stored);
      setValue(stored);
      notifications.show({
        title: 'Saved',
        message: `Scores show from ${stored} ${stored === 1 ? 'vote' : 'votes'} after the next menu refresh.`,
        color: 'green',
        autoClose: 3000,
      });
    } catch (error) {
      log.error('Failed to save minimum dish ratings:', error);
      notifications.show({
        title: 'Not saved',
        message: 'The minimum did not save. Try again.',
        color: 'red',
        autoClose: 5000,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card withBorder radius="md">
      <Stack gap="sm">
        <Text fw={600}>Votes to show a score</Text>
        <Group align="flex-end">
          <NumberInput
            aria-label="Votes to show a score"
            min={1}
            step={1}
            allowDecimal={false}
            allowNegative={false}
            value={value}
            onChange={setValue}
            w={120}
          />
          <Button
            leftSection={<IconDeviceFloppy size={16} />}
            onClick={handleSave}
            loading={isSaving}
            disabled={!valid || next === saved}
          >
            Save
          </Button>
        </Group>
        <Text fz="sm" c="dimmed">
          Dishes with fewer counted votes show no score in the app.
        </Text>
      </Stack>
    </Card>
  );
}
