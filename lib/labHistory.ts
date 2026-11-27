import { supabase } from './supabase';

/** Keep last 10 lab visits per person/document */
export async function listLabVisits(documentId: string) {
  const { data, error } = await supabase
    .from('lab_visits')
    .select('*, lab_visit_results(*)')
    .eq('document_id', documentId)
    .order('visited_on', { ascending: false })
    .limit(10);
  if (error) throw error;
  return data || [];
}

export async function addLabVisit(input: {
  document_id: string;
  person_id?: string | null;
  visited_on: string;
  lab_name?: string;
  notes?: string;
  results: { test_code?: string; test_name: string; value: number | null; unit?: string; flag?: string }[];
}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { data: visit, error } = await supabase.from('lab_visits').insert({
    document_id: input.document_id,
    person_id: input.person_id || null,
    owner_user_id: user.id,
    visited_on: input.visited_on,
    lab_name: input.lab_name || null,
    notes: input.notes || null,
  }).select().single();
  if (error) throw error;
  if (input.results?.length) {
    await supabase.from('lab_visit_results').insert(
      input.results.map((r) => ({
        visit_id: visit.id,
        test_code: r.test_code || null,
        test_name: r.test_name,
        value_num: r.value,
        unit: r.unit || null,
        flag: r.flag || null,
      }))
    );
  }
  // prune > 10
  const all = await listLabVisits(input.document_id);
  if (all.length > 10) {
    const drop = all.slice(10);
    for (const d of drop) {
      await supabase.from('lab_visits').delete().eq('id', d.id);
    }
  }
  return visit;
}
