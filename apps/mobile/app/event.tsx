import { useLocalSearchParams } from 'expo-router';
import { EventSheet } from '~/components/events/EventSheet';

export default function EventScreen() {
  const { key } = useLocalSearchParams<{ key?: string }>();
  if (typeof key !== 'string' || key === '') return null;
  return <EventSheet eventKey={key} />;
}
