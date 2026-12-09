import { useLocalSearchParams } from 'expo-router';
import { CrowdSheet } from '~/components/crowd/CrowdSheet';

export default function CrowdScreen() {
  const { location } = useLocalSearchParams<{ location?: string }>();
  if (typeof location !== 'string' || location === '') return null;
  return <CrowdSheet location={location} />;
}
