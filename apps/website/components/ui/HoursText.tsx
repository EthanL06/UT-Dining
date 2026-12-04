import { Fragment } from 'react';
import { hourRanges } from '@/lib/place-page';

export function HoursText({ hours, stacked }: { hours: string; stacked?: boolean }) {
  const ranges = hourRanges(hours);
  if (stacked) {
    return (
      <span className="flex flex-col">
        {ranges.map((range) => (
          <span key={range} className="whitespace-nowrap">
            {range}
          </span>
        ))}
      </span>
    );
  }
  return (
    <>
      {ranges.map((range, index) => (
        <Fragment key={range}>
          <span className="whitespace-nowrap">{range}</span>
          {index < ranges.length - 1 ? ', ' : null}
        </Fragment>
      ))}
    </>
  );
}
