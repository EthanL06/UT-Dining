import {
  Card,
  SimpleGrid,
  Stack,
  Table,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
  Title,
} from '@mantine/core';
import {
  type AdminDishScoreRow,
  type DishSwing,
  dishRatingsReport,
  formatUsers,
  type RankedDish,
  rankedFooter,
  SWING_MIN_CHANGE,
  SWING_MIN_LAST_DAY,
} from '@ut-dining/core';
import { MinRatingsForm } from '@/components/dashboard/ratings/min-ratings-form';
import { CountCard, UsersCard } from '@/components/dashboard/users/users-parts';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const DishTable = ({ dishes, empty }: { dishes: RankedDish[]; empty: string }) =>
  dishes.length === 0 ? (
    <Text fz="sm" c="dimmed">
      {empty}
    </Text>
  ) : (
    <Table verticalSpacing={6} fz="sm">
      <TableThead>
        <TableTr>
          <TableTh>Dish</TableTh>
          <TableTh>Place</TableTh>
          <TableTh ta="right">Liked</TableTh>
          <TableTh ta="right">Ratings</TableTh>
        </TableTr>
      </TableThead>
      <TableTbody>
        {dishes.map((dish) => (
          <TableTr key={dish.key}>
            <TableTd tt="capitalize">{dish.dish}</TableTd>
            <TableTd c="dimmed">{dish.place}</TableTd>
            <TableTd ta="right">{dish.percent}%</TableTd>
            <TableTd ta="right">{formatUsers(dish.total)}</TableTd>
          </TableTr>
        ))}
      </TableTbody>
    </Table>
  );

const SwingTable = ({ swings }: { swings: DishSwing[] }) =>
  swings.length === 0 ? (
    <Text fz="sm" c="dimmed">
      No sudden swings in the last day.
    </Text>
  ) : (
    <Table verticalSpacing={6} fz="sm">
      <TableThead>
        <TableTr>
          <TableTh>Dish</TableTh>
          <TableTh>Place</TableTh>
          <TableTh ta="right">Overall</TableTh>
          <TableTh ta="right">Last day</TableTh>
          <TableTh ta="right">Last day ratings</TableTh>
        </TableTr>
      </TableThead>
      <TableTbody>
        {swings.map((swing) => (
          <TableTr key={swing.key}>
            <TableTd tt="capitalize">{swing.dish}</TableTd>
            <TableTd c="dimmed">{swing.place}</TableTd>
            <TableTd ta="right">{swing.percent}%</TableTd>
            <TableTd ta="right" c={swing.change < 0 ? 'red.7' : 'green.7'}>
              {swing.lastDayPercent}%
            </TableTd>
            <TableTd ta="right">{formatUsers(swing.lastDayTotal)}</TableTd>
          </TableTr>
        ))}
      </TableTbody>
    </Table>
  );

export default async function RatingsPage() {
  const supabase = await createClient();
  const [{ data, error }, settings] = await Promise.all([
    supabase.rpc('admin_dish_scores'),
    supabase
      .from('app_information')
      .select('min_dish_ratings')
      .order('created_at')
      .limit(1)
      .maybeSingle(),
  ]);
  const minRatings = settings.data?.min_dish_ratings ?? 1;
  const report = dishRatingsReport((data ?? []) as AdminDishScoreRow[], minRatings);

  return (
    <Stack component="main" py="md" px="lg" gap="lg" maw={1280}>
      <Stack gap={4}>
        <Title order={1}>Dish ratings</Title>
        <Text c="dimmed">Votes from accounts that voted in a burst are left out.</Text>
      </Stack>
      {error && (
        <Card withBorder radius="md" bg="red.0">
          <Text fz="sm">Ratings didn't load: {error.message}</Text>
        </Card>
      )}
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <CountCard label="Rated dishes" value={report.dishes} />
        <CountCard label="Counted votes" value={report.votes} />
        <CountCard label="Votes left out" value={report.leftOut} />
      </SimpleGrid>
      <MinRatingsForm initialValue={minRatings} />
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <UsersCard title="Most liked" footer={rankedFooter(minRatings)}>
          <DishTable dishes={report.mostLiked} empty="No dish has enough votes yet." />
        </UsersCard>
        <UsersCard title="Least liked" footer={rankedFooter(minRatings)}>
          <DishTable dishes={report.leastLiked} empty="No dish has enough votes yet." />
        </UsersCard>
      </SimpleGrid>
      <UsersCard
        title="Swings in the last day"
        footer={`Dishes whose last day differs from their score by ${SWING_MIN_CHANGE} points or more, with at least ${SWING_MIN_LAST_DAY} votes that day.`}
      >
        <SwingTable swings={report.swings} />
      </UsersCard>
    </Stack>
  );
}
