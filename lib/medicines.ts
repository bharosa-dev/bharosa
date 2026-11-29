import { supabase } from './supabase';

export type Medicine = {
  id: string;
  owner_user_id: string;
  name: string;
  dosage: string | null;
  notes: string | null;
  is_paused: boolean;
  created_at: string;
};

export type DoseLog = {
  id: string;
  medicine_id: string;
  dose_date: string;
  status: string;
  taken_at: string | null;
  created_at: string;
  medicine_name?: string;
};

function friendlyError(message: string): string {
  if (
    message.includes('relation') ||
    message.includes('does not exist') ||
    message.includes('schema cache')
  ) {
    return 'Medicine tables missing. Run sql/002_medicines.sql in Supabase.';
  }
  if (message.includes('row-level security') || message.includes('42501')) {
    return 'RLS blocked this action. Re-run medicines SQL policies in Supabase.';
  }
  return message;
}

export async function listMedicines(): Promise<
  { ok: true; data: Medicine[] } | { ok: false; message: string }
> {
  const { data, error } = await supabase
    .from('medicines')
    .select('id, owner_user_id, name, dosage, notes, is_paused, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) return { ok: false, message: friendlyError(error.message) };
  return { ok: true, data: (data ?? []) as Medicine[] };
}

export async function addMedicine(input: {
  name: string;
  dosage?: string;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };
  if (!input.name.trim()) return { ok: false, message: 'Enter medicine name' };

  const { data, error } = await supabase
    .from('medicines')
    .insert({
      owner_user_id: userData.user.id,
      name: input.name.trim(),
      dosage: input.dosage?.trim() || null,
    })
    .select('id')
    .single();

  if (error) return { ok: false, message: friendlyError(error.message) };
  return { ok: true, id: data.id };
}

export async function setMedicinePaused(id: string, is_paused: boolean) {
  const { error } = await supabase
    .from('medicines')
    .update({ is_paused })
    .eq('id', id);
  if (error) return { ok: false as const, message: friendlyError(error.message) };
  return { ok: true as const };
}

export async function softDeleteMedicine(id: string) {
  const { error } = await supabase
    .from('medicines')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false as const, message: friendlyError(error.message) };
  return { ok: true as const };
}

export async function markDose(medicine_id: string, status: 'taken' | 'skipped') {
  const dose_date = new Date().toISOString().slice(0, 10);
  const { error } = await supabase.from('medicine_dose_logs').insert({
    medicine_id,
    dose_date,
    status,
    taken_at: status === 'taken' ? new Date().toISOString() : null,
  });
  if (error) return { ok: false as const, message: friendlyError(error.message) };
  return { ok: true as const };
}

export async function listRecentDoseLogs(limit = 20): Promise<DoseLog[]> {
  const { data, error } = await supabase
    .from('medicine_dose_logs')
    .select('id, medicine_id, dose_date, status, taken_at, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  const logs = (data ?? []) as DoseLog[];
  const ids = Array.from(new Set(logs.map((l) => l.medicine_id)));
  if (!ids.length) return logs;
  const { data: meds } = await supabase.from('medicines').select('id, name').in('id', ids);
  return logs.map((l) => ({
    ...l,
    medicine_name: meds?.find((m) => m.id === l.medicine_id)?.name,
  }));
}
