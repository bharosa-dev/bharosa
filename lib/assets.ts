import { supabase } from './supabase';

export type AssetKind = 'vehicle' | 'appliance' | 'pet';

export async function listAssets(kind?: AssetKind) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  let q = supabase.from('assets').select('*').eq('owner_user_id', user.id).order('created_at', { ascending: false });
  if (kind) q = q.eq('kind', kind);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function createAsset(input: {
  kind: AssetKind;
  title: string;
  company?: string;
  model?: string;
  color?: string;
  vehicle_type?: string;
  reg_number?: string;
  notes?: string;
}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { data, error } = await supabase.from('assets').insert({
    owner_user_id: user.id,
    kind: input.kind,
    title: input.title.trim(),
    company: input.company || null,
    model: input.model || null,
    color: input.color || null,
    vehicle_type: input.vehicle_type || null,
    reg_number: input.reg_number || null,
    notes: input.notes || null,
  }).select().single();
  if (error) throw error;
  return data;
}

export async function deleteAsset(id: string) {
  const { error } = await supabase.from('assets').delete().eq('id', id);
  if (error) throw error;
}

export async function listDocsForAsset(assetId: string) {
  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('asset_id', assetId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export { listVehicles, createVehicle, deleteVehicle } from './vehicles';
