'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useState } from 'react';
import { SharePage } from '@/components/SharePage';
import { type EmbeddedShare, readShareView, SHARE_VIEW_ELEMENT_ID } from '@/lib/share-embed';

type ShellState = { status: 'loading' } | EmbeddedShare;

const Skeleton = () => (
  <div className="min-h-screen" aria-busy="true">
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-6 pt-8 pb-16">
      <div className="flex flex-col gap-2">
        <div className="bg-tile h-4 w-40 rounded-full" />
        <div className="bg-tile h-9 w-64 rounded-full" />
      </div>
      <div className="bg-tile h-24 rounded-[22px]" />
      <div className="flex gap-2">
        <div className="bg-tile h-18 flex-1 rounded-[22px]" />
        <div className="bg-tile h-18 flex-1 rounded-[22px]" />
        <div className="bg-tile h-18 flex-1 rounded-[22px]" />
      </div>
    </main>
  </div>
);

const Missing = ({ footer }: { footer: ReactNode }) => (
  <div className="min-h-screen">
    <main className="mx-auto max-w-290 px-6 pt-16">
      <div className="bg-tile rounded-[28px] px-7 py-20 text-center">
        <h1 className="text-5xl font-bold tracking-[-0.04em]">Nothing on this menu.</h1>
        <p className="text-muted mt-4 text-[19px]">That link doesn't point to anything anymore.</p>
        <Link
          href="/menus/"
          className="press bg-strong text-on-strong mt-8 inline-block rounded-2xl px-6 py-4 font-semibold hover:opacity-90"
        >
          See today's menus
        </Link>
      </div>
    </main>
    {footer}
  </div>
);

export function ShareShell({ footer }: { footer: ReactNode }) {
  const [state, setState] = useState<ShellState>({ status: 'loading' });

  useEffect(() => {
    setState(readShareView(document.getElementById(SHARE_VIEW_ELEMENT_ID)?.textContent));
  }, []);

  switch (state.status) {
    case 'loading':
      return <Skeleton />;
    case 'missing':
      return <Missing footer={footer} />;
    case 'ready':
      return <SharePage view={state.view} footer={footer} />;
  }
}
