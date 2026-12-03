import { useQuery } from '@tanstack/react-query';
import { fetchMenuCalendar } from '~/services/database/database';
import { useMenuCalendarStore } from '~/store/useMenuCalendarStore';

const CALENDAR_STALE_MS = 15 * 60 * 1000;

export function useMenuCalendar() {
  const calendar = useMenuCalendarStore((state) => state.calendar);
  useQuery({
    queryKey: ['menuCalendar'],
    queryFn: async () => {
      const days = await fetchMenuCalendar();
      useMenuCalendarStore.getState().setCalendar(days);
      return days.length;
    },
    staleTime: CALENDAR_STALE_MS,
    networkMode: 'online',
    retry: 1,
  });
  return calendar;
}
