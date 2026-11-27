import { supabase } from './supabase';
import { registerForPushNotifications, isExpoGo } from './notifications';

/** Save Expo push token for the signed-in user (works on EAS/dev builds, not Expo Go Android) */
export async function syncPushToken() {
  if (isExpoGo()) return { ok: false, reason: 'expo_go' as const };
  const token = await registerForPushNotifications();
  if (!token) return { ok: false, reason: 'denied_or_unavailable' as const };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, reason: 'no_user' as const };
  try {
    await supabase.from('profiles').update({ push_token: token }).eq('id', user.id);
  } catch (e) {
    console.log('push_token save', e);
  }
  return { ok: true as const, token };
}
