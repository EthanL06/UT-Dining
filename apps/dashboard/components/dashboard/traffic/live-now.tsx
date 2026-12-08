'use client';
import { Group, Skeleton, Text } from '@mantine/core';
import { LIVE_REFRESH_MS, type LiveQueryState, type LiveReport, liveView } from '@ut-dining/core';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export function LiveNow({ load }: { load: () => Promise<LiveReport | null> }) {
  const [query, setQuery] = useState<LiveQueryState>({ status: 'pending' });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      if (document.hidden) return;
      const data = await load().catch(() => null);
      if (stopped) return;
      setQuery(data ? { status: 'success', data } : { status: 'error' });
      timer = setTimeout(tick, LIVE_REFRESH_MS);
    };
    const onVisible = () => {
      clearTimeout(timer);
      if (!document.hidden) void tick();
    };
    void tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const view = liveView(query);
  return (
    <Group
      gap={8}
      wrap="nowrap"
      className="h-9 min-w-56 rounded-full border border-gray-200 bg-white px-3"
      aria-live="polite"
    >
      <span className="relative flex size-2.5 shrink-0">
        <span
          className={cn(
            'absolute inline-flex size-full rounded-full opacity-60 motion-safe:animate-ping',
            view.kind === 'ready' ? 'bg-green-500' : 'hidden',
          )}
        />
        <span
          className={cn(
            'relative inline-flex size-2.5 rounded-full',
            view.kind === 'ready' ? 'bg-green-600' : 'bg-gray-300',
          )}
        />
      </span>
      {view.kind === 'loading' ? (
        <Skeleton height={14} width={150} radius="sm" />
      ) : (
        <Text fz="sm" className="whitespace-nowrap">
          <Text span fw={700} className="tabular-nums">
            {view.value}
          </Text>{' '}
          <Text span c="dimmed" fz="sm">
            {view.label}
          </Text>
        </Text>
      )}
    </Group>
  );
}
