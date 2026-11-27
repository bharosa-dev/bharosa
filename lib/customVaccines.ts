import { supabase } from './supabase';

export async function listCustomVaccines(personId?: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  let q = supabase.from('custom_vaccines').select('*').eq('owner_user_id', user.id).order('due_date', { ascending: true });
  if (personId) q = q.eq('person_id', personId);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function addCustomVaccine(input: {
  person_id: string;
  name: string;
  due_date?: string | null;
  given_date?: string | null;
  notes?: string | null;
}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  if (!input.name.trim()) throw new Error('Vaccine name required');
  const { data, error } = await supabase.from('custom_vaccines').insert({
    owner_user_id: user.id,
    person_id: input.person_id,
    name: input.name.trim(),
    due_date: input.due_date || null,
    given_date: input.given_date || null,
    notes: input.notes || null,
    completed: !!input.given_date,
  }).select().single();
  if (error) throw error;
  return data;
}

export async function markCustomVaccineDone(id: string, done: boolean) {
  const { error } = await supabase.from('custom_vaccines').update({
    completed: done,
    given_date: done ? new Date().toISOString().slice(0, 10) : null,
  }).eq('id', id);
  if (error) throw error;
}

export async function deleteCustomVaccine(id: string) {
  const { error } = await supabase.from('custom_vaccines').delete().eq('id', id);
  if (error) throw error;
}
