import { recordDpdpConsents, PROCESSING_PURPOSES } from './dpdp';

export async function recordPrivacyConsent() {
  try {
    await recordDpdpConsents({
      privacyAccepted: true,
      purposes: [...PROCESSING_PURPOSES],
    });
  } catch (e) {
    console.log('consent record', e);
  }
}

export async function hasPrivacyConsent(): Promise<boolean> {
  const { supabase } = require('./supabase');
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from('user_consents')
    .select('id')
    .eq('user_id', user.id)
    .eq('consent_type', 'privacy_policy')
    .maybeSingle();
  return !!data;
}
