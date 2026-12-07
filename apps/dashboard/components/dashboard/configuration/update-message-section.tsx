'use client';

import { Button, Group, Paper, Stack, Text, Textarea, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconDeviceFloppy } from '@tabler/icons-react';
import { UPDATE_MESSAGE_MAX } from '@ut-dining/core';
import { useState } from 'react';
import { saveUpdateMessage } from '@/app/(private)/dashboard/configuration/switches-action';
import { log } from '@/lib/log';

export function UpdateMessageSection({
  initialMessage,
  requiredVersion,
}: {
  initialMessage: string | null;
  requiredVersion: string;
}) {
  const [saved, setSaved] = useState(initialMessage ?? '');
  const [value, setValue] = useState(initialMessage ?? '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const stored = (await saveUpdateMessage(value)) ?? '';
      setSaved(stored);
      setValue(stored);
      notifications.show({
        title: 'Saved',
        message: stored
          ? 'The update prompt shows your message.'
          : 'The update prompt is back to its usual text.',
        color: 'green',
        autoClose: 3000,
      });
    } catch (error) {
      log.error('Failed to save the update message:', error);
      notifications.show({
        title: 'Not saved',
        message: 'The update message did not save. Try again.',
        color: 'red',
        autoClose: 5000,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Paper p="xl" withBorder>
      <Stack gap="lg">
        <div>
          <Title order={2} mb="xs">
            Update Message
          </Title>
          <Text size="sm" c="dimmed">
            Shown on the required update prompt for anyone below version {requiredVersion || 'none'}
            .
          </Text>
        </div>
        <Textarea
          label="Message"
          placeholder="This update fixes a crash when you open the map."
          autosize
          minRows={2}
          maxLength={UPDATE_MESSAGE_MAX}
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button
            leftSection={<IconDeviceFloppy size={16} />}
            onClick={handleSave}
            loading={isSaving}
            disabled={value.trim() === saved.trim()}
          >
            Save
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
