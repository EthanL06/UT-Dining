import { useQueryClient } from '@tanstack/react-query';
import { allergyProfileSummary, BRAND_COLORS } from '@ut-dining/core';
import { router, Stack } from 'expo-router';
import {
  Accessibility,
  Activity,
  Bell,
  CalendarDays,
  ChefHat,
  Code,
  Filter,
  Heart,
  HelpCircle,
  History,
  Info,
  type LucideIcon,
  Mail,
  MapPin,
  MessageSquare,
  Moon,
  RefreshCcw,
  Shield,
  ShieldCheck,
  Star,
  Type,
  Users,
  Wrench,
} from 'lucide-react-native';
import React from 'react';
import { Linking, View } from 'react-native';
import { SheetManager, SheetProvider } from 'react-native-actions-sheet';
import { VersionLabel } from '~/components/admin/VersionLabel';
import { NearbyAlertsRow } from '~/components/nearby/NearbyAlertsRow';
import { PersonalAlertRows } from '~/components/settings/PersonalAlertRows';
import { TabSwipe } from '~/components/TabSwipe';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
import { OverflowScrollView } from '~/components/ui/OverflowScrollView';
import { Switch } from '~/components/ui/Switch';
import { Text } from '~/components/ui/Text';
import { useAppInformation } from '~/hooks/useAppInformation';
import { useDiningEvents } from '~/hooks/useDiningEvents';
import { forceMenuSync } from '~/hooks/useMenuSync';
import { useNow } from '~/hooks/useNow';
import { type PermissionState, usePermission } from '~/hooks/usePermission';
import { openStatusPage, useServiceStatus } from '~/hooks/useServiceStatus';
import type { AppInformation } from '~/services/database/schema';
import { getOrCreateDeviceId } from '~/services/device/deviceId';
import { useAllergyProfile } from '~/store/useAllergyProfileStore';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { showQaTools } from '~/utils/appVariant';
import { eventsTodayDetail } from '~/utils/eventsView';
import { haptics } from '~/utils/haptics';
import { log } from '~/utils/log';
import { SERVICE_STATUS_COLORS } from '~/utils/serviceStatus';
import { useTheme } from '~/utils/theme';
import { formatTimeSinceSync } from '~/utils/time';

const ITUNES_ITEM_ID = '6743042002';
const ROW_INSET = 58;

const ICON_COLORS = {
  red: '#E0463F',
  orange: BRAND_COLORS.burntOrange,
  blue: '#0A84FF',
  indigo: '#3B3B8F',
  purple: '#8E5BD0',
  gray: '#8E8E93',
  green: '#2E9E4F',
  yellow: '#E3A857',
};

const SUPPORT_ICONS: Record<string, { Icon: LucideIcon; color: string }> = {
  'Contact Support': { Icon: Mail, color: ICON_COLORS.blue },
  'Privacy Policy': { Icon: Shield, color: ICON_COLORS.gray },
  'Source Code': { Icon: Code, color: ICON_COLORS.indigo },
};

const EventsLinkRow = () => {
  const now = useNow(60_000);
  const { enabled, events } = useDiningEvents();
  if (!enabled) return null;
  return (
    <LinkRow
      title="Events"
      testID="settings-events"
      Icon={CalendarDays}
      color={ICON_COLORS.purple}
      detail={eventsTodayDetail({ enabled, events, now })}
      onPress={() => router.push('/events')}
    />
  );
};

const LinkRow = ({
  title,
  subtitle,
  Icon,
  color,
  isFirst,
  detail,
  onPress,
  testID,
  detailTestID,
}: {
  title: string;
  subtitle?: string;
  Icon: LucideIcon;
  color: string;
  isFirst?: boolean;
  detail?: string;
  onPress?: () => void;
  testID?: string;
  detailTestID?: string;
}) => (
  <GroupedRow
    testID={testID}
    detailTestID={detailTestID}
    isFirst={isFirst}
    separatorInset={ROW_INSET}
    leading={<IconSquare Icon={Icon} color={color} />}
    title={title}
    subtitle={subtitle}
    detail={detail}
    showChevron={!!onPress}
    onPress={onPress}
  />
);

const ToggleRow = ({
  title,
  Icon,
  color,
  value,
  onToggle,
  isFirst,
  testID,
}: {
  title: string;
  Icon: LucideIcon;
  color: string;
  value: boolean;
  onToggle: () => void;
  isFirst?: boolean;
  testID: string;
}) => {
  return (
    <GroupedRow
      isFirst={isFirst}
      separatorInset={ROW_INSET}
      leading={<IconSquare Icon={Icon} color={color} />}
      title={title}
      trailing={
        <Switch testID={testID} accessibilityLabel={title} value={value} onValueChange={onToggle} />
      }
    />
  );
};

