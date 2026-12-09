import { router } from 'expo-router';
import {
  Activity,
  Flag,
  LayoutDashboard,
  LogOut,
  MapPin,
  RefreshCw,
  SlidersHorizontal,
  ThumbsUp,
  TrendingUp,
  Users,
} from 'lucide-react-native';
import { Linking } from 'react-native';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { ActionRow, COLORS } from '~/components/qa/shared';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { useAdminSignOut } from '~/hooks/useAdmin';
import { dashboardLink } from '~/utils/backend';
import { haptics } from '~/utils/haptics';
import { log } from '~/utils/log';

const DASHBOARD = dashboardLink(process.env.EXPO_PUBLIC_SUPABASE_URL);

const openDashboard = () => {
  Linking.openURL(DASHBOARD.url).catch((error) =>
    log.warn('Could not open the web dashboard', { error }),
  );
};

const AdminHomeScreen = () => {
  const signOut = useAdminSignOut();

  return (
    <AdminScreen title="Admin" testID="admin-screen">
      {(email) => (
        <>
          <GroupedSection
            header="Tools"
            footer="Changes here go live for everyone the next time their app refreshes."
          >
            <ActionRow
              isFirst
              testID="admin-menus"
              title="Refresh Menus"
              subtitle="Get a hall's menu from UT again"
              Icon={RefreshCw}
              color={COLORS.orange}
              onPress={() => router.push('/settings/admin/menus')}
            />
            <ActionRow
              testID="admin-places"
              title="Edit Places"
              subtitle="Hours, photo and description"
              Icon={MapPin}
              color={COLORS.blue}
              onPress={() => router.push('/settings/admin/places')}
            />
            <ActionRow
              testID="admin-reports"
              title="Reports"
              subtitle="Wrong hours, menus and places people sent"
              Icon={Flag}
              color={COLORS.red}
              onPress={() => router.push('/settings/admin/reports')}
            />
            <ActionRow
              testID="admin-ratings"
              title="Dish Ratings"
              subtitle="Most and least liked, and sudden swings"
              Icon={ThumbsUp}
              color={COLORS.yellow}
              onPress={() => router.push('/settings/admin/ratings')}
            />
            <ActionRow
              testID="admin-server"
              title="Server Settings"
              subtitle="Features, ratings, How Busy and the update message"
              Icon={SlidersHorizontal}
              color={COLORS.gray}
              onPress={() => router.push('/settings/admin/server')}
            />
            <ActionRow
              testID="admin-health"
              title="Health"
              subtitle="Menus, favorite alerts, crashes and status"
              Icon={Activity}
              color={COLORS.green}
              onPress={() => router.push('/settings/admin/health')}
            />
            <ActionRow
              testID="admin-users"
              title="App Users"
              subtitle="People using each app version"
              Icon={Users}
              color={COLORS.purple}
              onPress={() => router.push('/settings/admin/users')}
            />
            <ActionRow
              testID="admin-traffic"
              title="Traffic"
              subtitle="When people use the app and website"
              Icon={TrendingUp}
              color={COLORS.blue}
              onPress={() => router.push('/settings/admin/traffic')}
            />
          </GroupedSection>
          <GroupedSection header="Web">
            <ActionRow
              isFirst
              testID="admin-web-dashboard"
              title="Open Web Dashboard"
              subtitle={DASHBOARD.label}
              Icon={LayoutDashboard}
              color={COLORS.indigo}
              onPress={openDashboard}
            />
          </GroupedSection>
          <GroupedSection header="Account" footer={`Signed in as ${email}`}>
            <GroupedRow
              isFirst
              testID="admin-sign-out"
              title="Sign Out"
              titleColor={COLORS.red}
              leading={<LogOut size={20} color={COLORS.red} />}
              onPress={() =>
                signOut.mutate(undefined, {
                  onSuccess: () => {
                    haptics.success();
                    router.replace('/settings');
                  },
                })
              }
            />
          </GroupedSection>
        </>
      )}
    </AdminScreen>
  );
};

export default AdminHomeScreen;
