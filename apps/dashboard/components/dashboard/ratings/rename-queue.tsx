'use client';

import {
  Button,
  Group,
  Table,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  type DishRenameCandidate,
  dishLinkMessage,
  renameKey,
  renameNewLine,
  renameOldLine,
  renameScoreLine,
} from '@ut-dining/core';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { dismissDishRename, linkDish, unlinkDish } from '@/app/(private)/dashboard/ratings/action';

export function RenameQueue({ candidates }: { candidates: DishRenameCandidate[] }) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const undo = (candidate: DishRenameCandidate) =>
    startTransition(async () => {
      const result = await unlinkDish(candidate.dish_id);
      notifications.show({
        message: result.success
          ? dishLinkMessage(result.result, { dish: candidate.dish_name })
          : `Couldn't undo: ${result.message}`,
        color: result.success ? 'gray' : 'red',
        autoClose: 4000,
      });
      router.refresh();
    });

  const decide = (candidate: DishRenameCandidate, same: boolean) => {
    setBusyKey(renameKey(candidate));
    startTransition(async () => {
      const result = same
        ? await linkDish(candidate.dish_id, candidate.other_dish_id)
        : await dismissDishRename(candidate.dish_id, candidate.other_dish_id);
      setBusyKey(null);
      if (!result.success) {
        notifications.show({
          message: `Couldn't save that: ${result.message}`,
          color: 'red',
          autoClose: 5000,
        });
        return;
      }
      notifications.show({
        message: (
          <Group justify="space-between" wrap="nowrap" gap="md">
            <Text fz="sm" flex={1}>
              {dishLinkMessage(result.result, {
                dish: candidate.dish_name,
                other: candidate.other_name,
              })}
            </Text>
            {result.result === 'linked' && (
              <Button
                size="compact-sm"
                flex="none"
                variant="subtle"
                color="UTColors"
                onClick={() => undo(candidate)}
              >
                Undo
              </Button>
            )}
          </Group>
        ),
        color: 'gray',
        autoClose: 8000,
      });
      router.refresh();
    });
  };

  if (candidates.length === 0) {
    return (
      <Text fz="sm" c="dimmed">
        No possible renames. A new dish name shows up here when it reuses the UT recipe of a dish
        with votes.
      </Text>
    );
  }

  return (
    <Table.ScrollContainer minWidth={820}>
      <Table verticalSpacing="sm" fz="sm">
        <TableThead>
          <TableTr>
            <TableTh>New name</TableTh>
            <TableTh>Might be</TableTh>
            <TableTh>Old score</TableTh>
            <TableTh>UT recipe</TableTh>
            <TableTh />
          </TableTr>
        </TableThead>
        <TableTbody>
          {candidates.map((candidate) => {
            const busy = busyKey === renameKey(candidate);
            return (
              <TableTr key={renameKey(candidate)}>
                <TableTd>
                  <Text fw={600} fz="sm">
                    {candidate.dish_name}
                  </Text>
                  <Text c="dimmed" fz="sm">
                    {renameNewLine(candidate)}
                  </Text>
                </TableTd>
                <TableTd>
                  <Text fw={600} fz="sm">
                    {candidate.other_name}
                  </Text>
                  <Text c="dimmed" fz="sm">
                    {renameOldLine(candidate)}
                  </Text>
                </TableTd>
                <TableTd>{renameScoreLine(candidate)}</TableTd>
                <TableTd>{candidate.recipe}</TableTd>
                <TableTd>
                  <Group gap="xs" justify="flex-end" wrap="nowrap">
                    <Button
                      variant="default"
                      disabled={busyKey !== null}
                      onClick={() => decide(candidate, false)}
                    >
                      Different Dish
                    </Button>
                    <Button
                      color="UTColors"
                      loading={busy}
                      disabled={busyKey !== null && !busy}
                      onClick={() => decide(candidate, true)}
                    >
                      Same Dish
                    </Button>
                  </Group>
                </TableTd>
              </TableTr>
            );
          })}
        </TableTbody>
      </Table>
    </Table.ScrollContainer>
  );
}
