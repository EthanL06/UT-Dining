import { ShareRoute, type ShareRouteProps, shareMetadata } from '@/lib/share-page';

export const revalidate = 300;

export const generateMetadata = (props: ShareRouteProps) => shareMetadata('place', props);

export default function Page({ params }: ShareRouteProps) {
  return <ShareRoute kind="place" params={params} />;
}
