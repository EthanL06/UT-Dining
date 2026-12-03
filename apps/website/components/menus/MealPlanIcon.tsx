import { ChefHat } from 'lucide-react';

const HAT_TOP =
  'M18 15.4v-.75c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041v.751Z';
const HAT_BRIM = 'M6 18.6h12V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1Z';

type Props = {
  size: number;
  filled: boolean;
  className?: string;
};

export function MealPlanIcon({ size, filled, className }: Props) {
  if (!filled) return <ChefHat size={size} className={className} aria-hidden />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d={HAT_TOP} />
      <path d={HAT_BRIM} />
    </svg>
  );
}
