'use client';

import { ActionIcon, Group, Paper, Text, TextInput } from '@mantine/core';
import { IconGripVertical, IconTrash } from '@tabler/icons-react';
import type { Contributor } from '@/types/config';
import { SortableItem } from '../sortable-item';

interface DraggableContributorItemProps {
  contributor: Contributor;
  onUpdate: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

export function DraggableContributorItem({
  contributor,
  onUpdate,
  onDelete,
}: DraggableContributorItemProps) {
  return (
    <SortableItem id={contributor.id}>
      {(binding) => {
        const live = binding.kind === 'sortable' ? binding : null;
        return (
          <Paper
            ref={live?.nodeRef}
            style={live ? { ...live.style, opacity: live.isDragging ? 0.5 : 1 } : undefined}
            p="sm"
            withBorder
          >
            <Group gap="sm" align="center">
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label="Drag to reorder"
                disabled={!live}
                ref={live?.handle.ref}
                {...live?.handle.attributes}
                {...live?.handle.listeners}
                style={{ cursor: 'grab' }}
              >
                <IconGripVertical size={16} />
              </ActionIcon>

              <Text size="sm" fw={500} c="dimmed" style={{ minWidth: 40 }}>
                {contributor.order}
              </Text>

              <TextInput
                value={contributor.name}
                onChange={(e) => onUpdate(contributor.id, e.target.value)}
                placeholder="Enter contributor name"
                style={{ flex: 1 }}
                size="sm"
              />

              <ActionIcon
                variant="subtle"
                color="red"
                aria-label="Remove contributor"
                onClick={() => onDelete(contributor.id)}
              >
                <IconTrash size={16} />
              </ActionIcon>
            </Group>
          </Paper>
        );
      }}
    </SortableItem>
  );
}
