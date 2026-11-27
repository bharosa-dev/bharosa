/**
 * Medicine tracker — start/end dates, family assignee
 * Push body stays generic: "Bharosa: A medicine dose is due"
 */
import { supabase } from './supabase';
import { scheduleLocalReminder } from './notifications';

export type MedMode = 'course' | 'ongoing';

function minutesNow() {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

function parseTimeToMinutes(t?: string | null, rel?: string) {
  const map: Record<string, string> = {
    before_breakfast: '07:30', after_breakfast: '08:30',
    before_lunch: '12:30', after_lunch: '14:00',
    before_dinner: '19:00', after_dinner: '21:00', bedtime: '22:00',
  };
  const s = (t || map[rel || ''] || '08:00').slice(0, 5);
  const [hh, mm] = s.split(':').map(Number);
  return (hh || 0) * 60 + (mm || 0);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function inDateWindow(start?: string | null, end?: string | null) {
  const t = todayISO();
  if (start && t < start) return false;
  if (end && t > end) return false;
  return true;
}

export async function listMedications() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  // Owned
  const { data: owned, error } = await supabase
    .from('medications')
    .select('*, medication_schedule_slots(*)')
    .eq('owner_user_id', user.id)
    .order('created_at', { ascending: false });
  if (error) {
    console.log('listMedications', error);
    throw error;
  }
  // Assigned to me (matched email/phone/user id)
  let assigned: any[] = [];
  try {
    const email = (user.email || '').toLowerCase();
    const q = supabase
      .from('medications')
      .select('*, medication_schedule_slots(*)')
      .neq('owner_user_id', user.id)
      .eq('status', 'active');
    const { data: a1 } = await q.or(
      `assignee_user_id.eq.${user.id},assignee_email.eq.${email}`
    );
    assigned = a1 || [];
  } catch (e) {
    console.log('assigned meds', e);
  }
  const map = new Map<string, any>();
  for (const m of [...(owned || []), ...assigned]) {
    if (m.status === 'stopped') continue;
    map.set(m.id, { ...m, _isAssignee: m.owner_user_id !== user.id });
  }
  return Array.from(map.values());
}

export async function createMedication(input: {
  name: string;
  mode: MedMode;
  instructions?: string;
  start_date?: string | null;
  end_date?: string | null;
  assignee_person_id?: string | null;
  assignee_user_id?: string | null;
  assignee_email?: string | null;
  assignee_phone?: string | null;
  source_document_id?: string | null;
  tracking_enabled?: boolean;
  slots?: { food_relation: string; custom_time?: string | null }[];
}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  if (!input.start_date) throw new Error('Start date is required');
  if (input.mode === 'course' && !input.end_date) {
    // allow but warn at UI; store null only for ongoing
  }
  const { data, error } = await supabase.from('medications').insert({
    owner_user_id: user.id,
    name: input.name.trim(),
    mode: input.mode,
    instructions: input.instructions || null,
    start_date: input.start_date,
    end_date: input.mode === 'ongoing' ? null : (input.end_date || null),
    assignee_person_id: input.assignee_person_id || null,
    assignee_user_id: input.assignee_user_id || null,
    assignee_email: input.assignee_email || null,
    assignee_phone: input.assignee_phone || null,
    source_document_id: input.source_document_id || null,
    tracking_enabled: !!input.tracking_enabled,
    status: 'active',
  }).select().single();
  if (error) throw error;
  if (input.slots?.length) {
    const { error: e2 } = await supabase.from('medication_schedule_slots').insert(
      input.slots.map((s) => ({
        medication_id: data.id,
        food_relation: s.food_relation,
        custom_time: s.custom_time || null,
      }))
    );
    if (e2) console.log('slots', e2);
  }
  return data;
}

export async function updateMedication(
  id: string,
  input: {
    name?: string;
    instructions?: string | null;
    tracking_enabled?: boolean;
    status?: string;
    start_date?: string | null;
    end_date?: string | null;
    mode?: MedMode;
    assignee_person_id?: string | null;
    assignee_email?: string | null;
    assignee_phone?: string | null;
    slots?: { food_relation: string; custom_time?: string | null }[];
  }
) {
  const patch: any = {};
  if (input.name != null) patch.name = input.name.trim();
  if (input.instructions !== undefined) patch.instructions = input.instructions;
  if (input.tracking_enabled !== undefined) patch.tracking_enabled = input.tracking_enabled;
  if (input.status) patch.status = input.status;
  if (input.start_date !== undefined) patch.start_date = input.start_date;
  if (input.end_date !== undefined) patch.end_date = input.end_date;
  if (input.mode) patch.mode = input.mode;
  if (input.assignee_person_id !== undefined) patch.assignee_person_id = input.assignee_person_id;
  if (input.assignee_email !== undefined) patch.assignee_email = input.assignee_email;
  if (input.assignee_phone !== undefined) patch.assignee_phone = input.assignee_phone;
  if (Object.keys(patch).length) {
    const { error } = await supabase.from('medications').update(patch).eq('id', id);
    if (error) throw error;
  }
  if (input.slots) {
    await supabase.from('medication_schedule_slots').delete().eq('medication_id', id);
    if (input.slots.length) {
      await supabase.from('medication_schedule_slots').insert(
        input.slots.map((s) => ({
          medication_id: id,
          food_relation: s.food_relation,
          custom_time: s.custom_time || null,
        }))
      );
    }
  }
}

export async function setMedicationTracking(id: string, enabled: boolean) {
  const { error } = await supabase.from('medications').update({ tracking_enabled: enabled }).eq('id', id);
  if (error) throw error;
}

export async function listTodayDoses() {
  const meds = await listMedications();
  const active = meds.filter(
    (m: any) =>
      m.tracking_enabled &&
      m.status === 'active' &&
      inDateWindow(m.start_date, m.end_date)
  );
  const out: any[] = [];
  const today = todayISO();
  const nowM = minutesNow();
  for (const m of active) {
    for (const slot of m.medication_schedule_slots || []) {
      const sched = parseTimeToMinutes(slot.custom_time, slot.food_relation);
      out.push({
        id: `${m.id}_${slot.id}_${today}`,
        medication_id: m.id,
        slot_id: slot.id,
        medication_name: m.name,
        slot_label: slot.food_relation,
        status: 'pending',
        scheduled_minutes: sched,
        can_take: nowM >= sched,
        is_assignee: !!m._isAssignee,
      });
    }
  }
  return out;
}

export async function markDoseStatus(doseId: string, status: 'taken' | 'skipped' | 'missed' | 'snoozed') {
  const parts = doseId.split('_');
  const medId = parts[0];
  const slotId = parts[1];
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  if (status === 'taken') {
    try {
      const { data: slot } = await supabase.from('medication_schedule_slots').select('*').eq('id', slotId).maybeSingle();
      if (slot) {
        const sched = parseTimeToMinutes(slot.custom_time, slot.food_relation);
        if (minutesNow() < sched) {
          throw new Error('Too early — you can mark this dose after the scheduled time.');
        }
      }
    } catch (e: any) {
      if (e?.message?.includes('Too early')) throw e;
    }
  }
  if (status === 'snoozed') {
    try {
      await scheduleLocalReminder({
        id: `snooze-${doseId}`,
        title: 'Bharosa',
        body: 'A medicine dose is due',
        minutesFromNow: 15,
        channelId: 'medicines',
      });
    } catch {}
    return;
  }
  try {
    await supabase.from('medication_dose_events').insert({
      medication_id: medId,
      slot_id: slotId,
      user_id: user.id,
      status,
      event_date: todayISO(),
    });
  } catch (e) {
    console.log('dose event', e);
  }
}

export async function scheduleDoseRemindersForToday() {
  try {
    const doses = await listTodayDoses();
    for (const d of doses) {
      if (!d.can_take) {
        const delay = Math.max(1, d.scheduled_minutes - minutesNow());
        await scheduleLocalReminder({
          id: `med-${d.id}`,
          title: 'Bharosa',
          body: 'A medicine dose is due',
          minutesFromNow: delay,
          channelId: 'medicines',
        });
      }
    }
  } catch (e) {
    console.log('schedule doses', e);
  }
}
