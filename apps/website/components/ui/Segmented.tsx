'use client';

import type { ReactNode } from 'react';
import { useIndicator } from './useIndicator';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
}

const TRACK = {
  bg: 'bg-bg p-0.75',
  line: 'bg-line/70 p-1',
} as const;

const SEGMENT = {
  md: 'px-4 py-2',
  sm: 'px-3 py-1.5 text-sm',
} as const;

export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  track = 'bg',
  size = 'md',
  fill = false,
}: {
  legend: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  track?: keyof typeof TRACK;
  size?: keyof typeof SEGMENT;
  fill?: boolean;
}) {
  const thumb = useIndicator<HTMLFieldSetElement>('[aria-pressed="true"]', value);
  return (
    <fieldset
      ref={thumb.ref}
      className={`relative flex rounded-full ${TRACK[track]} ${fill ? 'w-full' : ''}`}
    >
      <legend className="sr-only">{legend}</legend>
      {thumb.shown && (
        <span
          aria-hidden
          style={thumb.style}
          className="bg-tile ease-spring pointer-events-none absolute top-0 left-0 rounded-full shadow-sm transition-[translate,width] duration-400"
        />
      )}
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`press relative rounded-full aria-pressed:font-semibold ${thumb.shown ? '' : 'aria-pressed:bg-tile aria-pressed:shadow-sm'} ${SEGMENT[size]} ${fill ? 'flex-1' : ''}`}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