const SyncDataRow = () => {
  const lastSyncedAt = useDataSyncStore((state) => state.lastSupabaseQueryTime);
  const queryClient = useQueryClient();
  const [syncStatus, setSyncStatus] = React.useState<'idle' | 'syncing' | 'failed'>('idle');
  const [currentTime, setCurrentTime] = React.useState(Date.now());

  React.useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const isSyncing = syncStatus === 'syncing';
  const timeSinceSync = lastSyncedAt === null ? Infinity : Math.max(0, currentTime - lastSyncedAt);

  const handleSync = async () => {
    if (isSyncing) return;
    setSyncStatus('syncing');
    try {
      await forceMenuSync(queryClient);
      setCurrentTime(Date.now());
      setSyncStatus('idle');
      haptics.success();
    } catch (error) {
      setSyncStatus('failed');
      haptics.error();
      log.warn('Sync failed', { error });
    }
  };

  const detail = isSyncing
    ? 'Syncing…'
    : syncStatus === 'failed'
      ? 'Failed'
      : formatTimeSinceSync(timeSinceSync);

  return (
    <LinkRow
      isFirst
      title="Sync Data"
      testID="settings-sync-data"
      detailTestID="settings-sync-status"
      Icon={RefreshCcw}
      color={ICON_COLORS.green}
      detail={detail}
      onPress={isSyncing ? undefined : handleSync}
    />
  );
};

const PermissionRows = () => {
  const notifications = usePermission('notifications');
  const location = usePermission('location');

  const open = (permission: typeof notifications) => () => {
    if (permission.state === 'checking') return;
    if (permission.state === 'undetermined') permission.request();
    else Linking.openSettings();
  };

  const label = ({ state }: { state: PermissionState }) =>
    state === 'checking' ? undefined : state === 'granted' ? 'On' : 'Off';

  return (
    <>
      <LinkRow
        isFirst
        title="Notifications"
        Icon={Bell}
        color={ICON_COLORS.red}
        detail={label(notifications)}
        onPress={open(notifications)}
      />
      <LinkRow
        title="Location"
        subtitle="Shows where you are on the map"
        Icon={MapPin}
        color={ICON_COLORS.blue}
        detail={label(location)}
        onPress={open(location)}
      />
      <NearbyAlertsRow separatorInset={ROW_INSET} />
      <PersonalAlertRows separatorInset={ROW_INSET} />
    </>
  );
};

const ServiceStatusRow = ({ isFirst }: { isFirst: boolean }) => {
  const { data: status } = useServiceStatus();
  return (
    <GroupedRow
      testID="settings-service-status"
      isFirst={isFirst}
      separatorInset={ROW_INSET}
      leading={<IconSquare Icon={Activity} color={ICON_COLORS.green} />}
      title="Service Status"
      trailing={
        status ? (
          <View testID="settings-service-status-label" className="flex-row items-center gap-x-1.5">
            <View
              className="size-2 rounded-full"
              style={{ backgroundColor: SERVICE_STATUS_COLORS[status.health] }}
            />
            <Text variant="subheadline" tone="secondary">
              {status.label}
            </Text>
          </View>
        ) : null
      }
      showChevron
      onPress={openStatusPage}
    />
  );
};

const InformationSection = ({ appInfo }: { appInfo: AppInformation }) => {
  const supportLinks = [...appInfo.support_links].sort((a, b) => a.order - b.order);
  const contributors = [...appInfo.credits_contributors]
    .sort((a, b) => a.order - b.order)
    .map((contributor) => contributor.name)
    .join(', ');

  return (
    <>
      <GroupedSection header="About">
        <View className="px-4 py-3.5">
          <Text variant="headline" className="mb-1">
            {appInfo.about_title}
          </Text>
          <Text variant="subheadline" paragraph tone="secondary">
            {appInfo.about_description}
          </Text>
        </View>
      </GroupedSection>

      <GroupedSection header="Credits">
        <LinkRow
          isFirst
          title="Ethan Lanting"
          subtitle="Lead Developer & Designer"
          Icon={Info}
          color={ICON_COLORS.orange}
          onPress={() => Linking.openURL('https://ethanlanting.dev')}
        />
        {contributors.length > 0 && (
          <GroupedRow
            separatorInset={ROW_INSET}
            leading={<IconSquare Icon={Users} color={ICON_COLORS.gray} />}
            title="Open Source Contributors"
            subtitle={contributors}
            multilineSubtitle
          />
        )}
      </GroupedSection>

      <GroupedSection header="Help & Support">
        {supportLinks.map((link, index) => {
          const style = SUPPORT_ICONS[link.label] ?? {
            Icon: HelpCircle,
            color: ICON_COLORS.gray,
          };
          return (
            <LinkRow
              key={link.id}
              isFirst={index === 0}
              title={link.label}
              Icon={style.Icon}
              color={style.color}
              onPress={() => Linking.openURL(link.url)}
            />
          );
        })}
        <ServiceStatusRow isFirst={supportLinks.length === 0} />
      </GroupedSection>
    </>
  );
};

