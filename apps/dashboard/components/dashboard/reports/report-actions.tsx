'use client';

import { Button, Group, Text } from '@mantine/core';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { setReportsStatus } from '@/app/(private)/dashboard/reports/action';
import type { ReportStatus } from '@/lib/reports/reports';

export function ReportActions({ ids, status }: { ids: number[]; status: ReportStatus }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const apply = (next: ReportStatus) =>
    startTransition(async () => {
      const result = await setReportsStatus(ids, next);
      if (result.success) {
        setError(null);
        router.refresh();
      } else {
        setError(`Couldn't update these reports: ${result.message}`);
      }
    });

  return (
    <Group gap="xs" wrap="nowrap">
      {error && (
        <Text fz="sm" c="red">
          {error}
        </Text>
      )}
      {status === 'open' ? (
        <>
          <Button variant="default" disabled={pending} onClick={() => apply('dismissed')}>
            Dismiss
          </Button>
          <Button color="UTColors" loading={pending} onClick={() => apply('resolved')}>
            {ids.length > 1 ? `Resolve ${ids.length}` : 'Resolve'}
          </Button>
        </>
      ) : (
        <Button variant="default" loading={pending} onClick={() => apply('open')}>
          Reopen
        </Button>
      )}
    </Group>
  );
}
