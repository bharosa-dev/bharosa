import { supabase } from './supabase';

export type LifePackKey = 'identity_basics' | 'health_cover' | 'vehicle_ready' | 'home_warranty' | 'family_vaccines';

export const LIFE_PACK_DEFS: {
  key: LifePackKey;
  title: string;
  description: string;
  suggestedCategories: string[];
}[] = [
  {
    key: 'identity_basics',
    title: 'Identity basics',
    description: 'Aadhaar, PAN, passport or DL — so renewals never surprise you.',
    suggestedCategories: ['identity'],
  },
  {
    key: 'health_cover',
    title: 'Health cover',
    description: 'Health insurance + latest labs for the household.',
    suggestedCategories: ['health', 'insurance'],
  },
  {
    key: 'vehicle_ready',
    title: 'Vehicle ready',
    description: 'RC, insurance, PUC for every vehicle.',
    suggestedCategories: ['vehicles', 'insurance'],
  },
  {
    key: 'home_warranty',
    title: 'Home warranties',
    description: 'AC, fridge, RO — warranty & AMC dates.',
    suggestedCategories: ['appliances'],
  },
  {
    key: 'family_vaccines',
    title: 'Family vaccines',
    description: 'Age-based schedule for you and kids (by state).',
    suggestedCategories: ['vaccines'],
  },
];

export async function listMyLifePacks() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase.from('life_packs').select('*').eq('user_id', user.id);
  if (error) throw error;
  return data || [];
}

export async function activateLifePack(packKey: LifePackKey) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { data, error } = await supabase.from('life_packs').upsert({
    user_id: user.id,
    pack_key: packKey,
    status: 'active',
    activated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,pack_key' }).select().single();
  if (error) throw error;
  return data;
}
