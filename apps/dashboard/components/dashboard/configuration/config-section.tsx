import { Paper, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { ReactNode } from 'react';

export function ConfigSection({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <Paper p="xl" withBorder>
      <Stack gap="lg">
        <div>
          <Title order={2} mb="xs">
            {title}
          </Title>
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        </div>
        {children}
      </Stack>
    </Paper>
  );
}

export function showSaved(message: string, title = 'Saved', color = 'green', autoClose = 3000) {
  notifications.show({ title, message, color, autoClose });
}

export function showNotSaved(message: string, title = 'Not saved') {
  notifications.show({ title, message, color: 'red', autoClose: 5000 });
}
