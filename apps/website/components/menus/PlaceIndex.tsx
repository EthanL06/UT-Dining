import Link from 'next/link';
import { HoursText } from '@/components/ui/HoursText';
import { mealPreviews, type PlacePage, placePath } from '@/lib/place-page';

const GROUPS = [
  { kind: 'dining-hall', title: 'Dining Halls' },
  { kind: 'other', title: 'Cafés, Markets and Food Trucks' },
] as const;

export function PlaceIndex({ places }: { places: PlacePage[] }) {
  if (places.length === 0) return null;
  return (
    <section className="mx-auto flex max-w-360 flex-col gap-8 px-6 pt-4 pb-16">
      <h2 className="text-[clamp(26px,3vw,32px)] font-bold tracking-[-0.02em]">
        Hours and Menus for Every Place
      </h2>
      {GROUPS.map((group) => {
        const members = places.filter((place) => place.kind === group.kind);
        if (members.length === 0) return null;
        return (
          <div key={group.kind} className="flex flex-col gap-3">
            <h3 className="text-muted text-[15px] font-semibold">{group.title}</h3>
            <ul className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {members.map((place) => (
                <li key={place.slug} className="flex flex-col py-2">
                  <Link
                    href={placePath(place)}
                    className="hover:text-accent-text self-start text-[16px] font-semibold"
                  >
                    {place.hasMenus ? `${place.name} Menu` : place.name}
                  </Link>
                  <span className="text-muted text-[14px]">
                    Today: <HoursText hours={place.todayHours} />
                  </span>
                  {place.kind === 'dining-hall' &&
                    mealPreviews(place).map((preview) => (
                      <p key={preview.meal} className="text-muted mt-1 text-[14px]">
                        <span className="text-ink font-semibold">{preview.meal}:</span>{' '}
                        {preview.dishes.join(', ')}
                        {preview.more > 0 && ` and ${preview.more} more`}
                      </p>
                    ))}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
