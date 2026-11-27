import { Share } from 'react-native';
import { supabase } from './supabase';
import { logAudit } from './audit';

/** Bump when Privacy Policy text changes — forces re-consent */
export const DPDP_POLICY_VERSION = '2026.09-dpdp3';

export const PROCESSING_PURPOSES = [
  'account_and_security',
  'document_vault_and_reminders',
  'family_sharing',
  'health_records_user_uploaded',
  'customer_support',
  'product_improvement_aggregated',
] as const;

export const PURPOSE_LABELS: Record<string, string> = {
  account_and_security: 'Account & security (login, fraud prevention)',
  document_vault_and_reminders: 'Document vault & expiry reminders',
  family_sharing: 'Family sharing (view/edit with people you choose)',
  health_records_user_uploaded: 'Health-related records you upload (vaccines, medicines, labs)',
  customer_support: 'Customer support when you contact us',
  product_improvement_aggregated: 'Optional aggregated product improvement (no sale of documents)',
};

export async function hasAcceptedCurrentPolicy(): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from('user_consents')
    .select('version')
    .eq('user_id', user.id)
    .eq('consent_type', 'privacy_policy')
    .maybeSingle();
  return data?.version === DPDP_POLICY_VERSION;
}

export async function isAccountDeleted(): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.from('profiles').select('deleted_at').eq('id', user.id).maybeSingle();
  return !!(data as any)?.deleted_at;
}

export async function recordDpdpConsents(opts: {
  privacyAccepted: boolean;
  purposes?: string[];
  parentalForChildren?: boolean;
}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  if (!opts.privacyAccepted) throw new Error('Privacy policy must be accepted');
  const purposes = opts.purposes?.length ? opts.purposes : [...PROCESSING_PURPOSES];
  const now = new Date().toISOString();
  const rows = [
    {
      user_id: user.id,
      consent_type: 'privacy_policy',
      version: DPDP_POLICY_VERSION,
      accepted_at: now,
      meta: { purposes, parentalForChildren: !!opts.parentalForChildren },
    },
    {
      user_id: user.id,
      consent_type: 'processing_purposes',
      version: DPDP_POLICY_VERSION,
      accepted_at: now,
      meta: { purposes },
    },
  ];
  for (const row of rows) {
    const { error } = await supabase.from('user_consents').upsert(row as any, { onConflict: 'user_id,consent_type' });
    if (error) throw error;
  }
  await supabase.from('profiles').update({ privacy_policy_version: DPDP_POLICY_VERSION } as any).eq('id', user.id);
  await logAudit({ action: 'consent.record', entityType: 'user', entityId: user.id, meta: { version: DPDP_POLICY_VERSION } });
}

export async function withdrawConsent(consentType: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  if (consentType === 'privacy_policy') {
    throw new Error('Core privacy consent cannot be withdrawn while the account stays open. Delete the account instead.');
  }
  await supabase.from('user_consents').delete().eq('user_id', user.id).eq('consent_type', consentType);
  await supabase.from('consent_withdrawals').insert({
    user_id: user.id,
    consent_type: consentType,
    meta: { version: DPDP_POLICY_VERSION },
  });
  await logAudit({ action: 'consent.withdraw', entityType: 'user', entityId: user.id, meta: { consentType } });
}

export async function exportMyData(): Promise<object> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const [profile, docs, consents, tickets, people, shares, withdrawals] = await Promise.all([
    supabase.from('profiles').select('id,full_name,phone,blood_group,date_of_birth,state_code,area,privacy_policy_version,created_at').eq('id', user.id).maybeSingle(),
    supabase.from('documents').select('id,title,category,doc_type,issuer,expiry_date,secondary_date,reference_number,notes,track_on_score,created_at').eq('owner_user_id', user.id).is('deleted_at', null),
    supabase.from('user_consents').select('consent_type,version,accepted_at,meta').eq('user_id', user.id),
    supabase.from('support_tickets').select('subject,message,status,created_at').eq('user_id', user.id),
    supabase.from('family_people').select('display_name,date_of_birth,blood_group,relation,email,phone,is_minor,parental_consent_at'),
    supabase.from('document_shares').select('document_id,target_email,target_phone,role,channel,status,created_at,revoked_at').eq('shared_by', user.id).limit(50),
    supabase.from('consent_withdrawals').select('consent_type,withdrawn_at').eq('user_id', user.id),
  ]);
  const payload = {
    exported_at: new Date().toISOString(),
    policy_version: DPDP_POLICY_VERSION,
    data_principal_id: user.id,
    email: user.email,
    profile: profile.data,
    documents: docs.data || [],
    consents: consents.data || [],
    consent_withdrawals: withdrawals.data || [],
    support_tickets: tickets.data || [],
    family_people: people.data || [],
    shares_by_me: shares.data || [],
    note: 'File binaries are not embedded. Open the app to access stored files while your account is active.',
  };
  await logAudit({ action: 'dpdp.export', entityType: 'user', entityId: user.id });
  return payload;
}

