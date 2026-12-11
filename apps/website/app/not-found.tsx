import type { Metadata } from 'next';
import { SiteFooter } from '@/components/SiteFooter';
import { ButtonLink } from '@/components/ui/Button';
import { NotFoundCard } from '@/components/ui/EmptyState';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-290 px-6 pt-16">
        <NotFoundCard body="Oops! Looks like this page took a coffee break. Let's get you back on track!">
          <ButtonLink href="/" tone="strong" size="lg" className="mt-8">
            Click here to navigate back to the homepage
          </ButtonLink>
        </NotFoundCard>
      </main>
      <SiteFooter />
    </div>
  );
}
