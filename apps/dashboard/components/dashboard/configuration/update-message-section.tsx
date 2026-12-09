'use client';

import { Button, Group, Textarea } from '@mantine/core';
import { IconDeviceFloppy } from '@tabler/icons-react';
import { UPDATE_MESSAGE_MAX } from '@ut-dining/core';
import { useState } from 'react';
import { saveUpdateMessage } from '@/app/(private)/dashboard/configuration/switches-action';
import { log } from '@/lib/log';
import { ConfigSection, showNotSaved, showSaved } from './config-section';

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
      showSaved(
        stored
          ? 'The update prompt shows your message.'
          : 'The update prompt is back to its usual text.',
      );
    } catch (error) {
      log.error('Failed to save the update message:', error);
      showNotSaved('The update message did not save. Try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ConfigSection
      title="Update Message"
      description={
        <>
          Shown on the required update prompt for anyone below version {requiredVersion || 'none'}.
        </>
      }
    >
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
    </ConfigSection>
  );
}
