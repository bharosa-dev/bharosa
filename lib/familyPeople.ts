import { supabase } from './supabase';
import { createFamily } from './family';
import { vaccinesForAge, vaccineDueDate } from '../constants/lists';

function isMinorFromDob(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000) < 18;
}

export type FamilyPersonInput = {
  displayName: string;
  dateOfBirth: string;
  bloodGroup: string;
  email?: string;
  phone?: string;
  relation?: string;
};

export async function ensureFamilyId(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { data: memberships, error } = await supabase
    .from('family_members')
    .select('family_id')
    .eq('user_id', user.id)
    .limit(1);
  if (error) throw error;
  if (memberships?.[0]?.family_id) return memberships[0].family_id;
  const created = await createFamily('My family');
  return created.id;
}

export async function addFamilyPerson(input: FamilyPersonInput) {
  if (!input.displayName.trim()) throw new Error('Name is required');
  if (!input.dateOfBirth) throw new Error('Date of birth is mandatory');
  if (!input.bloodGroup) throw new Error('Blood group is mandatory');
  if (!input.email?.trim() || !input.email.includes('@')) throw new Error('Email is mandatory');
  if (!input.phone?.trim()) throw new Error('Phone number is mandatory');
  const familyId = await ensureFamilyId();
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('family_people')
    .insert({
      family_id: familyId,
      display_name: input.displayName.trim(),
      date_of_birth: input.dateOfBirth,
      blood_group: input.bloodGroup,
      email: input.email?.trim().toLowerCase() || null,
      phone: input.phone?.trim() || null,
      relation: input.relation || null,
      created_by: user?.id,
      is_minor: isMinorFromDob(input.dateOfBirth),
      parental_consent_at: isMinorFromDob(input.dateOfBirth) ? new Date().toISOString() : null,
      guardian_user_id: isMinorFromDob(input.dateOfBirth) ? (await supabase.auth.getUser()).data.user?.id : null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateFamilyPerson(personId: string, patch: Record<string, any>) {
  const { error } = await supabase.from('family_people').update(patch).eq('id', personId);
  if (error) throw error;
}

export async function listFamilyPeople(familyId?: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  let fid = familyId;
  if (!fid) {
    const { data: memberships } = await supabase
      .from('family_members')
      .select('family_id')
      .eq('user_id', user.id)
      .limit(1);
    fid = memberships?.[0]?.family_id;
  }
  if (!fid) return [];
  const { data, error } = await supabase
    .from('family_people')
    .select('*')
    .eq('family_id', fid)
    .order('display_name');
  if (error) throw error;
  return data || [];
}

export async function deleteFamilyPerson(personId: string) {
  await supabase.from('vaccine_completions').delete().eq('person_id', personId);
  const { error } = await supabase.from('family_people').delete().eq('id', personId);
  if (error) throw error;
}

export async function listPersonVaccines(personId: string) {
  const { data, error } = await supabase
    .from('vaccine_completions')
    .select('*')
    .eq('person_id', personId);
  if (error) throw error;
  return data || [];
}

export async function markVaccineDone(personId: string, vaccineCode: string, done: boolean) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  // Prefer RPC if present
  try {
    const { error } = await supabase.rpc('mark_vaccine_done', {
      p_person_id: personId,
      p_vaccine_code: vaccineCode,
      p_done: done,
    });
    if (!error) return;
  } catch {}
  // Client fallback — unique on (person_id, vaccine_code)
  await supabase
    .from('vaccine_completions')
    .delete()
    .eq('person_id', personId)
    .eq('vaccine_code', vaccineCode);
  if (done) {
    const { error: e2 } = await supabase.from('vaccine_completions').insert({
      profile_id: user.id,
      person_id: personId,
      vaccine_code: vaccineCode,
      completed_on: new Date().toISOString().slice(0, 10),
    });
    if (e2) throw e2;
  }
}

export async function uploadPersonAvatar(personId: string) {
  const ImagePicker = await import('expo-image-picker');
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') throw new Error('Photo permission needed');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'] as any,
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const path = `${user.id}/people/${personId}_${Date.now()}.jpg`;
  const buffer = await (await fetch(asset.uri)).arrayBuffer();
  const { error: upErr } = await supabase.storage.from('avatars').upload(path, buffer, {
    upsert: true,
    contentType: 'image/jpeg',
  });
  if (upErr) throw new Error(upErr.message);
  await supabase.from('family_people').update({ avatar_path: path }).eq('id', personId);
  return path;
}

/** Self + all family people vaccine boards */
export async function pendingVaccinesBoard() {
  const { data: { user } } = await supabase.auth.getUser();
  const profile = user ? (await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()).data : null;
  const people = await listFamilyPeople();
  const board: any[] = [];

  // Main user as first "person"
  if (user && profile?.date_of_birth) {
    const catalog = vaccinesForAge(profile.date_of_birth, profile.state_code || 'TG');
    let rows: any[] = [];
    try {
      const { data } = await supabase.from('vaccine_completions').select('*').eq('person_id', user.id);
      rows = data || [];
    } catch {}
    const doneCodes = new Set(rows.filter((r) => r.completed_on || r.notes === 'done').map((r) => r.vaccine_code));
    const pending = catalog.filter((c) => !doneCodes.has(c.code)).map((c) => ({
      code: c.code,
      name: c.name,
      ageLabel: c.ageLabel,
      dueDate: vaccineDueDate(profile.date_of_birth, c.dueMonthsFromBirth),
      personId: user.id,
      personName: profile.full_name || 'You',
      dob: profile.date_of_birth,
    }));
    board.push({
      person: { id: user.id, display_name: profile.full_name || 'You', date_of_birth: profile.date_of_birth },
      pending,
      doneCount: catalog.length - pending.length,
      total: catalog.length,
      isSelf: true,
    });
  }

  for (const p of people) {
    const catalog = vaccinesForAge(p.date_of_birth, profile?.state_code || 'TG');
    let rows: any[] = [];
    try { rows = await listPersonVaccines(p.id); } catch {}
    const doneCodes = new Set(rows.filter((r) => r.completed_on || r.notes === 'done').map((r) => r.vaccine_code));
    const pending = catalog.filter((c) => !doneCodes.has(c.code)).map((c) => ({
      code: c.code,
      name: c.name,
      ageLabel: c.ageLabel,
      dueDate: vaccineDueDate(p.date_of_birth, c.dueMonthsFromBirth),
      personId: p.id,
      personName: p.display_name,
      dob: p.date_of_birth,
    }));
    board.push({
      person: p,
      pending,
      doneCount: catalog.length - pending.length,
      total: catalog.length,
      isSelf: false,
    });
  }
  return board;
}
