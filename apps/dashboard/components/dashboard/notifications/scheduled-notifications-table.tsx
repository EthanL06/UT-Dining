'use client';

import { ActionIcon, Badge, Group, Paper, Table, Text, Tooltip } from '@mantine/core';
import { IconExternalLink, IconTrash } from '@tabler/icons-react';
import { formatCentral } from '@ut-dining/core';
import type { Tables } from '@ut-dining/supabase';

type ScheduledNotification = Tables<'notifications'> & {
  notification_types: Pick<Tables<'notification_types'>, 'name'>;
};

interface ScheduledNotificationsTableProps {
  notifications: ScheduledNotification[];
  onDelete?: (id: string) => void;
}

export function ScheduledNotificationsTable({
  notifications,
  onDelete,
}: ScheduledNotificationsTableProps) {
  if (notifications.length === 0) {
    return (
      <Paper p="md" withBorder>
        <Text c="dimmed" ta="center" py="xl">
          No scheduled notifications found
        </Text>
      </Paper>
    );
  }

  const handleDelete = (id: string) => {
    onDelete?.(id);
  };

  return (
    <Paper p="md" withBorder>
      <Table striped highlightOnHover withRowBorders={false}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Title</Table.Th>
            <Table.Th>Message</Table.Th>
            <Table.Th>Type</Table.Th>
            <Table.Th>Scheduled Time</Table.Th>
            <Table.Th>Status</Table.Th>
            <Table.Th>Redirect URL</Table.Th>
            <Table.Th>Created</Table.Th>
            <Table.Th>Actions</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {notifications.map((notification) => (
            <Table.Tr key={notification.id}>
              <Table.Td>
                <Text fw={500} size="sm">
                  {notification.title || 'No title'}
                </Text>
              </Table.Td>

              <Table.Td style={{ maxWidth: 300 }}>
                <Text size="sm" lineClamp={2}>
                  {notification.body || 'No message'}
                </Text>
              </Table.Td>

              <Table.Td>
                <Badge color="blue" variant="light">
                  {notification.notification_types.name}
                </Badge>
              </Table.Td>

              <Table.Td>
                <Text size="sm">
                  {notification?.scheduled_at ? formatCentral(notification.scheduled_at) : '-'}
                </Text>
              </Table.Td>

              <Table.Td>
                <Badge color={notification.sent ? 'green' : 'blue'} variant="light">
                  {notification.sent ? 'Sent' : 'Pending'}
                </Badge>
              </Table.Td>

              <Table.Td>
                {notification.redirect_url ? (
                  <Group gap="xs">
                    <Tooltip label={notification.redirect_url}>
                      <ActionIcon
                        aria-label="Open link"
                        variant="subtle"
                        size="sm"
                        component="a"
                        href={notification.redirect_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <IconExternalLink size={14} />
                      </ActionIcon>
                    </Tooltip>
                    <Text size="xs" c="dimmed">
                      {notification.redirect_url.length > 30
                        ? `${notification.redirect_url.substring(0, 30)}...`
                        : notification.redirect_url}
                    </Text>
                  </Group>
                ) : (
                  <Text size="sm" c="dimmed">
                    -
                  </Text>
                )}
              </Table.Td>

              <Table.Td>
                <Text size="sm" c="dimmed">
                  {formatCentral(notification.created_at)}
                </Text>
              </Table.Td>

              <Table.Td>
                <Group gap="xs">
                  <Tooltip label="Delete notification">
                    <ActionIcon
                      aria-label="Delete notification"
                      variant="subtle"
                      color="red"
                      size="sm"
                      onClick={() => handleDelete(notification.id)}
                    >
                      <IconTrash size={14} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Paper>
  );
}
