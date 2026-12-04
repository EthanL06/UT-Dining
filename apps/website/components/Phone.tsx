import Image from 'next/image';
import { asset } from '@/lib/site';

type PhoneProps = {
  src: string;
  alt: string;
  className?: string;
  preload?: boolean;
};

export function Phone({ src, alt, className = '', preload }: PhoneProps) {
  return (
    <div className={`bg-bezel rounded-[40px] p-2 shadow-xl select-none ${className}`}>
      <Image
        src={asset(src)}
        alt={alt}
        width={603}
        height={1311}
        preload={preload}
        fetchPriority={preload ? 'high' : undefined}
        sizes="(min-width: 768px) 300px, 240px"
        className="block h-auto w-full rounded-[32px]"
      />
    </div>
  );
}