function esc(v: any) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function buildExportHtml(data: any): string {
  const docs = (data.documents || [])
    .map((d: any) => `<tr><td>${esc(d.title)}</td><td>${esc(d.category)}</td><td>${esc(d.issuer)}</td><td>${esc(d.expiry_date)}</td></tr>`)
    .join('');
  const members = (data.family_people || [])
    .map((m: any) => `<tr><td>${esc(m.display_name)}</td><td>${esc(m.relation)}</td><td>${esc(m.date_of_birth)}</td><td>${esc(m.is_minor ? 'Yes' : 'No')}</td></tr>`)
    .join('');
  const p = data.profile || {};
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
  <style>
    body{font-family:system-ui,sans-serif;padding:24px;color:#1a2744}
    h1{margin-bottom:4px} h2{margin-top:24px;border-bottom:2px solid #c9a227;padding-bottom:6px}
    .muted{color:#666;font-size:12px} table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px}
    th,td{border:1px solid #ddd;padding:8px;text-align:left} th{background:#f7f3ea}
  </style></head><body>
  <h1>Bharosa — Your data export</h1>
  <p class="muted">Generated ${esc(data.exported_at)} · Policy ${esc(data.policy_version)}</p>
  <h2>Account</h2>
  <p>Email: ${esc(data.email)}<br/>Name: ${esc(p.full_name)}<br/>Phone: ${esc(p.phone)}<br/>DOB: ${esc(p.date_of_birth)} · Blood: ${esc(p.blood_group)}</p>
  <h2>Family members</h2>
  <table><tr><th>Name</th><th>Relation</th><th>DOB</th><th>Minor</th></tr>${members || '<tr><td colspan="4">None</td></tr>'}</table>
  <h2>Documents (metadata)</h2>
  <table><tr><th>Title</th><th>Category</th><th>Issuer</th><th>Expiry</th></tr>${docs || '<tr><td colspan="4">None</td></tr>'}</table>
  <h2>Consents</h2>
  <ul>${(data.consents || []).map((c: any) => `<li>${esc(c.consent_type)} v${esc(c.version)} at ${esc(c.accepted_at)}</li>`).join('') || '<li>None</li>'}</ul>
  <p class="muted">Keep this export private. Not a legal certificate.</p>
  </body></html>`;
}

export async function exportMyDataPdf() {
  const data = await exportMyData();
  try {
    const Print = require('expo-print');
    const Sharing = require('expo-sharing');
    const html = buildExportHtml(data);
    const { uri } = await Print.printToFileAsync({ html });
    if (Sharing && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Bharosa data export' });
    } else {
      await Share.share({ url: uri, message: 'Bharosa data export' });
    }
    return uri;
  } catch {
    const text = [
      `Bharosa data export ${data.exported_at}`,
      `Email: ${data.email}`,
      `Name: ${(data as any).profile?.full_name || '—'}`,
      `Documents: ${((data as any).documents || []).length}`,
      `Family: ${((data as any).family_people || []).length}`,
      `Consents: ${((data as any).consents || []).map((c: any) => c.consent_type).join(', ')}`,
      '',
      ...((data as any).documents || []).slice(0, 30).map((d: any) => `• ${d.title} [${d.category}] exp ${d.expiry_date || '—'}`),
    ].join('\n');
    await Share.share({ message: text, title: 'Bharosa data export' });
    return null;
  }
}

export async function requestAccountErasure() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  // Prefer RPC for atomic soft-delete
  const { error: rpcErr } = await supabase.rpc('request_account_erasure');
  if (rpcErr) {
    await supabase.from('documents').update({ deleted_at: new Date().toISOString() }).eq('owner_user_id', user.id).is('deleted_at', null);
    await supabase.from('document_shares').update({ revoked_at: new Date().toISOString(), status: 'revoked' }).eq('shared_by', user.id);
    await supabase.from('profiles').update({
      full_name: 'Deleted user',
      phone: null,
      blood_group: null,
      date_of_birth: null,
      avatar_path: null,
      push_token: null,
      deleted_at: new Date().toISOString(),
    } as any).eq('id', user.id);
    await supabase.from('deletion_requests').insert({ user_id: user.id, status: 'soft_deleted', notes: 'Client fallback erasure' });
  }
  await logAudit({ action: 'dpdp.erasure_request', entityType: 'user', entityId: user.id });
  await supabase.auth.signOut();
}

export const RETENTION_SUMMARY = {
  account: 'While account is active; cleared on erasure request (soft-delete).',
  documents: 'While account is active; soft-deleted on erasure. Backups follow Supabase provider retention.',
  support_tickets: 'About 10 days in-app for follow-up, then purge.',
  audit_logs: 'Limited period for security and support; not used for marketing.',
  shares: 'Active until revoked or account erasure.',
};
