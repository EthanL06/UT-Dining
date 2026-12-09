import Image from 'next/image';
import type { Alert } from '@/lib/blog/types';
import { asset } from '@/lib/site';

export function Notification({ title, body }: Alert) {
  return (
    <div
      className="bg-tile/80 text-ink border-line flex w-full max-w-95 gap-3 rounded-[22px] border p-3.5 shadow-lg backdrop-blur select-none"
      aria-hidden
    >
      <Image
        src={asset('/app-icon.svg')}
        alt=""
        width={38}
        height={38}
        className="size-9.5 shrink-0 rounded-[9px]"
      />
      <div className="min-w-0 flex-1 text-[15px] leading-snug">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold">{title}</p>
          <span className="text-muted shrink-0 text-[13px]">08:05 AM</span>
        </div>
        <p>{body}</p>
      </div>
    </div>
  );
}
