import { router } from 'expo-router';
import { type ReportTarget, reportRouteParams } from '~/utils/reportForm';

export const openReport = (target: ReportTarget) => {
  router.push({ pathname: '/report', params: reportRouteParams(target) });
};
