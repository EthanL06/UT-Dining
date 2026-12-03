import type { Metadata } from 'next';
import { BlogTile, tileSize } from '@/components/blog/BlogTile';
import { JsonLd } from '@/components/JsonLd';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { getDiningHalls } from '@/lib/blog/dining-halls';
import { posts } from '@/lib/blog/posts';
import { blogStructuredData } from '@/lib/blog/structured-data';
import { pageMetadata } from '@/lib/site';

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: 'Blog',
  description:
    'Tips for eating well at UT Austin: dining hall hours, high-protein picks, meal planning, campus microwaves and more.',
  path: '/blog/',
});

export default async function BlogPage() {
  const halls = await getDiningHalls();

  return (
    <div className="min-h-screen">
      <JsonLd data={blogStructuredData(posts)} />
      <SiteHeader current="blog" />

      <main>
        <section className="mx-auto max-w-290 px-6 pt-16 pb-10 md:pt-18">
          <h1 className="text-[clamp(44px,7vw,72px)] leading-[0.98] font-bold tracking-[-0.045em]">
            Eat better on campus.
          </h1>
          <p className="text-muted mt-4 text-[19px]">Tips from UT Dining.</p>
        </section>

        <section className="mx-auto max-w-290 px-6">
          <div className="grid grid-cols-1 gap-4 md:auto-rows-[300px] md:grid-cols-6">
            {posts.map((post, index) => (
              <BlogTile
                key={post.slug}
                post={post}
                size={tileSize(index, posts.length)}
                halls={halls}
              />
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
