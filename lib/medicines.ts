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

export async function listMedicines(): Promise<Medicine[]> {
  const { data, error } = await supabase
    .from('medicines')
    .select('id, owner_user_id, name, dosage, notes, is_paused, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) return [];
  return (data ?? []) as Medicine[];
}

export async function addMedicine(input: {
  name: string;
  dosage?: string;
  notes?: string;
  time_of_day?: string;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };
  const { data, error } = await supabase
    .from('medicines')
    .insert({
      owner_user_id: userData.user.id,
      name: input.name.trim(),
      dosage: input.dosage || null,
      notes: input.notes || null,
    })
    .select('id')
    .single();
  if (error) return { ok: false, message: error.message };
  if (input.time_of_day) {
    await supabase.from('medicine_schedules').insert({
      medicine_id: data.id,
      time_of_day: input.time_of_day,
      label: 'Daily',
    });
  }
  return { ok: true, id: data.id };
}

export async function setMedicinePaused(id: string, is_paused: boolean) {
  const { error } = await supabase
    .from('medicines')
    .update({ is_paused })
    .eq('id', id);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function softDeleteMedicine(id: string) {
  const { error } = await supabase
    .from('medicines')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function markDose(input: {
  medicine_id: string;
  status: 'taken' | 'skipped' | 'pending';
}) {
  const dose_date = new Date().toISOString().slice(0, 10);
  const { error } = await supabase.from('medicine_dose_logs').insert({
    medicine_id: input.medicine_id,
    dose_date,
    status: input.status,
    taken_at: input.status === 'taken' ? new Date().toISOString() : null,
  });
  if (error) return { ok: false as const, message: error.message };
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
  const { data: meds } = await supabase
    .from('medicines')
    .select('id, name')
    .in('id', ids);
  return logs.map((l) => ({
    ...l,
    medicine_name: meds?.find((m) => m.id === l.medicine_id)?.name,
  }));
}

export async function todayDoseStats() {
  const meds = await listMedicines();
  const active = meds.filter((m) => !m.is_paused);
  const today = new Date().toISOString().slice(0, 10);
  const { data: logs } = await supabase
    .from('medicine_dose_logs')
    .select('status, medicine_id')
    .eq('dose_date', today)
    .in(
      'medicine_id',
      active.map((m) => m.id).concat(['00000000-0000-0000-0000-000000000000'])
    );
  let taken = 0;
  let skipped = 0;
  for (const l of logs ?? []) {
    if (l.status === 'taken') taken++;
    if (l.status === 'skipped') skipped++;
  }
  const pending = Math.max(0, active.length - taken - skipped);
  return { taken, pending, skipped };
}
