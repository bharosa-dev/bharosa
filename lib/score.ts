import { supabase } from './supabase';

export type ScoreBreakdown = {
  total: number;
  grade: string;
  expired: number;
  dueSoon: number;
  ok: number;
  tracked: number;
};

function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

/** Deterministic score: only owned docs with track_on_score and a date */
export async function computeLifeScore(): Promise<ScoreBreakdown> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { total: 100, grade: '—', expired: 0, dueSoon: 0, ok: 0, tracked: 0 };
  }

  const { data, error } = await supabase
    .from('documents')
    .select('id,expiry_date,secondary_date,track_on_score,owner_user_id')
    .eq('owner_user_id', user.id)
    .is('deleted_at', null);

  if (error) console.log('score', error);

  const tracked = (data || []).filter(
    (d: any) => d.track_on_score !== false && (d.expiry_date || d.secondary_date)
  );

  let expired = 0;
  let dueSoon = 0;
  let ok = 0;

  for (const d of tracked) {
    const primary = daysUntil(d.expiry_date);
    const secondary = daysUntil(d.secondary_date);
    // worst status wins
    const candidates = [primary, secondary].filter((x) => x != null) as number[];
    if (!candidates.length) continue;
    const worst = Math.min(...candidates);
    if (worst < 0) expired += 1;
    else if (worst <= 30) dueSoon += 1;
    else ok += 1;
  }

  const n = tracked.length || 1;
  // published formula
  let total = Math.round(100 - (40 * expired + 15 * dueSoon) / Math.max(n, 1) * (n > 0 ? 1 : 0));
  // simpler clearer formula when counts matter more than ratio:
  total = Math.max(0, Math.min(100, 100 - 40 * expired - 15 * dueSoon));
  // if many OK docs, don't go negative; already capped

  let grade = 'A';
  if (total < 50) grade = 'D';
  else if (total < 70) grade = 'C';
  else if (total < 85) grade = 'B';
  else grade = 'A';
  if (expired > 0 && total > 70) grade = 'C';

  return {
    total: tracked.length ? total : 100,
    grade: tracked.length ? grade : 'A',
    expired,
    dueSoon,
    ok,
    tracked: tracked.length,
  };
}
