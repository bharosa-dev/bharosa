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

export type MedicineSchedule = {
  id: string;
  medicine_id: string;
  time_of_day: string;
  label: string | null;
};

export type DoseLog = {
  id: string;
  medicine_id: string;
  schedule_id: string | null;
  dose_date: string;
  status: 'pending' | 'taken' | 'skipped';
  taken_at: string | null;
};

export async function listMedicines(): Promise<Medicine[]> {
  const { data, error } = await supabase
    .from('medicines')
    .select('id, owner_user_id, name, dosage, notes, is_paused, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) {
    console.log('listMedicines', error.message);
    return [];
  }
  return (data ?? []) as Medicine[];
}

export async function addMedicine(input: {
  name: string;
  dosage?: string;
  notes?: string;
  time_of_day?: string;
  label?: string;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };

  const { data, error } = await supabase
    .from('medicines')
    .insert({
      owner_user_id: userData.user.id,
      name: input.name.trim(),
      dosage: input.dosage?.trim() || null,
      notes: input.notes?.trim() || null,
    })
    .select('id')
    .single();

  if (error) return { ok: false, message: error.message };

  if (input.time_of_day) {
    await supabase.from('medicine_schedules').insert({
      medicine_id: data.id,
      time_of_day: input.time_of_day,
      label: input.label || null,
    });
  }

  return { ok: true, id: data.id };
}

export async function setMedicinePaused(
  id: string,
  is_paused: boolean
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase
    .from('medicines')
    .update({ is_paused, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function softDeleteMedicine(
  id: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase
    .from('medicines')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function listSchedules(medicineId: string): Promise<MedicineSchedule[]> {
  const { data } = await supabase
    .from('medicine_schedules')
    .select('id, medicine_id, time_of_day, label')
    .eq('medicine_id', medicineId);
  return (data ?? []) as MedicineSchedule[];
}

export async function markDose(input: {
  medicine_id: string;
  schedule_id?: string | null;
  status: 'taken' | 'skipped' | 'pending';
  dose_date?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const dose_date =
    input.dose_date || new Date().toISOString().slice(0, 10);

  const { error } = await supabase.from('medicine_dose_logs').upsert(
    {
      medicine_id: input.medicine_id,
      schedule_id: input.schedule_id ?? null,
      dose_date,
      status: input.status,
      taken_at:
        input.status === 'taken' ? new Date().toISOString() : null,
    },
    { onConflict: 'medicine_id,schedule_id,dose_date' }
  );

  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function todayDoseStats(): Promise<{
  taken: number;
  pending: number;
  skipped: number;
}> {
  const today = new Date().toISOString().slice(0, 10);
  const meds = await listMedicines();
  const active = meds.filter((m) => !m.is_paused);
  if (!active.length) return { taken: 0, pending: 0, skipped: 0 };

  const ids = active.map((m) => m.id);
  const { data: logs } = await supabase
    .from('medicine_dose_logs')
    .select('status')
    .in('medicine_id', ids)
    .eq('dose_date', today);

  let taken = 0;
  let skipped = 0;
  for (const l of logs ?? []) {
    if (l.status === 'taken') taken++;
    if (l.status === 'skipped') skipped++;
  }
  // pending ≈ active meds without taken today (simple model)
  const pending = Math.max(0, active.length - taken - skipped);
  return { taken, pending, skipped };
}
