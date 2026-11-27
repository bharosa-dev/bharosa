import { supabase } from './supabase';

export type Family = { id: string; name: string; created_by: string };

export type FamilyPerson = {
  id: string;
  family_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  age: number | null;
  dob: string | null;
  gender: string | null;
  relation: string | null;
  user_id: string | null;
  added_by: string | null;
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

/** Add person even without Bharosa account */
export async function addFamilyPerson(input: {
  family_id: string;
  full_name: string;
  phone?: string;
  email?: string;
  age?: number;
  dob?: string;
  gender?: string;
  relation?: string;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };
  if (!input.full_name.trim()) return { ok: false, message: 'Name required' };

  let linkedUserId: string | null = null;
  if (input.email?.trim()) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', input.email.trim().toLowerCase())
      .maybeSingle();
    linkedUserId = profile?.id ?? null;
    if (linkedUserId) {
      await supabase.from('family_members').upsert(
        {
          family_id: input.family_id,
          user_id: linkedUserId,
          role: 'member',
        },
        { onConflict: 'family_id,user_id' }
      );
    }
  }

  const { data, error } = await supabase
    .from('family_people')
    .insert({
      family_id: input.family_id,
      full_name: input.full_name.trim(),
      phone: input.phone?.trim() || null,
      email: input.email?.trim().toLowerCase() || null,
      age: input.age ?? null,
      dob: input.dob || null,
      gender: input.gender || null,
      relation: input.relation || null,
      user_id: linkedUserId,
      added_by: userData.user.id,
    })
    .select('id')
    .single();

  if (error) return { ok: false, message: error.message };
  return { ok: true, id: data.id };
}

export async function listFamilyPeople(
  familyId: string
): Promise<FamilyPerson[]> {
  const { data, error } = await supabase
    .from('family_people')
    .select(
      'id, family_id, full_name, phone, email, age, dob, gender, relation, user_id, added_by'
    )
    .eq('family_id', familyId)
    .order('created_at', { ascending: false });
  if (error) return [];
  return (data ?? []) as FamilyPerson[];
}

export async function shareDocWithContact(
  documentId: string,
  familyPersonId: string,
  can_download = false
): Promise<{ ok: true; token?: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };

  const { data, error } = await supabase
    .from('document_contact_shares')
    .insert({
      document_id: documentId,
      family_person_id: familyPersonId,
      can_view: true,
      can_download,
      granted_by: userData.user.id,
    })
    .select('share_token')
    .single();

  if (error) return { ok: false, message: error.message };
  return { ok: true, token: data.share_token };
}

export async function shareDocumentWithUser(
  documentId: string,
  targetUserId: string,
  access: { can_download?: boolean; can_edit?: boolean } = {}
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };
  const { error } = await supabase.from('document_permissions').upsert(
    {
      document_id: documentId,
      user_id: targetUserId,
      can_view: true,
      can_edit: !!access.can_edit,
      can_download: !!access.can_download || !!access.can_edit,
      can_share: false,
      granted_by: userData.user.id,
      revoked_at: null,
    },
    { onConflict: 'document_id,user_id' }
  );
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}
