import { supabase } from './supabase';

export type MasterMeta = { key: string; version: string; last_verified: string; notes?: string };

export async function getMasterMeta(): Promise<MasterMeta[]> {
  const { data, error } = await supabase.from('master_data_meta').select('*');
  if (error) throw error;
  return (data || []) as MasterMeta[];
}

export async function listVendorCare() {
  const { data, error } = await supabase.from('master_vendor_care').select('*').order('name');
  if (error) throw error;
  return data || [];
}

export async function findVendorCareDb(issuer?: string | null) {
  if (!issuer) return null;
  const rows = await listVendorCare();
  const q = issuer.toLowerCase();
  return (
    rows.find((r: any) => r.name.toLowerCase() === q) ||
    rows.find((r: any) => q.includes(r.name.toLowerCase()) || r.name.toLowerCase().includes(q)) ||
    null
  );
}

export async function listLabTestsDb() {
  const { data, error } = await supabase.from('master_lab_tests').select('*').order('name');
  if (error) throw error;
  return data || [];
}

export async function listInsurersDb() {
  const { data, error } = await supabase.from('master_insurers').select('name').order('name');
  if (error) throw error;
  return (data || []).map((r: any) => r.name);
}

export async function listApplianceBrandsDb() {
  const { data, error } = await supabase.from('master_appliance_brands').select('name').order('name');
  if (error) throw error;
  return (data || []).map((r: any) => r.name);
}

export async function listVehicleMakersDb() {
  const { data, error } = await supabase.from('master_vehicle_makers').select('name').order('name');
  if (error) throw error;
  return (data || []).map((r: any) => r.name);
}

export async function listPucRules() {
  const { data, error } = await supabase.from('master_puc_rules').select('*');
  if (error) throw error;
  return data || [];
}

/** Suggest PUC expiry = fromDate + validity_months for vehicle class */
export function suggestPucExpiry(fromIso: string, validityMonths: number): string {
  const d = new Date(fromIso);
  d.setMonth(d.getMonth() + validityMonths);
  return d.toISOString().slice(0, 10);
}
