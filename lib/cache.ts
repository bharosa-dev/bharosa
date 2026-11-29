import AsyncStorage from '@react-native-async-storage/async-storage';
import { DocumentRow } from './documents';

const DOCS_KEY = 'bharosa_docs_v4';
const OFFLINE_MAP_KEY = 'bharosa_offline_files_v4';

export async function getCachedDocuments(): Promise<DocumentRow[] | null> {
  try {
    const raw = await AsyncStorage.getItem(DOCS_KEY);
    return raw ? (JSON.parse(raw) as DocumentRow[]) : null;
  } catch {
    return null;
  }
}

export async function setCachedDocuments(docs: DocumentRow[]): Promise<void> {
  try {
    await AsyncStorage.setItem(DOCS_KEY, JSON.stringify(docs));
  } catch {
    /* ignore */
  }
}

export async function clearDocumentCache(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([DOCS_KEY]);
  } catch {
    /* ignore */
  }
}

/** Map documentId -> local file uri for offline open */
export async function getOfflineFileMap(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function setOfflineFileUri(
  documentId: string,
  localUri: string
): Promise<void> {
  const map = await getOfflineFileMap();
  map[documentId] = localUri;
  await AsyncStorage.setItem(OFFLINE_MAP_KEY, JSON.stringify(map));
}

export async function getOfflineFileUri(
  documentId: string
): Promise<string | null> {
  const map = await getOfflineFileMap();
  return map[documentId] || null;
}
