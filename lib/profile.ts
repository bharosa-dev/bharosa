import { supabase } from './supabase';
import { humanError } from './errors';

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
};

export async function ensureMyProfile(): Promise<Profile | null> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data } = await supabase
    .from('profiles')
    .select('id, full_name, phone, email')
    .eq('id', userData.user.id)
    .maybeSingle();
  if (data) {
    if (!data.email && userData.user.email) {
      await supabase
        .from('profiles')
        .update({ email: userData.user.email })
        .eq('id', userData.user.id);
      return { ...data, email: userData.user.email };
    }
    return data;
  }
  const { data: created } = await supabase
    .from('profiles')
    .upsert({
      id: userData.user.id,
      email: userData.user.email,
    })
    .select('id, full_name, phone, email')
    .single();
  return created;
}

export async function updateMyProfile(patch: {
  full_name?: string;
  phone?: string;
}) {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false as const, message: 'Please sign in again.' };
  const { error } = await supabase
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', userData.user.id);
  if (error) return { ok: false as const, message: humanError(error) };
  return { ok: true as const };
}

export async function requestAccountDeletionNote(): Promise<string> {
  return (
    'To delete your account and all documents: sign out, then email support from your registered email, ' +
    'or use Supabase dashboard Auth → user → delete (dev). Production needs an Edge Function delete path.'
  );
}
