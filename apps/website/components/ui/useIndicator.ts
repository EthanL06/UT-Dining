'use client';

import { type CSSProperties, type RefObject, useLayoutEffect, useRef, useState } from 'react';

type Indicator =
  | { status: 'hidden' }
  | { status: 'shown'; x: number; y: number; width: number; height: number; slide: boolean };

export function useIndicator<T extends HTMLElement>(
  selector: string,
  selected: unknown,
  shared?: RefObject<T | null>,
) {
  const own = useRef<T>(null);
  const ref = shared ?? own;
  const [indicator, setIndicator] = useState<Indicator>({ status: 'hidden' });

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || selected === undefined) {
      setIndicator({ status: 'hidden' });
      return;
    }
    const measure = (slide: boolean) => {
      const target = root.querySelector<HTMLElement>(selector);
      setIndicator((previous) =>
        target && target.offsetWidth > 0
          ? {
              status: 'shown',
              x: target.offsetLeft,
              y: target.offsetTop,
              width: target.offsetWidth,
              height: target.offsetHeight,
              slide: slide && previous.status === 'shown',
            }
          : { status: 'hidden' },
      );
    };
    measure(true);
    const observer = new ResizeObserver(() => measure(false));
    observer.observe(root);
    for (const child of root.children) observer.observe(child);
    return () => observer.disconnect();
  }, [ref, selector, selected]);

  const style: CSSProperties | undefined =
    indicator.status === 'shown'
      ? {
          width: indicator.width,
          height: indicator.height,
          translate: `${indicator.x}px ${indicator.y}px`,
          transitionDuration: indicator.slide ? undefined : '0s',
        }
      : undefined;

  return { ref, shown: indicator.status === 'shown', style };
}
