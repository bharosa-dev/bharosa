import { supabase } from './supabase';
import { LAB_TESTS, flagLabValue, LabFlag } from '../constants/labTests';

export type LabResultRow = {
  id?: string;
  document_id: string;
  test_code: string;
  test_name: string;
  value: number | null;
  unit?: string | null;
  flag?: LabFlag;
  notes?: string | null;
  collected_on?: string | null;
};

export type LabVisit = {
  id: string;
  document_id: string;
  collected_on: string;
  lab_name?: string | null;
  notes?: string | null;
  created_at?: string;
};

/** Keep last 10 visits per document; older ones soft-archived by delete of extras */
export async function listLabVisits(documentId: string): Promise<LabVisit[]> {
  const { data, error } = await supabase
    .from('lab_visits')
    .select('*')
    .eq('document_id', documentId)
    .order('collected_on', { ascending: false })
    .limit(10);
  if (error) throw error;
  return (data || []) as LabVisit[];
}

export async function listLabResultsForVisit(visitId: string): Promise<LabResultRow[]> {
  const { data, error } = await supabase
    .from('lab_results')
    .select('*')
    .eq('visit_id', visitId)
    .order('test_name');
  if (error) throw error;
  return (data || []) as LabResultRow[];
}

export async function saveLabVisitWithResults(params: {
  documentId: string;
  collectedOn: string;
  labName?: string;
  notes?: string;
  results: { testCode?: string; testName: string; value: number | null; unit?: string }[];
}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  const { data: visit, error: vErr } = await supabase
    .from('lab_visits')
    .insert({
      document_id: params.documentId,
      collected_on: params.collectedOn,
      lab_name: params.labName || null,
      notes: params.notes || null,
      owner_user_id: user.id,
    })
    .select()
    .single();
  if (vErr) throw vErr;

  const rows = params.results.map((r) => {
    const def = LAB_TESTS.find(
      (t) =>
        (r.testCode && t.code === r.testCode) ||
        t.name.toLowerCase() === r.testName.toLowerCase()
    );
    const flag = flagLabValue(r.value, def?.min ?? null, def?.max ?? null);
    return {
      visit_id: visit.id,
      document_id: params.documentId,
      test_code: r.testCode || def?.code || null,
      test_name: r.testName,
      value: r.value,
      unit: r.unit || def?.unit || null,
      ref_min: def?.min ?? null,
      ref_max: def?.max ?? null,
      flag,
      owner_user_id: user.id,
    };
  });

  if (rows.length) {
    const { error } = await supabase.from('lab_results').insert(rows);
    if (error) throw error;
  }

  // Trim to last 10 visits
  const { data: all } = await supabase
    .from('lab_visits')
    .select('id')
    .eq('document_id', params.documentId)
    .order('collected_on', { ascending: false });
  if (all && all.length > 10) {
    const drop = all.slice(10).map((x) => x.id);
    await supabase.from('lab_visits').delete().in('id', drop);
  }

  return visit;
}

export async function addLabVisitNote(visitId: string, note: string) {
  const { data: visit } = await supabase
    .from('lab_visits')
    .select('notes')
    .eq('id', visitId)
    .maybeSingle();
  const stamp = new Date().toISOString().slice(0, 10);
  const next = `${visit?.notes ? visit.notes + '\n' : ''}[${stamp}] ${note}`.trim();
  const { error } = await supabase.from('lab_visits').update({ notes: next }).eq('id', visitId);
  if (error) throw error;
}