const SettingsPage = () => {
  const theme = useTheme();
  const {
    useColloquialNames,
    toggleColloquialNames,
    isDarkMode,
    toggleDarkMode,
    isColorBlindMode,
    toggleColorBlindMode,
  } = useSettingsStore();
  const { data: appInfo } = useAppInformation();
  const allergyProfile = useAllergyProfile();
  const deviceId = getOrCreateDeviceId();

  return (
    <SheetProvider context="settings">
      <TabSwipe tab="settings">
        <Stack.Screen options={{ title: 'Settings' }} />
        <OverflowScrollView
          divider={false}
          contentInsetAdjustmentBehavior="automatic"
          style={{ flex: 1, backgroundColor: theme.background }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 40 }}
        >
          <GroupedSection header="Quick Links">
            <LinkRow
              isFirst
              title="Favorites"
              testID="settings-favorites"
              Icon={Heart}
              color={ICON_COLORS.red}
              onPress={() => router.push('/favorites')}
            />
            <LinkRow
              title="Meal Plan"
              testID="settings-meal-plan"
              Icon={ChefHat}
              color={ICON_COLORS.orange}
              onPress={() => router.push('/meal-plan')}
            />
            <EventsLinkRow />
            <LinkRow
              title="Filters"
              testID="settings-filters"
              Icon={Filter}
              color={ICON_COLORS.blue}
              onPress={() => SheetManager.show('filters', { context: 'settings' })}
            />
            <LinkRow
              title="Allergies"
              testID="settings-allergies"
              detailTestID="settings-allergies-summary"
              Icon={ShieldCheck}
              color={ICON_COLORS.green}
              detail={allergyProfileSummary(allergyProfile)}
              onPress={() => SheetManager.show('allergies', { context: 'settings' })}
            />
          </GroupedSection>

          <GroupedSection header="Display">
            <ToggleRow
              isFirst
              title="Dark Mode"
              testID="settings-dark-mode-switch"
              Icon={Moon}
              color={ICON_COLORS.indigo}
              value={isDarkMode}
              onToggle={toggleDarkMode}
            />
            <ToggleRow
              title="Colorblind Mode"
              testID="settings-colorblind-switch"
              Icon={Accessibility}
              color={ICON_COLORS.purple}
              value={isColorBlindMode}
              onToggle={toggleColorBlindMode}
            />
            <ToggleRow
              title="Use Colloquial Names"
              testID="settings-colloquial-names-switch"
              Icon={Type}
              color={ICON_COLORS.gray}
              value={useColloquialNames}
              onToggle={toggleColloquialNames}
            />
          </GroupedSection>

          <GroupedSection header="Data">
            <SyncDataRow />
          </GroupedSection>

          <GroupedSection header="App Permissions">
            <PermissionRows />
          </GroupedSection>

          <GroupedSection header="Feedback">
            <LinkRow
              isFirst
              title="Submit Suggestions"
              subtitle="Suggest a feature or report a bug"
              Icon={MessageSquare}
              color={ICON_COLORS.blue}
              onPress={() => Linking.openURL('https://utdining.userjot.com')}
            />
            <LinkRow
              title="Enjoying the app?"
              subtitle="Leave a quick review. It means a lot!"
              Icon={Star}
              color={ICON_COLORS.yellow}
              onPress={() =>
                Linking.openURL(
                  `itms-apps://itunes.apple.com/app/viewContentsUserReviews/id${ITUNES_ITEM_ID}?action=write-review`,
                )
              }
            />
            <LinkRow
              title="Changelog"
              subtitle="See what's new in each update"
              Icon={History}
              color={ICON_COLORS.gray}
              onPress={() => router.push('/changelog')}
            />
          </GroupedSection>

          {showQaTools && (
            <GroupedSection header="Developer">
              <LinkRow
                isFirst
                title="QA Menu"
                subtitle="Replay prompts, reset data, test pushes"
                testID="settings-qa-menu"
                Icon={Wrench}
                color={ICON_COLORS.orange}
                onPress={() => router.push('/settings/qa')}
              />
            </GroupedSection>
          )}

          {appInfo && <InformationSection appInfo={appInfo} />}

          <View className="mt-1 items-center">
            <VersionLabel />
            {deviceId && (
              <Text variant="caption2" tone="tertiary" className="mt-1">
                {deviceId}
              </Text>
            )}
          </View>
        </OverflowScrollView>
      </TabSwipe>
    </SheetProvider>
  );
};

export default SettingsPage;
