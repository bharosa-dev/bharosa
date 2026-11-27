import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from './supabase';
import { getCachedDocuments, setCachedDocuments } from './cache';

export type DocumentRow = {
  id: string;
  owner_user_id: string;
  title: string;
  doc_type: string;
  issuer: string | null;
  expiry_date: string | null;
  notes: string | null;
  item_name?: string | null;
  category?: string | null;
  meta?: Record<string, unknown> | null;
  confirmation_status: string | null;
  file_path: string | null;
  file_mime?: string | null;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
};

const SELECT =
  'id, owner_user_id, title, doc_type, issuer, expiry_date, notes, item_name, category, meta, confirmation_status, file_path, file_mime, created_at, updated_at';

export function displayTitle(d: DocumentRow): string {
  return (d.item_name || d.title || 'Untitled').trim();
}

export function displaySubtitle(d: DocumentRow): string {
  const bits = [d.doc_type, d.issuer].filter(Boolean);
  return bits.join(' · ');
}

export async function listMyDocumentsNetwork(): Promise<DocumentRow[]> {
  const { data, error } = await supabase
    .from('documents')
    .select(SELECT)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) {
    console.log('listMyDocuments', error.message);
    return [];
  }
  return (data ?? []) as DocumentRow[];
}

export async function listMyDocuments(): Promise<DocumentRow[]> {
  const docs = await listMyDocumentsNetwork();
  await setCachedDocuments(docs);
  return docs;
}

export async function listMyDocumentsCached(opts?: {
  forceNetwork?: boolean;
}): Promise<{ docs: DocumentRow[]; fromCache: boolean }> {
  if (!opts?.forceNetwork) {
    const cached = await getCachedDocuments();
    if (cached) {
      void listMyDocuments();
      return { docs: cached, fromCache: true };
    }
  }
  const docs = await listMyDocuments();
  return { docs, fromCache: false };
}

export async function getDocumentById(id: string): Promise<DocumentRow | null> {
  const { data, error } = await supabase
    .from('documents')
    .select(SELECT)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) return null;
  return data as DocumentRow | null;
}

export async function createDocumentStructured(input: {
  title: string;
  doc_type: string;
  issuer?: string;
  expiry_date?: string;
  notes?: string;
  item_name?: string;
  category?: string;
  meta?: Record<string, unknown>;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };

  const { data, error } = await supabase.rpc('create_my_document', {
    p_title: input.title.trim() || input.item_name || 'Untitled',
    p_doc_type: input.doc_type || 'other',
    p_issuer: input.issuer || null,
    p_expiry_date: input.expiry_date || null,
    p_notes: input.notes || null,
    p_item_name: input.item_name || null,
    p_category: input.category || null,
    p_meta: input.meta || {},
  });

  if (error) {
    // Fallback if RPC not updated yet
    const { data: row, error: e2 } = await supabase
      .from('documents')
      .insert({
        owner_user_id: userData.user.id,
        title: input.title.trim() || input.item_name || 'Untitled',
        doc_type: input.doc_type || 'other',
        issuer: input.issuer || null,
        expiry_date: input.expiry_date || null,
        notes: input.notes || null,
        item_name: input.item_name || null,
        category: input.category || null,
        meta: input.meta || {},
      })
      .select('id')
      .single();
    if (e2) return { ok: false, message: error.message + ' | ' + e2.message };
    await listMyDocuments();
    return { ok: true, id: String(row.id) };
  }

  await listMyDocuments();
  return { ok: true, id: String(data) };
}

export async function softDeleteDocument(
  id: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase
    .from('documents')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false, message: error.message };
  await listMyDocuments();
  return { ok: true };
}

export async function confirmDocumentFields(
  id: string,
  fields: {
    title?: string;
    item_name?: string;
    issuer?: string;
    expiry_date?: string | null;
    notes?: string;
  }
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase
    .from('documents')
    .update({
      ...fields,
      confirmation_status: 'user_confirmed',
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) return { ok: false, message: error.message };
  await listMyDocuments();
  return { ok: true };
}

export async function attachFileToDocument(
  documentId: string,
  source: 'image' | 'camera' | 'file'
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };

  let uri: string | null = null;
  let mime = 'image/jpeg';
  let name = `file_${Date.now()}.jpg`;

  if (source === 'file') {
    const res = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return { ok: false, message: 'Cancelled' };
    uri = res.assets[0].uri;
    mime = res.assets[0].mimeType || 'application/octet-stream';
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
  const { error: upErr } = await supabase.storage
    .from('documents')
    .upload(path, blob, { contentType: mime, upsert: true });
  if (upErr) return { ok: false, message: upErr.message };

  const { error } = await supabase
    .from('documents')
    .update({ file_path: path, file_mime: mime })
    .eq('id', documentId);
  if (error) return { ok: false, message: error.message };
  await listMyDocuments();
  return { ok: true };
}

export async function getDocumentSignedUrl(
  filePath: string
): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('documents')
    .createSignedUrl(filePath, 300);
  if (error) return null;
  return data.signedUrl;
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
  if (diff < 0) return `Expired ${Math.abs(diff)}d ago`;
  if (diff === 0) return 'Expires today';
  if (diff <= 30) return `Expires in ${diff}d`;
  return `Expires ${expiry}`;
}

export function getAttentionDocuments(
  docs: DocumentRow[],
  withinDays = 30
): DocumentRow[] {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return docs
    .filter((d) => d.expiry_date)
    .filter((d) => {
      const exp = new Date(d.expiry_date! + 'T12:00:00');
      const diff = Math.ceil(
        (exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      return diff <= withinDays;
    })
    .sort((a, b) => (a.expiry_date! > b.expiry_date! ? 1 : -1));
}
