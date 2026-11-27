import { supabase } from './supabase';

/** Simple engagement points (client-side). */
export async function addPoints(amount: number, reason: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  try {
    await supabase.from('point_events').insert({
      user_id: user.id,
      points: amount,
      reason,
    });
  } catch (e) {
    console.log('points', e);
  }
}

export async function getPointsTotal(): Promise<number> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return 0;
  try {
    const { data } = await supabase.from('point_events').select('points').eq('user_id', user.id);
    return (data || []).reduce((s: number, r: any) => s + (r.points || 0), 0);
  } catch {
    return 0;
  }
}
