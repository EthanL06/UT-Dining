import type { ReactNode } from 'react';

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
  return (
    <fieldset className={`flex rounded-full ${TRACK[track]} ${fill ? 'w-full' : ''}`}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`aria-pressed:bg-tile rounded-full aria-pressed:font-semibold aria-pressed:shadow-sm ${SEGMENT[size]} ${fill ? 'flex-1' : ''}`}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
