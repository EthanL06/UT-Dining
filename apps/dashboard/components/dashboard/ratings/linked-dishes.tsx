'use client';

import { Button, Table, TableTbody, TableTd, TableTr, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { dishLinkMessage, type LinkedDish, linkedLine } from '@ut-dining/core';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { unlinkDish } from '@/app/(private)/dashboard/ratings/action';
import { EmptyState } from '@/components/dashboard/empty-state';

export function LinkedDishes({ dishes }: { dishes: LinkedDish[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  const unlink = (dish: LinkedDish) => {
    setBusyId(dish.dish_id);
    startTransition(async () => {
      const result = await unlinkDish(dish.dish_id);
      setBusyId(null);
      notifications.show({
        message: result.success
          ? dishLinkMessage(result.result, { dish: dish.dish_name })
          : `Couldn't unlink: ${result.message}`,
        color: result.success ? 'gray' : 'red',
        autoClose: 4000,
      });
      router.refresh();
    });
  };

  if (dishes.length === 0) {
    return <EmptyState title="No linked names yet." />;
  }

  return (
    <Table.ScrollContainer minWidth={640}>
      <Table verticalSpacing="sm" fz="sm">
        <TableTbody>
          {dishes.map((dish) => (
            <TableTr key={dish.dish_id}>
              <TableTd>
                <Text fz="sm">
                  <Text span fw={600} fz="sm">
                    {dish.dish_name}
                  </Text>{' '}
                  <Text span c="dimmed" fz="sm">
                    shows the score of
                  </Text>{' '}
                  <Text span fw={600} fz="sm">
                    {dish.linked_to_name}
                  </Text>
                </Text>
              </TableTd>
              <TableTd c="dimmed">{linkedLine(dish)}</TableTd>
              <TableTd ta="right">
                <Button
                  variant="default"
                  loading={busyId === dish.dish_id}
                  disabled={busyId !== null && busyId !== dish.dish_id}
                  onClick={() => unlink(dish)}
                >
                  Unlink
                </Button>
              </TableTd>
            </TableTr>
          ))}
        </TableTbody>
      </Table>
    </Table.ScrollContainer>
  );
}
