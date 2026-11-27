import { supabase } from './supabase';

/** Phone OTP — requires Supabase Auth → Phone provider enabled */
export async function sendPhoneOtp(phone: string) {
  const e164 = phone.trim().startsWith('+') ? phone.trim() : `+91${phone.trim().replace(/^0/, '')}`;
  const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
  if (error) throw error;
  return e164;
}

export async function verifyPhoneOtp(phone: string, token: string) {
  const e164 = phone.trim().startsWith('+') ? phone.trim() : `+91${phone.trim().replace(/^0/, '')}`;
  const { data, error } = await supabase.auth.verifyOtp({ phone: e164, token: token.trim(), type: 'sms' });
  if (error) throw error;
  return data;
}
