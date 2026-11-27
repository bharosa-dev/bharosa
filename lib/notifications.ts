import { Platform } from 'react-native';
import Constants from 'expo-constants';

/** true when running inside Expo Go (remote push removed on Android) */
export function isExpoGo(): boolean {
  try {
    // appOwnership === 'expo' means Expo Go
    return Constants.appOwnership === 'expo';
  } catch {
    return false;
  }
}

/**
 * Remote push (FCM/APNs via Expo) does NOT work in Expo Go on Android anymore.
 * Use a development build (eas build) for real push testing.
 * This function no-ops safely in Expo Go / simulators.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  try {
    if (isExpoGo()) {
      console.log(
        'Push: skipped in Expo Go. Use a dev build (eas build --profile development) for Android push.'
      );
      return null;
    }
    const Notifications = require('expo-notifications');
    const Device = require('expo-device');
    if (!Device.isDevice) return null;

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });

    const { status: existing } = await Notifications.getPermissionsAsync();
    let final = existing;
    if (existing !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      final = status;
    }
    if (final !== 'granted') return null;

    // projectId required for Expo push in recent SDKs
    const projectId =
      Constants.easConfig?.projectId ||
      Constants.expoConfig?.extra?.eas?.projectId;

    const tokenResp = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();
    const token = tokenResp.data;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
      await Notifications.setNotificationChannelAsync('medicines', {
        name: 'Medicine doses',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    return token;
  } catch (e) {
    console.log('notifications not available', e);
    return null;
  }
}

/** Local notifications still work in Expo Go on many setups; fail soft if not */
export async function scheduleLocalReminder(opts: {
  id: string;
  title: string;
  body: string;
  fireDate: Date;
  channelId?: string;
}) {
  try {
    const Notifications = require('expo-notifications');
    if (opts.fireDate.getTime() <= Date.now()) return null;

    // SDK 50+ prefers trigger object shape
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: opts.title,
        body: opts.body,
        data: { id: opts.id },
        ...(Platform.OS === 'android' && opts.channelId
          ? { channelId: opts.channelId }
          : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes?.DATE
          ? Notifications.SchedulableTriggerInputTypes.DATE
          : undefined,
        date: opts.fireDate,
      },
    });
    return id;
  } catch (e) {
    // Fallback older trigger API
    try {
      const Notifications = require('expo-notifications');
      return await Notifications.scheduleNotificationAsync({
        content: { title: opts.title, body: opts.body },
        trigger: opts.fireDate,
      });
    } catch (e2) {
      console.log('scheduleLocalReminder failed (ok in Expo Go limitations)', e2);
      return null;
    }
  }
}

export async function scheduleLocalExpiryReminder(opts: {
  id: string;
  title: string;
  body: string;
  fireDate: Date;
}) {
  return scheduleLocalReminder({ ...opts, channelId: 'reminders' });
}
