import AsyncStorage from '@react-native-async-storage/async-storage';
import { DocumentRow } from './documents';

const KEY = 'bharosa_v5_docs_meta';

/** Metadata only — no file bytes (offline ID files disabled until app lock) */
export async function getCachedDocuments(): Promise<DocumentRow[] | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function setCachedDocuments(docs: DocumentRow[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(docs));
  } catch {
    /* ignore */
  }
}

export async function clearCaches(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
