import type { Metadata } from 'next';
import { EventsList } from '@/components/EventsList';
import { SiteFooter } from '@/components/SiteFooter';
import { getEventDays } from '@/lib/events';
import { pageMetadata } from '@/lib/site';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'Dining Events',
  description:
    'Late Night Breakfast, farm stands, tastings and other food events at UT Austin dining halls, today and coming up.',
  path: '/events/',
});

export default async function EventsPage() {
  const days = await getEventDays();

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-3xl px-6 pt-16 pb-10">
        <h1 className="text-[clamp(40px,6vw,64px)] leading-none font-bold tracking-[-0.04em]">
          Events
        </h1>
        <p className="text-muted mt-4 mb-10 text-[19px]">Food events at UT, today and coming up.</p>
        <EventsList days={days} />
      </main>

      <SiteFooter />
    </div>
  );
}
