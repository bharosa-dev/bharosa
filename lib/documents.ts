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
  confirmation_status: string | null;
  sensitivity: string | null;
  file_path: string | null;
  file_mime: string | null;
  file_size_bytes: number | null;
  extracted_fields: Record<string, unknown> | null;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
};

const SELECT =
  'id, owner_user_id, title, doc_type, issuer, expiry_date, notes, confirmation_status, sensitivity, file_path, file_mime, file_size_bytes, extracted_fields, created_at, updated_at';

/** Instant list from cache, then network (writes cache). */
export async function listMyDocumentsCached(
  opts?: { forceNetwork?: boolean }
): Promise<{ docs: DocumentRow[]; fromCache: boolean }> {
  if (!opts?.forceNetwork) {
    const cached = await getCachedDocuments();
    if (cached && cached.length >= 0) {
      // fire-and-forget refresh
      void refreshDocumentsInBackground();
      return { docs: cached, fromCache: true };
    }
  }

  const docs = await listMyDocumentsNetwork();
  await setCachedDocuments(docs);
  return { docs, fromCache: false };
}

async function refreshDocumentsInBackground() {
  try {
    const docs = await listMyDocumentsNetwork();
    await setCachedDocuments(docs);
  } catch {
    // ignore background errors
  }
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

/** Always network; updates cache. */
export async function listMyDocuments(): Promise<DocumentRow[]> {
  const docs = await listMyDocumentsNetwork();
  await setCachedDocuments(docs);
  return docs;
}

export async function getDocumentById(id: string): Promise<DocumentRow | null> {
  const { data, error } = await supabase
    .from('documents')
    .select(SELECT)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) {
    console.log('getDocumentById', error.message);
    return null;
  }
  return data as DocumentRow | null;
}

export async function createDocument(input: {
  title: string;
  doc_type?: string;
  issuer?: string;
  expiry_date?: string;
  notes?: string;
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { ok: false, message: 'Not signed in' };
  }

  const { data, error } = await supabase.rpc('create_my_document', {
    p_title: input.title.trim(),
    p_doc_type: input.doc_type?.trim() || 'other',
    p_issuer: input.issuer?.trim() || null,
    p_expiry_date: input.expiry_date || null,
    p_notes: input.notes?.trim() || null,
  });

  if (error) {
    return {
      ok: false,
      message: `${error.message} | ${error.code ?? ''} | ${error.details ?? ''}`,
    };
  }
  if (!data) return { ok: false, message: 'No document id returned' };

  await listMyDocuments(); // refresh cache
  return { ok: true, id: String(data) };
}

/** One-tap: create doc + attach image in one flow. */
export async function quickAddWithPhoto(source: 'camera' | 'library'): Promise<
  | { ok: true; id: string }
  | { ok: false; message: string }
> {
  const perm =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!perm.granted) {
    return { ok: false, message: 'Permission required' };
  }

  const picked =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({
          quality: 0.7,
          allowsEditing: false,
        })
      : await ImagePicker.launchImageLibraryAsync({
          quality: 0.7,
          allowsEditing: false,
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
        });

  if (picked.canceled || !picked.assets?.[0]) {
    return { ok: false, message: 'Cancelled' };
  }

  const asset = picked.assets[0];
  const title = `Document ${new Date().toLocaleDateString()}`;

  const created = await createDocument({
    title,
    doc_type: 'other',
  });
  if (!created.ok) return created;

  const attached = await attachFileToDocument(created.id, 'image', asset.uri);
  if (!attached.ok) {
    // doc exists without file — still ok
    return { ok: true, id: created.id };
  }
  return { ok: true, id: created.id };
}

export async function updateDocument(
  id: string,
  patch: {
    title?: string;
    doc_type?: string;
    issuer?: string | null;
    expiry_date?: string | null;
  }
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase
    .from('documents')
    .update({
      ...patch,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) return { ok: false, message: error.message };
  await listMyDocuments();
  return { ok: true };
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
  fields: { title: string; issuer?: string; expiry_date?: string | null }
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase
    .from('documents')
    .update({
      title: fields.title.trim(),
      issuer: fields.issuer?.trim() || null,
      expiry_date: fields.expiry_date || null,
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
  source: 'image' | 'camera' | 'file',
  preselectedUri?: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: 'Not signed in' };

  let uri: string | null = preselectedUri ?? null;
  let mime = 'image/jpeg';
  let name = `file_${Date.now()}.jpg`;

  if (!uri) {
    if (source === 'file') {
      const res = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) {
        return { ok: false, message: 'Cancelled' };
      }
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
      if (picked.canceled || !picked.assets?.[0]) {
        return { ok: false, message: 'Cancelled' };
      }
      uri = picked.assets[0].uri;
      mime = picked.assets[0].mimeType || 'image/jpeg';
    }
  }

  const path = `${userData.user.id}/${documentId}/${Date.now()}_${name}`;
  const response = await fetch(uri);
  const blob = await response.blob();

  const { error: upErr } = await supabase.storage
    .from('documents')
    .upload(path, blob, { contentType: mime, upsert: true });

  if (upErr) return { ok: false, message: upErr.message };

  const { error } = await supabase
    .from('documents')
    .update({
      file_path: path,
      file_mime: mime,
      updated_at: new Date().toISOString(),
    })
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
  const diff = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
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

export function computeVaultScore(input: {
  docs: DocumentRow[];
  uid: string | null;
  hasFamily: boolean;
}): { score: number; tips: string[] } {
  const { docs, uid, hasFamily } = input;
  const tips: string[] = [];
  let score = 0;
  const mine = uid ? docs.filter((d) => d.owner_user_id === uid) : docs;

  if (mine.length > 0) score += 20;
  else tips.push('Add your first document');

  if (mine.length >= 3) score += 20;
  else if (mine.length > 0) tips.push('Add a few more important documents');

  const withFile = mine.filter((d) => !!d.file_path).length;
  if (mine.length > 0 && withFile === mine.length) score += 15;
  else if (withFile > 0) score += 8;
  else if (mine.length > 0) tips.push('Attach photos to documents');

  const withExpiry = mine.filter((d) => !!d.expiry_date).length;
  if (mine.length > 0 && withExpiry >= Math.ceil(mine.length * 0.5)) score += 15;
  else if (withExpiry > 0) score += 7;
  else if (mine.length > 0) tips.push('Set expiry dates where they matter');

  const confirmed = mine.filter(
    (d) => d.confirmation_status === 'user_confirmed'
  ).length;
  if (mine.length > 0 && confirmed >= Math.ceil(mine.length * 0.5)) score += 15;
  else if (confirmed > 0) score += 7;
  else if (mine.length > 0) tips.push('Confirm document details');

  if (hasFamily) score += 15;
  else tips.push('Create a family to share securely');

  return { score: Math.min(100, score), tips: tips.slice(0, 3) };
}
