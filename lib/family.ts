import { supabase } from './supabase';

export type Family = {
  id: string;
  name: string;
  created_by: string;
};

export type FamilyMember = {
  id: string;
  family_id: string;
  user_id: string;
  role: string;
  email?: string | null;
};

export async function getMyFamily(): Promise<Family | null> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;

  const { data: membership } = await supabase
    .from('family_members')
    .select('family_id')
    .eq('user_id', userData.user.id)
    .limit(1)
    .maybeSingle();

  if (!membership) return null;

  const { data: family } = await supabase
    .from('families')
    .select('id, name, created_by')
    .eq('id', membership.family_id)
    .maybeSingle();

  return family;
}

export async function createFamily(
  name: string
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };

  const { data: family, error } = await supabase
    .from('families')
    .insert({ name: name.trim(), created_by: userData.user.id })
    .select('id')
    .single();

  if (error) return { ok: false, message: error.message };

  const { error: mErr } = await supabase.from('family_members').insert({
    family_id: family.id,
    user_id: userData.user.id,
    role: 'owner',
  });

  if (mErr) return { ok: false, message: mErr.message };
  return { ok: true, id: family.id };
}

export async function listFamilyMembers(
  familyId: string
): Promise<FamilyMember[]> {
  const { data, error } = await supabase
    .from('family_members')
    .select('id, family_id, user_id, role')
    .eq('family_id', familyId);

  if (error) return [];
  return data ?? [];
}

export async function addFamilyMemberByEmail(
  familyId: string,
  email: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return { ok: false, message: 'Enter an email' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', normalized)
    .maybeSingle();

  if (!profile) {
    return {
      ok: false,
      message: 'No Bharosa user with that email. They must sign up first.',
    };
  }

  const { error } = await supabase.from('family_members').insert({
    family_id: familyId,
    user_id: profile.id,
    role: 'member',
  });

  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function shareDocumentWithUser(
  documentId: string,
  targetUserId: string,
  access: {
    can_view?: boolean;
    can_edit?: boolean;
    can_download?: boolean;
  } = {}
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };

  const can_view = access.can_view !== false;
  const can_edit = !!access.can_edit;
  const can_download = access.can_download !== false || can_edit;

  const { error } = await supabase.from('document_permissions').upsert(
    {
      document_id: documentId,
      user_id: targetUserId,
      can_view,
      can_edit,
      can_download,
      can_share: false,
      granted_by: userData.user.id,
      revoked_at: null,
    },
    { onConflict: 'document_id,user_id' }
  );

  if (error) return { ok: false, message: error.message };
  return { ok: true };
}
