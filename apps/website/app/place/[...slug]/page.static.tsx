import { ShareShell } from '@/components/ShareShell';
import { SiteFooter } from '@/components/SiteFooter';

export const dynamicParams = false;

export const generateStaticParams = () => [{ slug: ['_'] }];

export default function Page() {
  return <ShareShell footer={<SiteFooter />} />;
}
