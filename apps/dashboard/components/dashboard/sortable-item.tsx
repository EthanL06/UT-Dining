'use client';

import type {
  DraggableAttributes,
  DraggableSyntheticListeners,
  UniqueIdentifier,
} from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMounted } from '@mantine/hooks';
import type { CSSProperties, ReactNode } from 'react';

export interface SortableHandle {
  ref: (element: HTMLElement | null) => void;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
}

export type SortableBinding =
  | { kind: 'static' }
  | {
      kind: 'sortable';
      nodeRef: (element: HTMLElement | null) => void;
      style: CSSProperties;
      handle: SortableHandle;
      isDragging: boolean;
    };

type Render = (binding: SortableBinding) => ReactNode;

function LiveSortableItem({ id, children }: { id: UniqueIdentifier; children: Render }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  return children({
    kind: 'sortable',
    nodeRef: setNodeRef,
    style: { transform: CSS.Translate.toString(transform), transition },
    handle: { ref: setActivatorNodeRef, attributes, listeners },
    isDragging,
  });
}

export function SortableItem({ id, children }: { id: UniqueIdentifier; children: Render }) {
  const mounted = useMounted();
  if (!mounted) return children({ kind: 'static' });
  return <LiveSortableItem id={id}>{children}</LiveSortableItem>;
}
