import type { ReactNode } from 'react';

const LIST_CLASS = 'bg-tile divide-line divide-y rounded-[22px]';

export function GroupedList({ as = 'div', children }: { as?: 'div' | 'ul'; children: ReactNode }) {
  return as === 'ul' ? (
    <ul className={LIST_CLASS}>{children}</ul>
  ) : (
    <div className={LIST_CLASS}>{children}</div>
  );
}
