import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { supabase } from './supabase';
import {
  getCachedDocuments,
  setCachedDocuments,
  setOfflineFileUri,
  getOfflineFileUri,
} from './cache';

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
  confirmation_status?: string | null;
  file_path: string | null;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
};

const SELECT =
  'id, owner_user_id, title, doc_type, issuer, expiry_date, notes, item_name, category, meta, confirmation_status, file_path, created_at, updated_at';

/** What user sees first in lists */
export function displayTitle(d: DocumentRow): string {
  const name = (d.item_name || d.title || 'Untitled').trim();
  return name;
}

export function displaySubtitle(d: DocumentRow): string {
  return [d.doc_type, d.issuer].filter(Boolean).join(' · ');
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

/** Instant UI: cache first, then refresh */
export async function listMyDocumentsFast(): Promise<{
  docs: DocumentRow[];
  fromCache: boolean;
}> {
  const cached = await getCachedDocuments();
  if (cached && cached.length >= 0) {
    void listMyDocuments();
    return { docs: cached, fromCache: true };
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

export async function createDocumentSimple(input: {
  title: string;
  item_name?: string;
  doc_type?: string;
  issuer?: string;
  expiry_date?: string;
  notes?: string;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };

  const title = (input.item_name || input.title || 'Untitled').trim();

  const { data, error } = await supabase.rpc('create_my_document', {
    p_title: title,
    p_doc_type: input.doc_type || 'other',
    p_issuer: input.issuer || null,
    p_expiry_date: input.expiry_date || null,
    p_notes: input.notes || null,
    p_item_name: input.item_name || title,
    p_category: input.doc_type || 'other',
    p_meta: {},
  });

  if (!error && data) {
    await listMyDocuments();
    return { ok: true, id: String(data) };
  }

  // Fallback insert if RPC signature differs
  const { data: row, error: e2 } = await supabase
    .from('documents')
    .insert({
      owner_user_id: userData.user.id,
      title,
      item_name: input.item_name || title,
      doc_type: input.doc_type || 'other',
      issuer: input.issuer || null,
      expiry_date: input.expiry_date || null,
      notes: input.notes || null,
    })
    .select('id')
    .single();

  if (e2) {
    return {
      ok: false,
      message: (error?.message || '') + ' | ' + e2.message,
    };
  }
  await listMyDocuments();
  return { ok: true, id: String(row.id) };
}

export async function softDeleteDocument(id: string) {
  const { error } = await supabase
    .from('documents')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false as const, message: error.message };
  await listMyDocuments();
  return { ok: true as const };
}

export async function updateDocumentFields(
  id: string,
  fields: {
    title?: string;
    item_name?: string;
    issuer?: string | null;
    expiry_date?: string | null;
  }
) {
  const { error } = await supabase
    .from('documents')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) return { ok: false as const, message: error.message };
  await listMyDocuments();
  return { ok: true as const };
}

export async function attachFileToDocument(
  documentId: string,
  source: 'image' | 'camera' | 'file'
) {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false as const, message: 'Not signed in' };

  let uri: string | null = null;
  let mime = 'image/jpeg';
  let name = `file_${Date.now()}.jpg`;

  if (source === 'file') {
    const res = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0])
      return { ok: false as const, message: 'Cancelled' };
    uri = res.assets[0].uri;
    mime = res.assets[0].mimeType || 'application/octet-stream';
    name = res.assets[0].name || name;
  } else {
    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted)
      return { ok: false as const, message: 'Permission required' };
    const picked =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({
            quality: 0.7,
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
          });
    if (picked.canceled || !picked.assets?.[0])
      return { ok: false as const, message: 'Cancelled' };
    uri = picked.assets[0].uri;
  }

  const path = `${userData.user.id}/${documentId}/${Date.now()}_${name}`;
  const response = await fetch(uri!);
  const blob = await response.blob();
  const { error: upErr } = await supabase.storage
    .from('documents')
    .upload(path, blob, { contentType: mime, upsert: true });
  if (upErr) return { ok: false as const, message: upErr.message };

  const { error } = await supabase
    .from('documents')
    .update({ file_path: path })
    .eq('id', documentId);
  if (error) return { ok: false as const, message: error.message };
  await listMyDocuments();
  return { ok: true as const };
}

export async function getDocumentSignedUrl(filePath: string) {
  const { data, error } = await supabase.storage
    .from('documents')
    .createSignedUrl(filePath, 600);
  if (error) return null;
  return data.signedUrl;
}

/** Download file to device so it works offline later */
export async function saveDocumentForOffline(
  doc: DocumentRow
): Promise<{ ok: true; uri: string } | { ok: false; message: string }> {
  if (!doc.file_path) {
    return { ok: false, message: 'No file attached to this document' };
  }
  const url = await getDocumentSignedUrl(doc.file_path);
  if (!url) return { ok: false, message: 'Could not get download link' };

  const dir = FileSystem.documentDirectory + 'bharosa_offline/';
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(
    () => undefined
  );
  const ext = doc.file_path.split('.').pop() || 'bin';
  const local = `${dir}${doc.id}.${ext}`;
  const result = await FileSystem.downloadAsync(url, local);
  await setOfflineFileUri(doc.id, result.uri);
  return { ok: true, uri: result.uri };
}

export async function openDocumentFile(doc: DocumentRow): Promise<{
  ok: true;
  uri: string;
  offline: boolean;
} | { ok: false; message: string }> {
  const local = await getOfflineFileUri(doc.id);
  if (local) {
    const info = await FileSystem.getInfoAsync(local);
    if (info.exists) return { ok: true, uri: local, offline: true };
  }
  if (!doc.file_path) return { ok: false, message: 'No file' };
  const url = await getDocumentSignedUrl(doc.file_path);
  if (!url) return { ok: false, message: 'Need internet to open (not saved offline)' };
  return { ok: true, uri: url, offline: false };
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
  if (diff === 0) return 'Due today';
  if (diff <= 30) return `Due in ${diff} days`;
  return `Due ${expiry}`;
}

export function getDueSoon(
  docs: DocumentRow[],
  withinDays = 45
): DocumentRow[] {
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
