import AsyncStorage from '@react-native-async-storage/async-storage';
import { DocumentRow } from './documents';

const DOCS_KEY = 'bharosa_docs_cache_v1';
const DOCS_TS_KEY = 'bharosa_docs_cache_ts_v1';

export async function getCachedDocuments(): Promise<DocumentRow[] | null> {
  try {
    const raw = await AsyncStorage.getItem(DOCS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DocumentRow[];
  } catch {
    return null;
  }
}

export async function setCachedDocuments(docs: DocumentRow[]): Promise<void> {
  try {
    await AsyncStorage.setItem(DOCS_KEY, JSON.stringify(docs));
    await AsyncStorage.setItem(DOCS_TS_KEY, String(Date.now()));
  } catch {
    // ignore cache write errors
  }
}

export async function clearDocumentCache(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([DOCS_KEY, DOCS_TS_KEY]);
  } catch {
    // ignore
  }
}
