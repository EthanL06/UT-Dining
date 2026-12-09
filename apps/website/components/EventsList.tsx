import { CalendarDays, CalendarPlus } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { EventCard, EventDay } from '@/lib/events';

const EventPlaces = ({ card }: { card: EventCard }) => {
  if (card.places.length === 0) return card.locationText;
  return (
    <>
      {card.places.map((place, index) => (
        <span key={place.name}>
          {index > 0 && ', '}
          {place.href ? (
            <Link href={place.href} className="hover:text-accent-text transition-colors">
              {place.name}
            </Link>
          ) : (
            place.name
          )}
        </span>
      ))}
    </>
  );
};

const EventItem = ({ card }: { card: EventCard }) => {
  const where = card.places.length > 0 || card.locationText;
  return (
    <article id={card.anchor} className="flex scroll-mt-24 flex-col gap-4 p-4 sm:flex-row sm:gap-5">
      {card.image ? (
        <Image
          unoptimized
          src={card.image.url}
          alt={card.image.alt}
          width={160}
          height={120}
          loading="lazy"
          className="bg-accent-soft aspect-4/3 w-full shrink-0 rounded-[16px] object-cover sm:w-40"
        />
      ) : (
        <div className="bg-accent-soft text-accent-text hidden aspect-4/3 w-40 shrink-0 place-items-center rounded-[16px] sm:grid">
          <CalendarDays size={32} fill="currentColor" fillOpacity={0.3} aria-hidden />
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-1.5">
        <h3 className="text-[19px] leading-snug font-semibold">{card.title}</h3>
        <p className="text-muted text-[15px]">
          {card.times}
          {where && ' · '}
          <EventPlaces card={card} />
        </p>
        {card.description && (
          <p className="text-muted line-clamp-3 text-[15px] leading-relaxed">{card.description}</p>
        )}
        <div className="mt-1.5 flex flex-wrap gap-2">
          {card.calendarUrl && (
            <a
              href={card.calendarUrl}
              className="press bg-accent inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-semibold text-white"
            >
              <CalendarPlus size={16} strokeWidth={2.25} aria-hidden />
              Add to Calendar
            </a>
          )}
          <a
            href={card.sourceUrl}
            className="press bg-accent-soft text-accent-text inline-flex items-center rounded-full px-4 py-2 text-[15px] font-semibold"
          >
            More Details
          </a>
        </div>
      </div>
    </article>
  );
};

export function EventsList({ days }: { days: EventDay[] }) {
  if (days.length === 0) {
    return (
      <div className="bg-tile flex flex-col items-center gap-2 rounded-[22px] px-6 py-12 text-center">
        <CalendarDays
          size={40}
          fill="currentColor"
          fillOpacity={0.3}
          aria-hidden
          className="text-muted"
        />
        <h2 className="text-[20px] font-semibold">No Events Coming Up</h2>
        <p className="text-muted text-[16px]">UT usually posts events about a week ahead.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      {days.map((day) => (
        <section key={day.date} aria-label={day.label} className="flex gap-3 sm:gap-5">
          <div className="flex w-11 shrink-0 flex-col items-center pt-3 sm:w-14">
            <span className="text-accent-text text-[12px] font-semibold tracking-wide">
              {day.weekday}
            </span>
            <span className="text-[26px] leading-tight font-bold tracking-[-0.02em]">
              {day.day}
            </span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 className="text-muted pt-1 text-[14px] font-semibold">{day.label}</h2>
            <div className="bg-tile divide-line divide-y overflow-hidden rounded-[22px]">
              {day.cards.map((card) => (
                <EventItem key={card.key} card={card} />
              ))}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
