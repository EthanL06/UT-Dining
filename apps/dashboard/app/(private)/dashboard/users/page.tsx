import {
  Card,
  SimpleGrid,
  Stack,
  Table,
  TableScrollContainer,
  TableTbody,
  TableTd,
  TableTh,
  TableThead,
  TableTr,
  Text,
  Title,
} from '@mantine/core';
import {
  type AppUsers,
  appUsersNotice,
  formatUsers,
  LAUNCHES_WAITING_TEXT,
  platformName,
  type ReadyAppUsers,
  USER_SPAN_LABELS,
  VERSIONS_FOOTER,
  versionShares,
} from '@ut-dining/core';
import { EmptyState } from '@/components/dashboard/empty-state';
import {
  CountCard,
  DailyChart,
  ShareRow,
  UsersCard,
} from '@/components/dashboard/users/users-parts';
import { formatCentralDateTime, formatRelative } from '@/lib/status/format';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type UsersResult = { status: 'answered'; users: AppUsers } | { status: 'unreachable' };

const fetchUsers = async (): Promise<UsersResult> => {
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke<AppUsers>('admin-tools', {
    body: { action: 'insights' },
  });
  if (error || !data?.status) return { status: 'unreachable' };
  return { status: 'answered', users: data };
};

function ReadyUsers({ data }: { data: ReadyAppUsers }) {
  const shares = versionShares(data.versions, 'week');
  return (
    <>
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        {(['day', 'week', 'month'] as const).map((span) => (
          <CountCard key={span} label={USER_SPAN_LABELS[span]} value={data.users[span]} />
        ))}
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <UsersCard
          title="People each day"
          footer="Expo's days end at 06:00 PM Central. Today shows once it ends."
        >
          {data.daily.length === 0 ? (
            <EmptyState title="No days to show yet." />
          ) : (
            <DailyChart days={data.daily} />
          )}
        </UsersCard>

        <UsersCard title="By version, last 7 days" footer={VERSIONS_FOOTER}>
          {shares.length === 0 ? (
            <Text fz="sm" c="dimmed">
              Nobody opened the App Store app this week.
            </Text>
          ) : (
            shares.map((share) => <ShareRow key={share.version} share={share} />)
          )}
        </UsersCard>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <UsersCard title="Updates" footer="People running each update sent to the App Store app.">
          {data.updates.length === 0 ? (
            <Text fz="sm" c="dimmed">
              No updates sent to the App Store app in the last 30 days.
            </Text>
          ) : (
            <TableScrollContainer minWidth={420}>
              <Table verticalSpacing={6} fz="sm">
                <TableThead>
                  <TableTr>
                    <TableTh>Update</TableTh>
                    <TableTh>Sent</TableTh>
                    <TableTh ta="right">24 hours</TableTh>
                    <TableTh ta="right">7 days</TableTh>
                  </TableTr>
                </TableThead>
                <TableTbody>
                  {data.updates.map((update) => (
                    <TableTr key={update.group}>
                      <TableTd>{update.message || `${update.version} update`}</TableTd>
                      <TableTd c="dimmed">{formatRelative(update.createdAt)}</TableTd>
                      <TableTd ta="right">{formatUsers(update.day)}</TableTd>
                      <TableTd ta="right">{formatUsers(update.week)}</TableTd>
                    </TableTr>
                  ))}
                </TableTbody>
              </Table>
            </TableScrollContainer>
          )}
        </UsersCard>

        <UsersCard
          title="Phones, last 24 hours"
          footer={data.launches.status === 'waiting' ? LAUNCHES_WAITING_TEXT : undefined}
        >
          {data.launches.status === 'waiting' ? (
            <Text fz="sm" c="dimmed">
              Waiting for the first launches.
            </Text>
          ) : data.launches.platforms.length === 0 ? (
            <Text fz="sm" c="dimmed">
              No launches in the last day.
            </Text>
          ) : (
            <Table verticalSpacing={6} fz="sm">
              <TableTbody>
                {data.launches.platforms.map((platform) => (
                  <TableTr key={platform.label}>
                    <TableTd>{platformName(platform.label)}</TableTd>
                    <TableTd ta="right">{formatUsers(platform.users)}</TableTd>
                  </TableTr>
                ))}
              </TableTbody>
            </Table>
          )}
        </UsersCard>
      </SimpleGrid>
    </>
  );
}

function UsersBody({ result }: { result: UsersResult }) {
  if (result.status === 'unreachable') {
    return (
      <Card withBorder radius="md" bg="red.0">
        <Text fz="sm">
          The admin-tools function didn't answer. Deploy it to this Supabase project and try again.
        </Text>
      </Card>
    );
  }
  const notice = appUsersNotice(result.users);
  return (
    <>
      {notice.kind !== 'none' && (
        <Card withBorder radius="md" bg={notice.kind === 'failed' ? 'red.0' : 'gray.0'}>
          <Text fz="sm">{notice.text}</Text>
        </Card>
      )}
      {result.users.status === 'ready' && <ReadyUsers data={result.users} />}
    </>
  );
}

export default async function UsersPage() {
  const result = await fetchUsers();
  const checkedAt =
    result.status === 'answered' && result.users.status === 'ready'
      ? result.users.checkedAt
      : new Date().toISOString();

  return (
    <Stack component="main" py="md" px="lg" gap="lg" maw={1280}>
      <Stack gap={4}>
        <Title order={1}>App users</Title>
        <Text c="dimmed">From Expo. Checked {formatCentralDateTime(checkedAt)} Central.</Text>
      </Stack>
      <UsersBody result={result} />
    </Stack>
  );
}
