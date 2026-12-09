import {
  CROWD_SETTING_FIELDS,
  type CrowdSettingKey,
  FEATURE_SWITCHES,
  type FeatureSwitch,
  UPDATE_MESSAGE_MAX,
} from '@ut-dining/core';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { AdminScreen } from '~/components/admin/AdminScreen';
import { AdminError, AdminLoading } from '~/components/admin/AdminStates';
import { SaveButton } from '~/components/admin/PlaceForm';
import { InfoRow } from '~/components/qa/shared';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { Switch } from '~/components/ui/Switch';
import { TextInput } from '~/components/ui/Text';
import { useAdminServerSettings, useSaveServerSettings } from '~/hooks/useAdmin';
import {
  changedSwitchLabels,
  checkDraft,
  type ServerSettings,
  type SettingsChanges,
  type SettingsDraft,
  toDraft,
} from '~/utils/adminSettings';
import { toQueryView } from '~/utils/adminView';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';

const Editor = ({ settings }: { settings: ServerSettings }) => {
  const [draft, setDraft] = useState<SettingsDraft>(() => toDraft(settings));
  const theme = useTheme();
  const save = useSaveServerSettings(settings.id);
  const check = checkDraft(settings, draft);

  const setSwitch = (key: FeatureSwitch, enabled: boolean) => {
    setDraft((current) => ({ ...current, switches: { ...current.switches, [key]: enabled } }));
  };

  const setCrowd = (key: CrowdSettingKey, text: string) =>
    setDraft((current) => ({ ...current, crowd: { ...current.crowd, [key]: text } }));

  const commit = (changes: SettingsChanges) =>
    save.mutate(changes, {
      onSuccess: (saved) => {
        haptics.success();
        setDraft(toDraft(saved));
      },
      onError: () => {
        haptics.error();
        Alert.alert("Couldn't save", 'Check your connection and try again.');
      },
    });

  const onSave = () => {
    switch (check.kind) {
      case 'unchanged':
        return;
      case 'invalid':
        haptics.error();
        Alert.alert("Can't save yet", check.message);
        return;
      case 'ok': {
        const switches = changedSwitchLabels(settings, draft);
        if (switches.length === 0) {
          commit(check.changes);
          return;
        }
        Alert.alert(
          'Change features for everyone?',
          `${switches.join(', ')}. People see this the next time their app refreshes.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Save', onPress: () => commit(check.changes) },
          ],
        );
      }
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <SaveButton
              testID="admin-server-save"
              disabled={save.isPending || check.kind === 'unchanged'}
              onPress={onSave}
            />
          ),
        }}
      />
      <GroupedSection
        header="Features"
        footer="Turning a feature off hides it for everyone the next time their app refreshes."
      >
        {FEATURE_SWITCHES.map((item, index) => (
          <GroupedRow
            key={item.key}
            isFirst={index === 0}
            testID={`admin-switch-${item.key}`}
            title={item.label}
            subtitle={draft.switches[item.key] ? undefined : item.off}
            multilineSubtitle
            trailing={
              <Switch
                testID={`admin-switch-${item.key}-toggle`}
                accessibilityLabel={item.label}
                value={draft.switches[item.key]}
                onValueChange={(enabled) => setSwitch(item.key, enabled)}
              />
            }
          />
        ))}
      </GroupedSection>
      <GroupedSection
        header="Dish Ratings"
        footer="A dish shows its score once it has this many votes."
      >
        <GroupedRow
          isFirst
          title="Votes to Show a Score"
          trailing={
            <TextInput
              testID="admin-min-ratings"
              accessibilityLabel="Votes to Show a Score"
              value={draft.minRatings}
              onChangeText={(minRatings) => setDraft((current) => ({ ...current, minRatings }))}
              keyboardType="number-pad"
              maxLength={4}
              selectTextOnFocus
              className="min-w-[56px] py-1 text-right"
            />
          }
        />
      </GroupedSection>
      <GroupedSection
        header="How Busy"
        footer="Reports decide the level when there are any. Otherwise it comes from how many people open the menu."
      >
        {CROWD_SETTING_FIELDS.map((field, index) => (
          <GroupedRow
            key={field.key}
            isFirst={index === 0}
            title={field.label}
            subtitle={field.description}
            multilineSubtitle
            trailing={
              <TextInput
                testID={`admin-crowd-${field.key}`}
                accessibilityLabel={field.label}
                value={draft.crowd[field.key]}
                onChangeText={(text) => setCrowd(field.key, text)}
                keyboardType={field.integer ? 'number-pad' : 'decimal-pad'}
                maxLength={5}
                selectTextOnFocus
                className="min-w-[56px] py-1 text-right"
              />
            }
          />
        ))}
      </GroupedSection>
      <GroupedSection
        header="Update Message"
        footer={`Shown when someone's app is older than ${settings.requiredVersion}. Leave it blank for the standard message.`}
      >
        <InfoRow isFirst label="Required Version" value={settings.requiredVersion} />
        <View style={{ borderTopWidth: 0.5, borderTopColor: theme.separator }}>
          <TextInput
            testID="admin-update-message"
            value={draft.updateMessage}
            onChangeText={(updateMessage) => setDraft((current) => ({ ...current, updateMessage }))}
            placeholder="Why people should update"
            multiline
            maxLength={UPDATE_MESSAGE_MAX}
            className="min-h-24 px-4 py-3 align-top"
          />
        </View>
      </GroupedSection>
    </>
  );
};

const ServerSettingsScreen = () => {
  const settings = useAdminServerSettings();
  const view = toQueryView(settings);

  return (
    <AdminScreen title="Server Settings" testID="admin-server-screen">
      {() => {
        switch (view.status) {
          case 'loading':
            return <AdminLoading rows={8} />;
          case 'error':
            return (
              <View className="h-64">
                <AdminError onRetry={() => settings.refetch()} />
              </View>
            );
          case 'ready':
            return <Editor key={view.data.id} settings={view.data} />;
        }
      }}
    </AdminScreen>
  );
};

export default ServerSettingsScreen;
