import { useLocalSearchParams } from 'expo-router';
import { ReportForm } from '~/components/report/ReportForm';
import { parseReportTarget } from '~/utils/reportForm';

export default function ReportScreen() {
  const params = useLocalSearchParams();
  const target = parseReportTarget(params);
  if (!target) return null;
  return <ReportForm payload={target} />;
}
