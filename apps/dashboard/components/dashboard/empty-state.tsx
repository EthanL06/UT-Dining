import { Button, Center, Paper, Stack, Text } from '@mantine/core';
import type { Icon as TablerIcon } from '@tabler/icons-react';

type EmptyStateProps = {
  title: string;
  body?: string;
  icon?: TablerIcon;
  action?: { label: string; onClick: () => void; icon?: TablerIcon };
  variant?: 'inline' | 'card';
};

export function EmptyState({
  title,
  body,
  icon: Icon,
  action,
  variant = 'inline',
}: EmptyStateProps) {
  if (variant === 'inline') {
    return (
      <Text size="sm" c="dimmed" ta="center" py="md">
        {title}
      </Text>
    );
  }
  const ActionIcon = action?.icon;
  return (
    <Paper p="xl" withBorder>
      <Center>
        <Stack align="center" gap="md" py="xl">
          {Icon && <Icon size={64} color="var(--mantine-color-gray-4)" />}
          <Stack align="center" gap={4}>
            <Text size="lg" fw={500} ta="center">
              {title}
            </Text>
            {body && (
              <Text size="sm" c="dimmed" ta="center">
                {body}
              </Text>
            )}
          </Stack>
          {action && (
            <Button
              leftSection={ActionIcon ? <ActionIcon size={16} /> : undefined}
              onClick={action.onClick}
              variant="light"
            >
              {action.label}
            </Button>
          )}
        </Stack>
      </Center>
    </Paper>
  );
}
