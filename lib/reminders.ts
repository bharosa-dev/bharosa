/**
 * Local-only expiry reminders (honest v1).
 * Requires expo-notifications on a real build; no-ops safely if unavailable.
 * Server push is out of scope until after pilot.
 */
import { DocumentRow, displayTitle } from './documents';

export async function scheduleLocalExpiryReminders(
  docs: DocumentRow[]
): Promise<{ scheduled: number; message: string }> {
  try {
    // Dynamic import so Expo Go without module still loads app
    const Notifications = await import('expo-notifications');
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      return {
        scheduled: 0,
        message: 'Notification permission not granted',
      };
    }

    await Notifications.cancelAllScheduledNotificationsAsync();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let n = 0;

    for (const d of docs) {
      if (!d.expiry_date) continue;
      const exp = new Date(d.expiry_date + 'T09:00:00');
      // Remind 7 days before if in future
      const remind = new Date(exp);
      remind.setDate(remind.getDate() - 7);
      if (remind <= today) continue;
      if (remind.getTime() - Date.now() > 60 * 1000) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Bharosa reminder',
            body: `${displayTitle(d)} is due on ${d.expiry_date}`,
          },
          trigger: remind as unknown as import('expo-notifications').NotificationTriggerInput,
        });
        n++;
      }
    }
    return {
      scheduled: n,
      message: n
        ? `Scheduled ${n} local reminder(s) on this device`
        : 'No upcoming reminders to schedule',
    };
  } catch {
    return {
      scheduled: 0,
      message:
        'Local notifications need a development/production build (limited in Expo Go)',
    };
  }
}
