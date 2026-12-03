import type { ShareView } from '@/lib/share-data';

export const SHARE_VIEW_ELEMENT_ID = 'share-view';

export type FoundShareView = Exclude<ShareView, { kind: 'missing' }>;

export type EmbeddedShare = { status: 'ready'; view: FoundShareView } | { status: 'missing' };

const KINDS = new Set(['dish', 'menu', 'place']);

export const embedShareView = (view: FoundShareView): string =>
  `<script id="${SHARE_VIEW_ELEMENT_ID}" type="application/json">${JSON.stringify(view)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')}</script>`;

export const readShareView = (text: string | null | undefined): EmbeddedShare => {
  if (!text) return { status: 'missing' };
  try {
    const view: unknown = JSON.parse(text);
    if (
      typeof view === 'object' &&
      view !== null &&
      'kind' in view &&
      typeof view.kind === 'string' &&
      KINDS.has(view.kind)
    ) {
      return { status: 'ready', view: view as FoundShareView };
    }
    return { status: 'missing' };
  } catch {
    return { status: 'missing' };
  }
};
