import { supabase } from './supabase';

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
};

export async function ensureMyProfile(): Promise<Profile | null> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data: existing } = await supabase
    .from('profiles')
    .select('id, full_name, phone, email')
    .eq('id', userData.user.id)
    .maybeSingle();
  if (existing) {
    if (!existing.email && userData.user.email) {
      await supabase
        .from('profiles')
        .update({ email: userData.user.email })
        .eq('id', userData.user.id);
      return { ...existing, email: userData.user.email };
    }
    return existing;
  }
  const { data } = await supabase
    .from('profiles')
    .upsert({
      id: userData.user.id,
      email: userData.user.email,
      full_name: userData.user.user_metadata?.full_name ?? null,
    })
    .select('id, full_name, phone, email')
    .single();
  return data;
}

export async function updateMyProfile(patch: {
  full_name?: string;
  phone?: string;
}) {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false as const, message: 'Not signed in' };
  const { error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userData.user.id);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}
