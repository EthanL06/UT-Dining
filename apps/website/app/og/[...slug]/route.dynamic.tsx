import { BRAND_COLORS, parseSharePath } from '@ut-dining/core';
import { ImageResponse } from 'next/og';
import { formatDay, getShareView, type ShareView } from '@/lib/share-data';

export const revalidate = 300;

const ORANGE = BRAND_COLORS.burntOrange;
const NIGHT = '#1C1C1E';
const SIZE = { width: 1200, height: 630 };

type Font = { name: string; data: ArrayBuffer; weight: 400 | 700; style: 'normal' };

const loadFont = async (weight: 400 | 700): Promise<Font | null> => {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Inter+Tight:wght@${weight}`, {
        next: { revalidate: 86_400 },
      })
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) return null;
    const data = await (await fetch(url, { next: { revalidate: 86_400 } })).arrayBuffer();
    return { name: 'Inter Tight', data, weight, style: 'normal' };
  } catch {
    return null;
  }
};

const Brand = ({ color }: { color: string }) => (
  <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, color }}>UT Dining</div>
);

const DishCard = ({ view }: { view: Extract<ShareView, { kind: 'dish' }> }) => {
  const facts = [
    view.dish.calories ? `${view.dish.calories} cal` : null,
    view.dish.protein ? `${view.dish.protein} protein` : null,
    ...view.dish.tags,
  ].filter(Boolean);
  return (
    <div
      style={{
        ...SIZE,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '64px 72px',
        background: ORANGE,
        color: '#FFFFFF',
      }}
    >
      <div style={{ display: 'flex', fontSize: 36, opacity: 0.9 }}>
        {`${view.place.name} · ${view.meal} · ${formatDay(view.date)}`}
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: view.dish.name.length > 28 ? 84 : 108,
          fontWeight: 700,
          lineHeight: 1,
          letterSpacing: -3,
        }}
      >
        {view.dish.name}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', fontSize: 36, fontWeight: 700 }}>{facts.join(' · ')}</div>
        <Brand color="#FFFFFF" />
      </div>
    </div>
  );
};

const NightCard = ({
  eyebrow,
  title,
  status,
  rows,
}: {
  eyebrow: string;
  title: string;
  status: { open: boolean; label: string } | null;
  rows: string[];
}) => (
  <div
    style={{
      ...SIZE,
      display: 'flex',
      gap: 48,
      padding: '64px 72px',
      background: NIGHT,
      color: '#FFFFFF',
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', width: 440, gap: 18 }}>
      <div style={{ display: 'flex', fontSize: 32, color: '#FF9F45' }}>{eyebrow}</div>
      <div
        style={{
          display: 'flex',
          fontSize: title.length > 14 ? 72 : 88,
          fontWeight: 700,
          lineHeight: 1,
          letterSpacing: -2,
        }}
      >
        {title}
      </div>
      <div style={{ display: 'flex', flexGrow: 1 }} />
      {status && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 30 }}>
          <div
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              background: status.open ? '#30D158' : '#8E8E93',
            }}
          />
          {status.label}
        </div>
      )}
      <Brand color="#FFFFFF" />
    </div>
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 22,
        flexGrow: 1,
        padding: '28px 36px',
        borderRadius: 32,
        background: 'rgba(255,255,255,0.08)',
        fontSize: 32,
      }}
    >
      {rows.map((row, index) => (
        <div
          key={row}
          style={{
            display: 'flex',
            color:
              index === rows.length - 1 && row.startsWith('+')
                ? 'rgba(255,255,255,0.6)'
                : '#FFFFFF',
          }}
        >
          {row}
        </div>
      ))}
    </div>
  </div>
);

const card = (view: ShareView) => {
  switch (view.kind) {
    case 'dish':
      return <DishCard view={view} />;
    case 'menu': {
      const total = view.categories.reduce((sum, category) => sum + category.dishes.length, 0);
      const shown = view.categories.flatMap((category) => category.dishes.slice(0, 1)).slice(0, 5);
      const more = total - shown.length;
      return (
        <NightCard
          eyebrow={`${view.meal} · ${formatDay(view.date)}`}
          title={view.place.name}
          status={null}
          rows={more > 0 ? [...shown, `+${more} more`] : shown}
        />
      );
    }
    case 'place':
      return (
        <NightCard
          eyebrow="Today"
          title={view.place.name}
          status={{
            open: view.place.openNow,
            label: view.place.openNow ? 'Open now' : 'Closed now',
          }}
          rows={[...view.place.todayHours.split(', '), view.place.address].filter(Boolean)}
        />
      );
    case 'missing':
      return (
        <div
          style={{
            ...SIZE,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: ORANGE,
          }}
        >
          <div style={{ display: 'flex', fontSize: 120, fontWeight: 700, color: '#FFFFFF' }}>
            UT Dining
          </div>
        </div>
      );
  }
};

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const target = parseSharePath(`/${slug.join('/')}`);
  const view: ShareView = target ? await getShareView(target) : { kind: 'missing' };
  const fonts = (await Promise.all([loadFont(400), loadFont(700)])).filter(
    (font): font is Font => font !== null,
  );
  return new ImageResponse(card(view), {
    ...SIZE,
    fonts,
    headers: {
      'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
