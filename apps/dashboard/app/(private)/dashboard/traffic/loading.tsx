import { Card, SimpleGrid, Skeleton, Stack } from '@mantine/core';

export default function TrafficLoading() {
  return (
    <Stack component="main" py="md" px="lg" gap="lg" maw={1280} aria-label="Loading traffic">
      <Skeleton height={36} width={160} />
      <Card withBorder radius="md" padding={0}>
        <SimpleGrid cols={{ base: 2, md: 4 }} spacing={0}>
          {['people', 'opens', 'views', 'web'].map((metric) => (
            <Stack key={metric} gap={8} px={20} py={16}>
              <Skeleton height={12} width={90} />
              <Skeleton height={28} width={110} />
              <Skeleton height={12} width={100} />
            </Stack>
          ))}
        </SimpleGrid>
        <Stack p="lg" gap="sm">
          <Skeleton height={28} />
          <Skeleton height={324} />
        </Stack>
      </Card>
      <Card withBorder radius="md" padding="lg">
        <Skeleton height={18} width={220} mb="md" />
        <Skeleton height={290} />
      </Card>
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        {['places', 'dishes'].map((card) => (
          <Card key={card} withBorder radius="md" padding="lg">
            <Skeleton height={18} width={160} mb="md" />
            <Skeleton height={240} />
          </Card>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
