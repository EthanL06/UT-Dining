'use client';

import type { UniqueIdentifier } from '@dnd-kit/core';
import { IconGripVertical } from '@tabler/icons-react';
import type { Location, LocationType } from '@/types/location';
import { SortableItem } from '../sortable-item';
import { LocationRow } from './location-row';

interface DraggableLocationRowProps {
  location: Location;
  locationTypes: LocationType[];
  hasMenus?: boolean;
  onEdit?: (location: Location) => void;
  onDelete?: (location: Location) => void;
  onToggleForceClose?: (locationId: string, forceClose: boolean) => void;
}

export function DraggableLocationRow(props: DraggableLocationRowProps) {
  return (
    <SortableItem id={props.location.id as UniqueIdentifier}>
      {(binding) => {
        switch (binding.kind) {
          case 'static':
            return (
              <LocationRow
                {...props}
                dragHandle={
                  <span className="ml-2 text-gray-500">
                    <IconGripVertical size={18} />
                  </span>
                }
              />
            );
          case 'sortable':
            return (
              <LocationRow
                {...props}
                rowProps={{
                  ref: binding.nodeRef,
                  style: { ...binding.style, zIndex: binding.isDragging ? 10000 : 1 },
                }}
                dragHandle={
                  <button
                    type="button"
                    ref={binding.handle.ref}
                    {...binding.handle.listeners}
                    {...binding.handle.attributes}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      opacity: binding.isDragging ? 0.5 : 1,
                    }}
                    aria-label="Drag to reorder"
                    className="ml-2 text-gray-500 transition-all hover:cursor-grab hover:text-gray-600 active:cursor-grabbing"
                  >
                    <IconGripVertical size={18} />
                  </button>
                }
              />
            );
        }
      }}
    </SortableItem>
  );
}
