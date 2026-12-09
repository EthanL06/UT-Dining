'use client';

import { closestCenter, DndContext, type DragEndEvent, type UniqueIdentifier } from '@dnd-kit/core';
import { arrayMove, SortableContext } from '@dnd-kit/sortable';
import { Paper, Table } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconGripVertical, IconMapPin, IconPlus } from '@tabler/icons-react';
import { useEffect, useId, useState } from 'react';
import { updateLocationDisplayOrder } from '@/app/(private)/dashboard/action';
import { EmptyState } from '@/components/dashboard/empty-state';
import type { Location, LocationType } from '@/types/location';
import { DraggableLocationRow } from './draggable-location-row';
import { LocationRow } from './location-row';

interface LocationsTableProps {
  locations: Location[];
  locationTypes: LocationType[];
  locationMenuStatus?: Record<string, boolean>;
  onEditLocation?: (location: Location) => void;
  onDeleteLocation?: (location: Location) => void;
  onAddLocation?: () => void;
  onToggleForceClose?: (locationId: string, forceClose: boolean) => void;
}

function SortableLocationsTable({
  locations,
  locationTypes,
  locationMenuStatus,
  onEditLocation,
  onDeleteLocation,
  onToggleForceClose,
  onDragEnd,
}: {
  locations: Location[];
  locationTypes: LocationType[];
  locationMenuStatus?: Record<string, boolean>;
  onEditLocation?: (location: Location) => void;
  onDeleteLocation?: (location: Location) => void;
  onToggleForceClose?: (locationId: string, forceClose: boolean) => void;
  onDragEnd: (event: DragEndEvent) => void;
}) {
  const [items, setItems] = useState<(UniqueIdentifier | { id: UniqueIdentifier })[]>(
    locations.map((loc) => loc.id).filter(Boolean) as UniqueIdentifier[],
  );
  const id = useId();

  useEffect(() => {
    setItems(locations.map((loc) => loc.id).filter(Boolean) as UniqueIdentifier[]);
  }, [locations]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = items.indexOf(active.id);
      const newIndex = items.indexOf(over.id);
      const newItems = arrayMove(items, oldIndex, newIndex);
      setItems(newItems);
      try {
        await Promise.all(newItems.map((id, idx) => updateLocationDisplayOrder(id as string, idx)));
      } catch {
        setItems(items);
        notifications.show({
          title: 'Order not saved',
          message: 'The new order could not be saved. Try again.',
          color: 'red',
        });
      }
    }
    onDragEnd(event);
  };

  const orderedLocations = items
    .map((id) => locations.find((loc) => loc.id === id))
    .filter(Boolean) as Location[];

  return (
    <DndContext id={id} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items}>
        <Table striped highlightOnHover withRowBorders={false}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th style={{ width: 32 }}></Table.Th>
              <Table.Th>Name</Table.Th>
              <Table.Th>Type</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Current Meal</Table.Th>
              <Table.Th>Payment Methods</Table.Th>
              <Table.Th>Last Updated</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {orderedLocations.map((location) => (
              <DraggableLocationRow
                key={location.id}
                location={location}
                locationTypes={locationTypes}
                hasMenus={location.id ? locationMenuStatus?.[location.id] : undefined}
                onEdit={onEditLocation}
                onDelete={onDeleteLocation}
                onToggleForceClose={onToggleForceClose}
              />
            ))}
          </Table.Tbody>
        </Table>
      </SortableContext>
    </DndContext>
  );
}

export function LocationsTable({
  locations,
  locationTypes,
  locationMenuStatus,
  onEditLocation,
  onDeleteLocation,
  onAddLocation,
  onToggleForceClose,
}: LocationsTableProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (locations.length === 0) {
    return (
      <EmptyState
        variant="card"
        icon={IconMapPin}
        title="No locations yet"
        body="Get started by adding your first dining location"
        action={
          onAddLocation && { label: 'Add First Location', onClick: onAddLocation, icon: IconPlus }
        }
      />
    );
  }

  const handleDragEnd = () => {};

  return (
    <Paper p="md" withBorder>
      {isClient ? (
        <SortableLocationsTable
          locations={locations}
          locationTypes={locationTypes}
          locationMenuStatus={locationMenuStatus}
          onEditLocation={onEditLocation}
          onDeleteLocation={onDeleteLocation}
          onToggleForceClose={onToggleForceClose}
          onDragEnd={handleDragEnd}
        />
      ) : (
        <Table striped highlightOnHover withRowBorders={false}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th style={{ width: 32 }}></Table.Th>
              <Table.Th>Name</Table.Th>
              <Table.Th>Type</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Current Meal</Table.Th>
              <Table.Th>Payment Methods</Table.Th>
              <Table.Th>Last Updated</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {locations.map((location) => (
              <LocationRow
                key={location.id}
                location={location}
                locationTypes={locationTypes}
                hasMenus={location.id ? locationMenuStatus?.[location.id] : undefined}
                onEdit={onEditLocation}
                onDelete={onDeleteLocation}
                onToggleForceClose={onToggleForceClose}
                dragHandle={
                  <span className="ml-2 text-gray-500">
                    <IconGripVertical size={18} />
                  </span>
                }
              />
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Paper>
  );
}
