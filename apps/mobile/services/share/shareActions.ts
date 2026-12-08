import { requireOptionalNativeModule } from 'expo';
import type { ComponentRef } from 'react';
import { Linking, NativeModules, Share, TurboModuleRegistry, type View } from 'react-native';
import { log } from '~/utils/log';

export type ShareAbilities = { image: boolean; copy: boolean; save: boolean };

export const shareAbilities = (): ShareAbilities => {
  const image = Boolean(TurboModuleRegistry.get('RNViewShot') ?? NativeModules.RNViewShot);
  return {
    image,
    copy: requireOptionalNativeModule('ExpoClipboard') !== null,
    save: image && requireOptionalNativeModule('ExpoMediaLibrary') !== null,
  };
};

export const captureCard = async (
  view: ComponentRef<typeof View>,
  size?: { width: number; height: number },
) => {
  const { captureRef } = await import('react-native-view-shot');
  return captureRef(view, { format: 'png', quality: 1, result: 'tmpfile', ...size });
};

export const copyLink = async (url: string) => {
  const Clipboard = await import('expo-clipboard');
  await Clipboard.setStringAsync(url);
};

export type SaveResult = 'saved' | 'denied';

export const saveImage = async (uri: string): Promise<SaveResult> => {
  const MediaLibrary = await import('expo-media-library/legacy');
  const permission = await MediaLibrary.requestPermissionsAsync(true);
  if (!permission.granted) return 'denied';
  await MediaLibrary.saveToLibraryAsync(uri);
  return 'saved';
};

export const shareImage = async (uri: string) => {
  await Share.share({ url: uri });
};

export const shareText = async (message: string) => {
  await Share.share({ message });
};

export const openMessages = async (message: string) => {
  const url = `sms:&body=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(url);
  } catch (error) {
    log.warn('Messages is not available, using the share sheet', { error: String(error) });
    await shareText(message);
  }
};
