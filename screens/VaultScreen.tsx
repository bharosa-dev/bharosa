import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  TextInput,
  Alert,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';
import {
  listMyDocumentsFast,
  listMyDocuments,
  softDeleteDocument,
  formatExpiryLabel,
  displayTitle,
  displaySubtitle,
  DocumentRow,
} from '../lib/documents';
import { filterDocumentsBySearch } from '../lib/search';

type Props = {
  onOpenAdd: () => void;
  onOpenDocument: (id: string, doc: DocumentRow) => void;
};

export default function VaultScreen({ onOpenAdd, onOpenDocument }: Props) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    setUid(userData.user?.id ?? null);
    const { docs: rows } = await listMyDocumentsFast();
    setDocs(rows);
    setLoading(false);
    setDocs(await listMyDocuments());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(
    () => filterDocumentsBySearch(docs, q),
    [docs, q]
  );

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <Text style={styles.title}>Vault</Text>
        <Pressable style={styles.add} onPress={onOpenAdd}>
          <Text style={styles.addText}>+ Add</Text>
        </Pressable>
      </View>
      <TextInput
        style={styles.search}
        placeholder="Search by item name…"
        placeholderTextColor="#999"
        value={q}
        onChangeText={setQ}
      />
      {loading && !docs.length ? (
        <ActivityIndicator color="#AD8438" style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(i) => i.id}
          initialNumToRender={15}
          windowSize={7}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={load} />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>No documents yet. Tap + Add.</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              onPress={() => onOpenDocument(item.id, item)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{displayTitle(item)}</Text>
                <Text style={styles.rowSub}>{displaySubtitle(item)}</Text>
                {!!item.expiry_date && (
                  <Text style={styles.exp}>
                    {formatExpiryLabel(item.expiry_date)}
                  </Text>
                )}
                {uid && item.owner_user_id !== uid && (
                  <Text style={styles.shared}>Shared with you</Text>
                )}
              </View>
              {uid && item.owner_user_id === uid && (
                <Pressable
                  onPress={() =>
                    Alert.alert('Remove?', displayTitle(item), [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Remove',
                        style: 'destructive',
                        onPress: async () => {
                          await softDeleteDocument(item.id);
                          load();
                        },
                      },
                    ])
                  }
                >
                  <Text style={styles.del}>Del</Text>
                </Pressable>
              )}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5', paddingTop: 52 },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    marginBottom: 10,
  },
  title: { fontSize: 28, fontWeight: '800', color: '#152447' },
  add: {
    backgroundColor: '#AD8438',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  addText: { color: '#fff', fontWeight: '800' },
  search: {
    marginHorizontal: 22,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    color: '#152447',
    fontSize: 16,
  },
  empty: { textAlign: 'center', color: '#777', marginTop: 40 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 22,
    marginBottom: 8,
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },
  rowTitle: { fontSize: 17, fontWeight: '700', color: '#152447' },
  rowSub: { fontSize: 13, color: '#777', marginTop: 2 },
  exp: { fontSize: 13, color: '#B45309', fontWeight: '600', marginTop: 4 },
  shared: { fontSize: 12, color: '#1A5F9E', fontWeight: '600', marginTop: 4 },
  del: { color: '#B45309', fontWeight: '700', marginLeft: 8 },
});
