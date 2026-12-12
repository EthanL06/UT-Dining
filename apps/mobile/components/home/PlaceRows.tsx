import { type CrowdLevel, crowdLevelLabel } from '@ut-dining/core';
import { Link } from 'expo-router';
import { memo, useMemo } from 'react';
import { Pressable } from 'react-native';
import { CrowdBars } from '~/components/crowd/CrowdBars';
import { Chip } from '~/components/ui/Chip';
import { GroupedRow, StatusDot } from '~/components/ui/Grouped';
import { SectionBoundary } from '~/components/ui/SectionBoundary';
import { Text } from '~/components/ui/Text';
import { useCrowdNow } from '~/hooks/useCrowd';
import type * as schema from '~/services/database/schema';
import { useSettingsStore } from '~/store/useSettingsStore';
import { homeCrowdLevel } from '~/utils/crowdView';
import { type HomeRow, statusLine } from '~/utils/homeList';
import { displayLocationName } from '~/utils/locationName';
import { useTheme } from '~/utils/theme';

export type PlaceRow = HomeRow<schema.LocationWithType>;

const PlaceRowItem = memo(
  ({ row, isFirst, crowd }: { row: PlaceRow; isFirst: boolean; crowd: CrowdLevel | null }) => {
    const theme = useTheme();
    const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
    const { place: location, isOpen, countdown } = row;
    const name = location.name ?? '';
    const line = statusLine(row);
    const emphasisColor = line.emphasis?.kind === 'opens-in' ? theme.success : theme.warning;
    return (
      <Link
        href={{
          pathname: location.has_menus ? '/location/[location]' : '/location_generic/[location]',
          params: { location: name },
        }}
        asChild
      >
        <Link.Trigger>
          <Pressable accessibilityRole="button">
            {({ pressed }) => (
              <Link.AppleZoom>
                <GroupedRow
                  pressed={pressed}
                  isFirst={isFirst}
                  separatorInset={37}
                  leading={
                    <StatusDot
                      open={isOpen}
                      closesInMinutes={countdown?.kind === 'closes-in' ? countdown.minutes : null}
                    />
                  }
                  title={displayLocationName(location, useColloquialNames)}
                  titleColor={isOpen ? theme.label : theme.secondaryLabel}
                  subtitle={
                    <Text
                      variant="subheadline"
                      tone="secondary"
                      numberOfLines={1}
                      className="mt-0.5"
                    >
                      {line.emphasis && (
                        <Text variant="subheadline" emphasized color={emphasisColor}>
                          {line.emphasis.text}
                        </Text>
                      )}
                      {line.rest}
                    </Text>
                  }
                  trailing={
                    crowd !== null && (
                      <Chip
                        testID="home-crowd-pill"
                        label={crowdLevelLabel(crowd)}
                        size="xs"
                        surface="tinted"
                        leading={<CrowdBars level={crowd} />}
                      />
                    )
                  }
                  showChevron
                />
              </Link.AppleZoom>
            )}
          </Pressable>
        </Link.Trigger>
      </Link>
    );
  },
);

export const PlaceRows = ({ rows }: { rows: PlaceRow[] }) => {
  const { enabled, crowd } = useCrowdNow();
  const snapshot = crowd.status === 'success' ? crowd.data : null;
  const crowdById = useMemo(
    () => (snapshot ? new Map(snapshot.rows.map((item) => [item.location_id, item])) : null),
    [snapshot],
  );
  return rows.map((row, index) => (
    <SectionBoundary key={row.place.id} name="home-place-row">
      <PlaceRowItem
        row={row}
        isFirst={index === 0}
        crowd={
          snapshot && crowdById
            ? homeCrowdLevel(
                enabled,
                row.isOpen,
                crowdById.get(row.place.id) ?? null,
                snapshot.settings,
              )
            : null
        }
      />
    </SectionBoundary>
  ));
};
