import { describe, expect, it } from 'vitest';
import { embedShareView, type FoundShareView, readShareView } from './share-embed';

const view: FoundShareView = {
  kind: 'place',
  place: {
    name: 'J2 Dining </script><b>',
    slug: 'j2-dining',
    address: '2501 Whitis Ave',
    image: null,
    hasMenus: true,
    todayHours: '07:00 AM to 09:00 PM',
    openNow: true,
  },
  note: null,
};

const scriptBody = (html: string) =>
  html.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '');

describe('share view embedding', () => {
  it('round-trips a view through the page', () => {
    expect(readShareView(scriptBody(embedShareView(view)))).toEqual({ status: 'ready', view });
  });

  it('never closes the script tag early', () => {
    expect(scriptBody(embedShareView(view))).not.toContain('</script>');
  });

  it('treats a missing, broken or unknown payload as missing', () => {
    expect(readShareView(null)).toEqual({ status: 'missing' });
    expect(readShareView('{')).toEqual({ status: 'missing' });
    expect(readShareView('{"kind":"missing"}')).toEqual({ status: 'missing' });
  });
});
