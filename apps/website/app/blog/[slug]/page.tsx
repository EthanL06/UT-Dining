import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PostBody } from '@/components/blog/PostBody';
import { JsonLd } from '@/components/JsonLd';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { formatPostDate } from '@/lib/blog/dates';
import { getDiningHalls } from '@/lib/blog/dining-halls';
import { getPost, postHref, posts } from '@/lib/blog/posts';
import { postStructuredData } from '@/lib/blog/structured-data';
import { APP_STORE_URL, pageMetadata } from '@/lib/site';

export const revalidate = 3600;
export const dynamicParams = false;

const linkClass = 'text-accent rounded-full bg-white px-5 py-3.5 font-semibold hover:opacity-90';

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  return pageMetadata({
    title: post.title,
    description: post.description,
    path: postHref(post),
    publishedTime: post.date,
  });
}

export default async function PostPage({ params }: Params) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const halls = post.body.kind === 'diningHalls' ? await getDiningHalls() : [];

  return (
    <div className="min-h-screen">
      <JsonLd data={postStructuredData(post)} />
      <SiteHeader current="blog" />

      <main className="mx-auto max-w-290 px-6 pt-12 pb-6">
        <Link href="/blog/" className="text-muted hover:text-accent-text text-sm">
          Blog / {post.category}
        </Link>
        <h1 className="mt-3.5 max-w-220 text-[clamp(40px,6vw,64px)] leading-none font-bold tracking-[-0.045em]">
          {post.title}
        </h1>
        <p className="text-muted mt-4 text-[19px]">{post.dek}</p>
        <p className="text-muted mt-2 text-sm">
          <time dateTime={post.date}>{formatPostDate(post.date)}</time>
        </p>

        <div className="mt-10">
          <PostBody body={post.body} halls={halls} />
        </div>

        <section className="bg-accent mt-4 flex flex-wrap items-center justify-between gap-6 rounded-[28px] p-8 text-white md:p-11">
          <h2 className="max-w-140 text-[28px] leading-[1.1] font-bold tracking-tight md:text-[30px]">
            {post.next.title}
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {post.next.links.map((link) =>
              link.href.startsWith('/') ? (
                <Link key={link.href} href={link.href} className={linkClass}>
                  {link.label}
                </Link>
              ) : (
                <a key={link.href} href={link.href} className={linkClass}>
                  {link.label}
                </a>
              ),
            )}
            <a
              href={APP_STORE_URL}
              className="bg-strong text-on-strong rounded-full px-5 py-3.5 font-semibold hover:opacity-90"
            >
              Get UT Dining
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
