import Link from 'next/link';
import { BlogTile } from '@/components/blog/BlogTile';
import { getPost } from '@/lib/blog/posts';
import type { Post } from '@/lib/blog/types';

const TIP_SLUGS = [
  'protein-at-ut-dining-halls',
  'meal-plan',
  'microwaves-on-campus',
  'find-a-dish-at-every-dining-hall',
];

export function HomeTips() {
  const tips = TIP_SLUGS.map(getPost)
    .filter((post): post is Post => post !== undefined)
    .slice(0, 3);
  return (
    <section className="mx-auto mt-16 max-w-290 px-6 md:mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-[clamp(32px,5vw,44px)] leading-none font-bold tracking-[-0.04em]">
          Get more out of it
        </h2>
        <Link
          href="/blog/"
          className="text-accent-text font-semibold transition-opacity hover:opacity-80"
        >
          All tips
        </Link>
      </div>
      <div className="mt-7 grid grid-cols-1 gap-4 md:auto-rows-[400px] md:grid-cols-6">
        {tips.map((post) => (
          <BlogTile key={post.slug} post={post} size="small" halls={[]} headingLevel="h3" />
        ))}
      </div>
    </section>
  );
}
