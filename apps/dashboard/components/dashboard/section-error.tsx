'use client';

import { Alert, Button, Stack, Text } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useEffect } from 'react';
import { log } from '@/lib/log';

export default function SectionError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    log.error('Dashboard section failed', error);
  }, [error]);

  return (
    <Alert
      color="red"
      variant="light"
      icon={<IconAlertTriangle size={18} />}
      title="This page didn't load"
      maw={560}
    >
      <Stack gap="sm" align="flex-start">
        <Text size="sm">The rest of the dashboard still works. Try again in a moment.</Text>
        <Button size="xs" variant="light" color="red" onClick={retry}>
          Try again
        </Button>
      </Stack>
    </Alert>
  );
}
