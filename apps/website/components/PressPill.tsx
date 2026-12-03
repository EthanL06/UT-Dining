import { LinkPill } from '@/components/ui/LinkPill';
import { PRESS } from '@/lib/site';

export function PressPill() {
  return (
    <LinkPill href={PRESS.url} label="As seen in" external>
      <span className="shrink-0 font-bold">{PRESS.outlet}</span>
      <span className="text-muted group-hover:text-ink hidden truncate sm:inline">
        {PRESS.headline}
      </span>
    </LinkPill>
  );
}
