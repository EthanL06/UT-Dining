import { Card, SimpleGrid, Skeleton, Stack } from '@mantine/core';

export default function UsersLoading() {
  return (
    <Stack component="main" py="md" px="lg" gap="lg" maw={1280} aria-label="Loading app users">
      <Stack gap={8}>
        <Skeleton height={36} width={200} />
        <Skeleton height={16} width={260} />
      </Stack>
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        {['day', 'week', 'month'].map((span) => (
          <Card key={span} withBorder radius="md" padding="md">
            <Skeleton height={14} width={110} />
            <Skeleton height={32} width={90} mt={10} />
          </Card>
        ))}
      </SimpleGrid>
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        {['daily', 'versions'].map((card) => (
          <Card key={card} withBorder radius="md" padding="lg">
            <Skeleton height={18} width={160} mb="md" />
            <Skeleton height={140} />
          </Card>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
