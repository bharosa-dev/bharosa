import { supabase } from './supabase';

export async function listVehicles() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from('vehicles')
    .select('*')
    .eq('owner_user_id', user.id)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createVehicle(input: {
  vehicle_type: string;
  maker?: string;
  model?: string;
  color?: string;
  reg_number?: string;
  notes?: string;
}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { data, error } = await supabase.from('vehicles').insert({
    owner_user_id: user.id,
    vehicle_type: input.vehicle_type,
    maker: input.maker || null,
    model: input.model || null,
    color: input.color || null,
    reg_number: input.reg_number || null,
    notes: input.notes || null,
  }).select().single();
  if (error) throw error;
  return data;
}

export async function deleteVehicle(id: string) {
  const { error } = await supabase.from('vehicles').delete().eq('id', id);
  if (error) throw error;
}
