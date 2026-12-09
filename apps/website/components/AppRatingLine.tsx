import { Star } from 'lucide-react';
import type { AppRating } from '@/lib/app-rating';
import { APP_STORE_URL } from '@/lib/site';

export function AppRatingLine({ rating }: { rating: AppRating }) {
  return (
    <a
      href={APP_STORE_URL}
      className="text-muted hover:text-ink inline-flex items-center gap-1.5 text-[15px] transition-colors"
    >
      <Star size={15} className="fill-current text-[#f5a623]" aria-hidden />
      <span>
        <span className="text-ink font-semibold">{rating.rating}</span> on the App Store ·{' '}
        {rating.count} ratings
      </span>
    </a>
  );
}
