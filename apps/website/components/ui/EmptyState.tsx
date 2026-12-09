import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  body,
  heading: Heading = 'h2',
  children,
}: {
  icon?: ReactNode;
  title: string;
  body: string;
  heading?: 'h1' | 'h2';
  children?: ReactNode;
}) {
  return (
    <div className="bg-tile flex flex-col items-center gap-3 rounded-[28px] px-8 py-16 text-center">
      {icon && <span className="text-muted/60">{icon}</span>}
      <Heading className="text-2xl font-bold">{title}</Heading>
      <p className="text-muted max-w-sm">{body}</p>
      {children && <div className="mt-1 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function NotFoundCard({ body, children }: { body: string; children: ReactNode }) {
  return (
    <div className="bg-tile rounded-[28px] px-7 py-20 text-center">
      <h1 className="text-5xl font-bold tracking-[-0.04em]">Nothing on this menu.</h1>
      <p className="text-muted mt-4 text-[19px]">{body}</p>
      {children}
    </div>
  );
}
