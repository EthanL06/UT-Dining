import { ShareRoute, type ShareRouteProps, shareMetadata } from '@/lib/share-page';

export const revalidate = 300;

export const generateMetadata = ({ params }: ShareRouteProps) => shareMetadata('menu', params);

export default function Page({ params }: ShareRouteProps) {
  return <ShareRoute kind="menu" params={params} />;
}
