import {
  type DishRatingsReport,
  type DishSwing,
  dishRatingsReport,
  formatUsers,
  type RankedDish,
  rankedFooter,
  SWING_MIN_CHANGE,
  SWING_MIN_LAST_DAY,
} from '@ut-dining/core';
import { View } from 'react-native';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { AdminError, AdminLoading } from '~/components/admin/AdminStates';
import { COLORS, InfoRow } from '~/components/qa/shared';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { Text } from '~/components/ui/Text';
import { useAdminDishScores } from '~/hooks/useAdmin';
import { dishTitle, rankedSubtitle, swingSubtitle } from '~/utils/adminRatings';
import { toQueryView } from '~/utils/adminView';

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

const RatingsScreen = () => {
  const scores = useAdminDishScores();
  const view = toQueryView(scores);

  return (
    <AdminScreen
      title="Dish Ratings"
      testID="admin-ratings-screen"
      refreshing={scores.isRefetching}
      onRefresh={() => scores.refetch()}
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
              <Report
                report={dishRatingsReport(view.data.rows, view.data.minRatings)}
                minRatings={view.data.minRatings}
              />
            );
        }
      }}
    </AdminScreen>
  );
};

export default RatingsScreen;
