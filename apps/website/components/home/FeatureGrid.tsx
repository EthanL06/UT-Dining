import Image from 'next/image';
import { AllergiesMockup, RatingsMockup, WidgetsMockup } from '@/components/home/Mockups';
import type { Tile, TileSize, TileTone, TileVisual } from '@/components/home/tiles';
import { tiles } from '@/components/home/tiles';
import { Phone } from '@/components/Phone';
import { asset } from '@/lib/site';

const sizeClass: Record<TileSize, string> = {
  hero: 'md:col-span-4 md:row-span-2 md:flex-row md:p-9',
  half: 'md:col-span-3 md:flex-row',
  third: 'md:col-span-2',
};

const toneClass: Record<TileTone, string> = {
  plain: 'bg-tile text-ink',
  accent: 'bg-accent text-white',
  strong: 'bg-strong text-on-strong',
};

const bodyToneClass: Record<TileTone, string> = {
  plain: 'text-muted',
  accent: 'text-on-accent-muted',
  strong: 'text-on-strong-muted',
};

function Shot({ visual, size }: { visual: Extract<TileVisual, { kind: 'shot' }>; size: TileSize }) {
  const narrow = visual.size === 'narrow';
  const frame = narrow
    ? 'h-64 w-36 self-center md:h-auto md:flex-1'
    : size === 'half'
      ? 'h-64 md:h-auto md:w-70 md:shrink-0'
      : 'h-64 md:h-auto md:flex-1';
  return (
    <div
      className={`border-bezel overflow-hidden rounded-[30px] border-[6px] bg-white select-none ${frame}`}
    >
      <Image
        src={asset(visual.src)}
        alt={visual.alt}
        width={narrow ? 452 : 603}
        height={narrow ? 586 : 1311}
        sizes="(min-width: 768px) 320px, 90vw"
        className={`block h-full w-full object-cover ${visual.focus}`}
      />
    </div>
  );
}

function TileVisualView({ tile }: { tile: Tile }) {
  const { visual } = tile;
  switch (visual.kind) {
    case 'phone':
      return (
        <Phone
          src={visual.src}
          alt={visual.alt}
          preload
          className="mx-auto w-60 shrink-0 md:w-67 md:self-center"
        />
      );
    case 'shot':
      return <Shot visual={visual} size={tile.size} />;
    case 'widgets':
      return <WidgetsMockup />;
    case 'ratings':
      return <RatingsMockup />;
    case 'allergies':
      return <AllergiesMockup />;
  }
}

function FeatureTile({ tile }: { tile: Tile }) {
  const hero = tile.size === 'hero';
  return (
    <article
      className={`reveal flex flex-col gap-4 overflow-hidden rounded-[28px] p-6 ${sizeClass[tile.size]} ${toneClass[tile.tone]}`}
    >
      <div className={tile.size === 'third' ? '' : 'min-w-0 md:flex-1'}>
        <h3 className={`font-bold tracking-tight ${hero ? 'text-[30px]' : 'text-[22px]'}`}>
          {tile.title}
        </h3>
        <p
          className={`mt-1 leading-normal ${bodyToneClass[tile.tone]} ${hero ? 'text-[17px]' : ''}`}
        >
          {tile.body}
        </p>
      </div>
      <TileVisualView tile={tile} />
    </article>
  );
}

export function FeatureGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 md:auto-rows-[340px] md:grid-cols-6">
      {tiles.map((tile) => (
        <FeatureTile key={tile.title} tile={tile} />
      ))}
    </div>
  );
}
