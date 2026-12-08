'use client';

import { Badge, Tabs, TabsList, TabsPanel, TabsTab } from '@mantine/core';
import type { ReactNode } from 'react';

export function RatingsTabs({
  scores,
  renames,
  linked,
  renameCount,
}: {
  scores: ReactNode;
  renames: ReactNode;
  linked: ReactNode;
  renameCount: number;
}) {
  return (
    <Tabs defaultValue={renameCount > 0 ? 'renames' : 'scores'} keepMounted={false}>
      <TabsList mb="lg">
        <TabsTab value="scores">Scores</TabsTab>
        <TabsTab
          value="renames"
          rightSection={
            renameCount > 0 ? (
              <Badge size="sm" circle color="UTColors">
                {renameCount}
              </Badge>
            ) : null
          }
        >
          Possible Renames
        </TabsTab>
        <TabsTab value="linked">Linked Names</TabsTab>
      </TabsList>
      <TabsPanel value="scores">{scores}</TabsPanel>
      <TabsPanel value="renames">{renames}</TabsPanel>
      <TabsPanel value="linked">{linked}</TabsPanel>
    </Tabs>
  );
}
