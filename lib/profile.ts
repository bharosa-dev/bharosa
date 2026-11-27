import { supabase } from './supabase';

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  user_timezone?: string | null;
};

export async function getMyProfile(): Promise<Profile | null> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, email, user_timezone')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (error) {
    console.log('getMyProfile', error.message);
    return null;
  }
  return data;
}

export async function ensureMyProfile(): Promise<Profile | null> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;

  const existing = await getMyProfile();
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

  const row = {
    id: userData.user.id,
    full_name: userData.user.user_metadata?.full_name ?? null,
    email: userData.user.email ?? null,
    phone: null as string | null,
  };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(row)
    .select('id, full_name, phone, email, user_timezone')
    .single();

  if (error) {
    console.log('ensureMyProfile', error.message);
    return null;
  }
  return data;
}
