import Link from 'next/link';
import { Phone } from '@/components/Phone';
import type { DiningHall } from '@/lib/blog/hours';
import { postHref } from '@/lib/blog/posts';
import type { Post } from '@/lib/blog/types';
import { DataCover } from './DataCover';
import { mutedToneClass, toneClass } from './tone';
import { YearTile } from './YearTile';

export type TileSize = 'featured' | 'small' | 'half' | 'wide';

const spanClass: Record<TileSize, string> = {
  featured: 'md:col-span-4 md:row-span-2',
  small: 'md:col-span-2',
  half: 'md:col-span-3',
  wide: 'md:col-span-6',
};

type BlogTileProps = {
  post: Post;
  size: TileSize;
  halls: DiningHall[];
  headingLevel?: 'h2' | 'h3';
};

export function BlogTile({ post, size, halls, headingLevel = 'h2' }: BlogTileProps) {
  const Heading = headingLevel;
  const featured = size === 'featured';
  const { cover } = post;
  const tone = cover.tone;
  const heading = (
    <>
      <p className={`text-[13px] font-semibold ${mutedToneClass[tone]}`}>{post.category}</p>
      <Heading
        className={`mt-1.5 font-bold tracking-tight ${featured ? 'text-[30px] leading-[1.05] md:text-[34px]' : 'text-[22px] leading-[1.1]'}`}
      >
        {post.title}
      </Heading>
      {featured && (
        <p className={`mt-3 text-[17px] leading-normal ${mutedToneClass[tone]}`}>{post.dek}</p>
      )}
    </>
  );

  if (cover.kind === 'year') {
    return (
      <YearTile
        post={post}
        stats={cover.stats}
        featured={featured}
        heading={Heading}
        className={spanClass[size]}
      />
    );
  }

  if (cover.kind === 'phone') {
    const beside = size !== 'small';
    return (
      <Link
        href={postHref(post)}
        className={`reveal group relative block overflow-hidden rounded-[28px] md:h-auto ${featured ? 'h-110' : 'h-85'} ${spanClass[size]} ${toneClass[tone]}`}
      >
        <div className={`p-7 ${beside ? 'md:max-w-[48%]' : ''} ${featured ? 'md:p-9' : ''}`}>
          {heading}
        </div>
        <Phone
          src={cover.src}
          alt={cover.alt}
          preload={featured}
          className={
            featured
              ? 'ease-spring absolute top-44 left-1/2 w-60 -translate-x-1/2 transition-transform duration-500 group-hover:-translate-y-2 md:top-20 md:left-[66%] md:w-72'
              : beside
                ? 'ease-spring absolute top-36 left-1/2 w-55 -translate-x-1/2 transition-transform duration-500 group-hover:-translate-y-2 md:top-9 md:left-[72%] md:w-50'
                : 'ease-spring absolute top-36 left-1/2 w-55 -translate-x-1/2 transition-transform duration-500 group-hover:-translate-y-2'
          }
        />
      </Link>
    );
  }

  const wide = size === 'wide';
  return (
    <Link
      href={postHref(post)}
      className={`reveal flex flex-col gap-7 overflow-hidden rounded-[28px] p-7 md:min-h-64 ${wide ? 'md:flex-row md:justify-between' : ''} ${spanClass[size]} ${toneClass[tone]}`}
    >
      <div>{heading}</div>
      <div className={wide ? 'mt-auto md:w-1/2 md:max-w-xl' : 'mt-auto'}>
        <DataCover cover={cover} halls={halls} />
      </div>
    </Link>
  );
}

export function tileSize(index: number, total: number): TileSize {
  if (index === 0) return 'featured';
  if (index <= 2) return 'small';
  const isLastOdd = index === total - 1 && (total - 3) % 2 === 1;
  return isLastOdd ? 'wide' : 'half';
}
