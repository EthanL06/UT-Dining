import { YEAR_IN_FOOD_COLORS } from '@ut-dining/core/year-in-food';
import Link from 'next/link';
import { postHref } from '@/lib/blog/posts';
import type { Post, YearStat } from '@/lib/blog/types';
import { yearFontClass } from '@/lib/year-fonts';

type YearTileProps = {
  post: Post;
  stats: YearStat[];
  featured: boolean;
  heading: 'h2' | 'h3';
  className: string;
};

const CREAM = YEAR_IN_FOOD_COLORS.text;

export function YearTile({ post, stats, featured, heading: Heading, className }: YearTileProps) {
  const shown = featured ? stats : stats.slice(0, 2);
  return (
    <Link
      href={postHref(post)}
      className={`reveal @container flex flex-col justify-between gap-10 overflow-hidden rounded-[28px] p-7 select-none ${featured ? 'md:p-9' : ''} ${className} ${yearFontClass}`}
      style={{
        backgroundColor: YEAR_IN_FOOD_COLORS.background,
        backgroundImage: 'url(/year-in-food/grain.png)',
        backgroundSize: '128px 128px',
        color: CREAM,
      }}
    >
      <div>
        <Heading
          className={
            featured
              ? 'font-[family-name:var(--font-year-question)] text-[44px] leading-[0.96] md:text-[72px]'
              : 'font-[family-name:var(--font-year-question)] text-[34px] leading-[0.96]'
          }
        >
          {post.title}
        </Heading>
        {featured && (
          <p className="mt-4 max-w-120 font-[family-name:var(--font-year-body)] text-[17px] leading-normal md:text-[19px]">
            {post.dek}
          </p>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-6">
        {shown.map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col-reverse justify-end pt-2"
            style={{ borderTop: `2px solid ${CREAM}` }}
          >
            <dt className="mt-1 font-[family-name:var(--font-year-body)] text-[15px] leading-snug md:text-[17px]">
              {stat.label}
            </dt>
            <dd
              className={
                featured
                  ? 'font-[family-name:var(--font-year-big)] text-[40px] leading-none md:text-[80px]'
                  : 'font-[family-name:var(--font-year-big)] text-[40px] leading-none'
              }
            >
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </Link>
  );
}
