import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from './supabase';
import { getCachedDocuments, setCachedDocuments } from './cache';
import { humanError } from './errors';

export type DocType =
  | 'appliance'
  | 'vehicle'
  | 'insurance'
  | 'id'
  | 'education'
  | 'other';

export type DocumentRow = {
  id: string;
  owner_user_id: string;
  title: string;
  item_name: string | null;
  doc_type: string;
  issuer: string | null;
  expiry_date: string | null;
  notes: string | null;
  file_path: string | null;
  file_mime: string | null;
  created_at: string;
  updated_at: string | null;
  deleted_at: string | null;
};

const SELECT =
  'id, owner_user_id, title, item_name, doc_type, issuer, expiry_date, notes, file_path, file_mime, created_at, updated_at, deleted_at';

export function displayTitle(d: DocumentRow): string {
  return (d.item_name || d.title || 'Untitled').trim();
}

export function displaySubtitle(d: DocumentRow): string {
  return [d.doc_type, d.issuer].filter(Boolean).join(' · ');
}

export async function listMyDocuments(): Promise<
  { ok: true; data: DocumentRow[] } | { ok: false; message: string }
> {
  const { data, error } = await supabase
    .from('documents')
    .select(SELECT)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) return { ok: false, message: humanError(error) };
  const rows = (data ?? []) as DocumentRow[];
  await setCachedDocuments(rows);
  return { ok: true, data: rows };
}

export async function listMyDocumentsFast(): Promise<{
  docs: DocumentRow[];
  fromCache: boolean;
  error?: string;
}> {
  const cached = await getCachedDocuments();
  if (cached) {
    void listMyDocuments();
    return { docs: cached, fromCache: true };
  }
  const res = await listMyDocuments();
  if (!res.ok) return { docs: [], fromCache: false, error: res.message };
  return { docs: res.data, fromCache: false };
}

export async function getDocumentById(
  id: string
): Promise<{ ok: true; data: DocumentRow } | { ok: false; message: string }> {
  const { data, error } = await supabase
    .from('documents')
    .select(SELECT)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) return { ok: false, message: humanError(error) };
  if (!data) return { ok: false, message: 'Document not found.' };
  return { ok: true, data: data as DocumentRow };
}

export async function createDocument(input: {
  item_name: string;
  doc_type: DocType;
  issuer?: string;
  expiry_date?: string;
  notes?: string;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Please sign in again.' };

  const { data, error } = await supabase.rpc('create_my_document', {
    p_title: input.item_name.trim(),
    p_doc_type: input.doc_type,
    p_issuer: input.issuer?.trim() || null,
    p_expiry_date: input.expiry_date || null,
    p_notes: input.notes?.trim() || null,
    p_item_name: input.item_name.trim(),
  });

  if (error) return { ok: false, message: humanError(error) };
  await listMyDocuments();
  return { ok: true, id: String(data) };
}

export async function updateDocument(
  id: string,
  fields: {
    title?: string;
    item_name?: string;
    issuer?: string | null;
    expiry_date?: string | null;
    notes?: string | null;
  }
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase
    .from('documents')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false, message: humanError(error) };
  await listMyDocuments();
  return { ok: true };
}

/** Hard delete row + storage object */
export async function deleteDocumentPermanently(
  id: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: path, error } = await supabase.rpc('delete_my_document', {
    p_id: id,
  });
  if (error) return { ok: false, message: humanError(error) };

  if (path && typeof path === 'string') {
    await supabase.storage.from('documents').remove([path]);
  }
  await listMyDocuments();
  return { ok: true };
}

