import { Fragment } from 'react';
import { hourRanges } from '@/lib/place-page';

export function HoursText({ hours }: { hours: string }) {
  const ranges = hourRanges(hours);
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
