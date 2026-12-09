'use client';

import { Button, Group, Stack, Textarea, TextInput } from '@mantine/core';
import { IconDeviceFloppy } from '@tabler/icons-react';
import { useState } from 'react';
import { updateAppConfig } from '@/app/(private)/dashboard/configuration/action';
import { log } from '@/lib/log';
import type { AppConfig } from '@/types/config';
import { ConfigSection, showNotSaved, showSaved } from './config-section';

interface AboutSectionProps {
  initialConfig: AppConfig;
}

export function AboutSection({ initialConfig }: AboutSectionProps) {
  const [config, setConfig] = useState<AppConfig>(initialConfig);
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    setIsLoading(true);

    try {
      const updatedConfig = await updateAppConfig(config);
      setConfig(updatedConfig);

      showSaved('About section updated successfully.', 'Success!');
    } catch (error) {
      log.error('Failed to update about section:', error);

      showNotSaved('Failed to update about section. Please try again.', 'Error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ConfigSection
      title="About"
      description="Configure the app title and description that users will see."
    >
      <Stack gap="md">
        <TextInput
          label="About Title"
          placeholder="Enter about title"
          value={config.title}
          onChange={(e) => setConfig({ ...config, title: e.target.value })}
          required
        />

        <Textarea
          label="Description"
          placeholder="Enter app description"
          value={config.description}
          onChange={(e) => setConfig({ ...config, description: e.target.value })}
          minRows={3}
          maxRows={6}
          required
          autosize
        />
      </Stack>

      <Group justify="flex-end">
        <Button
          leftSection={<IconDeviceFloppy size={16} />}
          onClick={handleSave}
          loading={isLoading}
          disabled={!config.title.trim() || !config.description.trim()}
        >
          Save
        </Button>
      </Group>
    </ConfigSection>
  );
}