export async function attachFile(
  documentId: string,
  source: 'image' | 'camera' | 'file'
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Please sign in again.' };

  let uri: string | null = null;
  let mime = 'image/jpeg';
  let name = `file_${Date.now()}.jpg`;

  try {
    if (source === 'file') {
      const res = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: ['image/*', 'application/pdf'],
      });
      if (res.canceled || !res.assets?.[0])
        return { ok: false, message: 'Cancelled' };
      uri = res.assets[0].uri;
      mime = res.assets[0].mimeType || 'application/pdf';
      name = res.assets[0].name || name;
    } else {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return { ok: false, message: 'Permission required' };
      const picked =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
          : await ImagePicker.launchImageLibraryAsync({
              quality: 0.7,
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
            });
      if (picked.canceled || !picked.assets?.[0])
        return { ok: false, message: 'Cancelled' };
      uri = picked.assets[0].uri;
    }

    const path = `${userData.user.id}/${documentId}/${Date.now()}_${name}`;
    const response = await fetch(uri!);
    const blob = await response.blob();
    if (blob.size > 10 * 1024 * 1024) {
      return { ok: false, message: 'File too large (max 10 MB).' };
    }

    const { error: upErr } = await supabase.storage
      .from('documents')
      .upload(path, blob, { contentType: mime, upsert: true });
    if (upErr) return { ok: false, message: humanError(upErr) };

    const { error } = await supabase
      .from('documents')
      .update({
        file_path: path,
        file_mime: mime,
        file_size_bytes: blob.size,
        updated_at: new Date().toISOString(),
      })
      .eq('id', documentId);
    if (error) return { ok: false, message: humanError(error) };
    await listMyDocuments();
    return { ok: true };
  } catch (e) {
    return { ok: false, message: humanError(e) };
  }
}

export async function getSignedUrl(
  filePath: string
): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const { data, error } = await supabase.storage
    .from('documents')
    .createSignedUrl(filePath, 300);
  if (error || !data?.signedUrl)
    return { ok: false, message: humanError(error || 'No URL') };
  return { ok: true, url: data.signedUrl };
}

export function formatExpiryLabel(expiry: string | null | undefined): string {
  if (!expiry) return '';
  const d = new Date(expiry + 'T12:00:00');
  if (isNaN(d.getTime())) return expiry;
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const diff = Math.ceil(
    (d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diff < 0) return `Expired ${Math.abs(diff)} days ago`;
  if (diff === 0) return 'Due today';
  if (diff <= 30) return `Due in ${diff} days`;
  return `Due ${expiry}`;
}

export function getDueSoon(docs: DocumentRow[], withinDays = 45): DocumentRow[] {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return docs
    .filter((d) => d.expiry_date)
    .map((d) => {
      const exp = new Date(d.expiry_date! + 'T12:00:00');
      const days = Math.ceil(
        (exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      return { d, days };
    })
    .filter((x) => x.days <= withinDays)
    .sort((a, b) => a.days - b.days)
    .map((x) => x.d);
}

/** Private helper score — not a certified rating */
export function helperScore(docs: DocumentRow[]): {
  score: number;
  tips: string[];
} {
  const tips: string[] = [];
  if (!docs.length) return { score: 0, tips: ['Add your first document'] };
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  let expired = 0;
  let due30 = 0;
  let withExpiry = 0;
  let withFile = 0;
  for (const d of docs) {
    if (d.file_path) withFile++;
    if (d.expiry_date) {
      withExpiry++;
      const exp = new Date(d.expiry_date + 'T12:00:00');
      const days = Math.ceil(
        (exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (days < 0) expired++;
      else if (days <= 30) due30++;
    }
  }
  const n = docs.length;
  let score = 30 + Math.min(25, n * 5);
  score += Math.round((withFile / n) * 15);
  score += Math.round((withExpiry / n) * 20);
  score -= Math.min(40, expired * 15);
  score -= Math.min(15, due30 * 5);
  if (expired) tips.push(`${expired} expired`);
  if (due30) tips.push(`${due30} due within 30 days`);
  if (!withExpiry) tips.push('Add expiry dates to get reminders');
  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    tips: tips.slice(0, 3),
  };
}
