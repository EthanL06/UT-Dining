import { ThumbsUp, TriangleAlert } from 'lucide-react';

const widgets = [
  { label: 'J2 Dining', value: '57m', note: 'left for dinner' },
  { label: 'Favorites', value: '3', note: 'on menus today' },
];

const ratings = [
  { name: 'Chicken Tikka Masala', score: '94%' },
  { name: 'Beef Lasagna', score: '81%' },
  { name: 'Jasmine Rice', score: '67%' },
];

const allergyRows = [
  { name: 'Pad Thai', facts: '560 kcal · 18g protein', warning: 'Contains peanuts' },
  { name: 'Grilled Chicken Breast', facts: '240 kcal · 38g protein', warning: null },
  { name: 'Shrimp Fried Rice', facts: '430 kcal · 19g protein', warning: 'Contains shellfish' },
];

export function WidgetsMockup() {
  return (
    <div aria-hidden className="grid grid-cols-2 gap-3 select-none md:mt-auto">
      {widgets.map((widget) => (
        <div
          key={widget.label}
          className="bg-tile text-ink flex h-32 flex-col justify-between rounded-[20px] p-3"
        >
          <span className="text-accent-text text-xs font-bold">{widget.label}</span>
          <span>
            <strong className="block text-[26px] tracking-[-0.02em]">{widget.value}</strong>
            <span className="text-muted text-[11px]">{widget.note}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function RatingsMockup() {
  return (
    <div
      aria-hidden
      className="bg-bg flex flex-1 flex-col justify-center gap-2 rounded-[22px] p-3 select-none"
    >
      {ratings.map((rating) => (
        <div
          key={rating.name}
          className="bg-tile flex items-center justify-between gap-2.5 rounded-[14px] px-3.5 py-3"
        >
          <strong className="truncate text-[15px]">{rating.name}</strong>
          <span className="text-muted inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold">
            <ThumbsUp size={15} strokeWidth={2} />
            {rating.score}
          </span>
        </div>
      ))}
    </div>
  );
}

export function AllergiesMockup() {
  return (
    <div
      aria-hidden
      className="bg-bg flex flex-1 flex-col justify-center gap-2 rounded-[22px] p-3 select-none"
    >
      {allergyRows.map((row) => (
        <div key={row.name} className="bg-tile rounded-[14px] px-3.5 py-2.5">
          <strong className="block text-[15px]">{row.name}</strong>
          <span className="text-muted block text-xs">{row.facts}</span>
          {row.warning && (
            <span className="text-danger mt-0.5 flex items-center gap-1.5 text-[13px] font-semibold">
              <TriangleAlert size={13} strokeWidth={2.2} />
              {row.warning}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
