import {
  type DishRatingsReport,
  type DishRenameCandidate,
  type DishSwing,
  dishLinkMessage,
  dishRatingsReport,
  formatUsers,
  type LinkedDish,
  type RankedDish,
  rankedFooter,
  SWING_MIN_CHANGE,
  SWING_MIN_LAST_DAY,
} from '@ut-dining/core';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { AdminError, AdminLoading } from '~/components/admin/AdminStates';
import { LinkedNames, RenameCards, type RenameDecision } from '~/components/admin/DishRenames';
import { COLORS, InfoRow } from '~/components/qa/shared';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { Text } from '~/components/ui/Text';
import { Toast, useAutoHide } from '~/components/ui/Toast';
import { useAdminDishScores, useDishLinkAction } from '~/hooks/useAdmin';
import { dishTitle, rankedSubtitle, swingSubtitle } from '~/utils/adminRatings';
import { toQueryView } from '~/utils/adminView';
import { log } from '~/utils/log';

const NOT_ENOUGH = 'No dish has enough votes yet';

const Percent = ({ value, color }: { value: number; color?: string }) => (
  <Text variant="subheadline" emphasized tone="secondary" color={color}>
    {`${value}%`}
  </Text>
);

const RankedSection = ({
  header,
  dishes,
  minRatings,
}: {
  header: string;
  dishes: RankedDish[];
  minRatings: number;
}) => (
  <GroupedSection header={header} footer={rankedFooter(minRatings)}>
    {dishes.length === 0 ? (
      <GroupedRow isFirst title={NOT_ENOUGH} />
    ) : (
      dishes.map((dish, index) => (
        <GroupedRow
          key={dish.key}
          isFirst={index === 0}
          title={dishTitle(dish.dish)}
          subtitle={rankedSubtitle(dish)}
          trailing={<Percent value={dish.percent} />}
        />
      ))
    )}
  </GroupedSection>
);

const SwingsSection = ({ swings }: { swings: DishSwing[] }) => (
  <GroupedSection
    header="Swings in the Last Day"
    footer={`Dishes whose last day is ${SWING_MIN_CHANGE} points or more off their score, with at least ${SWING_MIN_LAST_DAY} votes that day.`}
  >
    {swings.length === 0 ? (
      <GroupedRow isFirst title="No sudden swings in the last day" />
    ) : (
      swings.map((swing, index) => (
        <GroupedRow
          key={swing.key}
          isFirst={index === 0}
          testID={`admin-rating-swing-${index}`}
          title={dishTitle(swing.dish)}
          subtitle={swingSubtitle(swing)}
          multilineSubtitle
          trailing={
            <Percent
              value={swing.lastDayPercent}
              color={swing.change < 0 ? COLORS.red : COLORS.green}
            />
          }
        />
      ))
    )}
  </GroupedSection>
);

const Report = ({ report, minRatings }: { report: DishRatingsReport; minRatings: number }) => (
  <>
    <GroupedSection header="Votes" footer="Votes from accounts that voted in a burst are left out.">
      <InfoRow isFirst label="Rated Dishes" value={formatUsers(report.dishes)} />
      <InfoRow label="Counted Votes" value={formatUsers(report.votes)} />
      <InfoRow label="Votes Left Out" value={formatUsers(report.leftOut)} />
      <InfoRow label="Votes to Show a Score" value={formatUsers(minRatings)} />
    </GroupedSection>
    <SwingsSection swings={report.swings} />
    <RankedSection header="Most Liked" dishes={report.mostLiked} minRatings={minRatings} />
    <RankedSection header="Least Liked" dishes={report.leastLiked} minRatings={minRatings} />
  </>
);

type Notice =
  | { kind: 'linked'; key: number; candidate: DishRenameCandidate; message: string }
  | { kind: 'message'; key: number; message: string };

const UNDO_MS = 6000;

const RatingsScreen = () => {
  const scores = useAdminDishScores();
  const view = toQueryView(scores);
  const action = useDishLinkAction();
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<Notice | null>(null);
  const hideNotice = useCallback(() => setNotice(null), []);
  useAutoHide(notice?.key ?? null, UNDO_MS, hideNotice);

  const fail = (error: unknown) => {
    log.warn('Dish link action failed', { error });
    setNotice({ kind: 'message', key: Date.now(), message: "That didn't save. Try again." });
  };

  const decide = ({ candidate, same }: RenameDecision) =>
    action.mutate(
      same
        ? { kind: 'link', dishId: candidate.dish_id, toDishId: candidate.other_dish_id }
        : { kind: 'dismiss', dishId: candidate.dish_id, otherDishId: candidate.other_dish_id },
      {
        onSuccess: (result) => {
          const message = dishLinkMessage(result, {
            dish: candidate.dish_name,
            other: candidate.other_name,
          });
          setNotice(
            result === 'linked'
              ? { kind: 'linked', key: Date.now(), candidate, message }
              : { kind: 'message', key: Date.now(), message },
          );
        },
        onError: fail,
      },
    );

  const unlink = (dishId: number, name: string) =>
    action.mutate(
      { kind: 'unlink', dishId },
      {
        onSuccess: (result) =>
          setNotice({
            kind: 'message',
            key: Date.now(),
            message: dishLinkMessage(result, { dish: name }),
          }),
        onError: fail,
      },
    );

  const overlay =
    notice === null ? null : (
      <Toast
        key={notice.key}
        testID="admin-rename-toast"
        bottom={insets.bottom + 16}
        title={notice.message}
        progress={notice.kind === 'linked' ? { durationMs: UNDO_MS } : undefined}
        action={
          notice.kind === 'linked'
            ? {
                label: 'Undo',
                testID: 'admin-rename-undo',
                onPress: () => unlink(notice.candidate.dish_id, notice.candidate.dish_name),
              }
            : undefined
        }
      />
    );

  return (
    <AdminScreen
      title="Dish Ratings"
      testID="admin-ratings-screen"
      refreshing={scores.isRefetching}
      onRefresh={() => scores.refetch()}
      overlay={overlay}
    >
      {() => {
        switch (view.status) {
          case 'loading':
            return <AdminLoading />;
          case 'error':
            return (
              <View className="h-64">
                <AdminError onRetry={() => scores.refetch()} />
              </View>
            );
          case 'ready':
            return (
              <>
                <RenameCards
                  candidates={view.data.renames}
                  busy={action.isPending}
                  onDecide={decide}
                />
                <Report
                  report={dishRatingsReport(view.data.rows, view.data.minRatings)}
                  minRatings={view.data.minRatings}
                />
                <LinkedNames
                  dishes={view.data.linked}
                  busy={action.isPending}
                  onUnlink={(dish: LinkedDish) => unlink(dish.dish_id, dish.dish_name)}
                />
              </>
            );
        }
      }}
    </AdminScreen>
  );
};

export default RatingsScreen;
