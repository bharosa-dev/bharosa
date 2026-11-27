import { supabase } from './supabase';

export async function logAudit(params: {
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValue?: any;
  newValue?: any;
  meta?: any;
}) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('audit_events').insert({
      actor_user_id: user?.id || null,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId || null,
      old_value: params.oldValue ?? null,
      new_value: params.newValue ?? null,
      meta: params.meta ?? null,
    });
  } catch (e) {
    console.log('audit log failed', e);
  }
}
