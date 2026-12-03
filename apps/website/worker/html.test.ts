import { describe, expect, it } from 'vitest';
import { metaTags } from './html';

describe('metaTags', () => {
  it('escapes text that came from the menu', () => {
    const tags = metaTags({
      title: 'Mac & Cheese "Bar" <b>',
      description: 'Lunch',
      url: 'https://utdining.app/dish/x/',
      image: 'https://utdining.app/og/dish/x/',
    });
    expect(tags).toContain('content="Mac &amp; Cheese &quot;Bar&quot; &lt;b&gt;"');
    expect(tags).not.toContain('<b>');
  });
});
