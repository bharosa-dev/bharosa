import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';

const BUCKET = 'documents';

export type PickedFile = {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
};

export async function pickDocumentFile(): Promise<PickedFile | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['image/*', 'application/pdf'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  return {
    uri: a.uri,
    name: a.name || 'document.pdf',
    mimeType: a.mimeType || 'application/pdf',
    size: a.size,
  };
}

export async function pickCameraOrGallery(): Promise<PickedFile | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Photo permission needed');
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.85,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  const name = a.fileName || `photo_${Date.now()}.jpg`;
  return {
    uri: a.uri,
    name,
    mimeType: a.mimeType || 'image/jpeg',
    size: a.fileSize,
  };
}

export async function uploadDocumentFile(
  documentId: string,
  file: PickedFile
): Promise<{ path: string; publicUrl?: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  const ext = file.name.split('.').pop() || 'bin';
  const path = `${user.id}/${documentId}/${Date.now()}.${ext}`;

  const response = await fetch(file.uri);
  const buffer = await response.arrayBuffer();

  const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, {
    contentType: file.mimeType,
    upsert: true,
  });
  if (error) throw error;

  await supabase
    .from('documents')
    .update({
      file_path: path,
      file_name: file.name,
      file_mime: file.mimeType,
    })
    .eq('id', documentId);

  return { path };
}

export async function getDocumentFileUrl(path?: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) return null;
  return data?.signedUrl || null;
}

/** Warranty / AMC types require an attached bill */
export function fileRequiredForDoc(category?: string | null, docType?: string | null) {
  const c = (category || '').toLowerCase();
  const t = (docType || '').toLowerCase();
  if (c === 'appliances' || c === 'home') return true;
  if (t.includes('warranty') || t.includes('amc')) return true;
  return false;
}
