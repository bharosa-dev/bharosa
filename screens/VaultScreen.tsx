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
  listMyDocumentsCached,
  listMyDocuments,
  softDeleteDocument,
  formatExpiryLabel,
  displayTitle,
  displaySubtitle,
  DocumentRow,
} from '../lib/documents';
import { filterDocumentsBySearch } from '../lib/search';

type Props = {
  onOpenDocument: (id: string, doc: DocumentRow) => void;
  onOpenAdd: () => void;
};

export default function VaultScreen({ onOpenDocument, onOpenAdd }: Props) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'mine' | 'shared'>('all');

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    setUid(userData.user?.id ?? null);
    const { docs: rows } = await listMyDocumentsCached();
    setDocs(rows);
    setLoading(false);
    const fresh = await listMyDocuments();
    setDocs(fresh);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    let rows = docs;
    if (uid && filter === 'mine')
      rows = rows.filter((d) => d.owner_user_id === uid);
    if (uid && filter === 'shared')
      rows = rows.filter((d) => d.owner_user_id !== uid);
    return filterDocumentsBySearch(rows, query);
  }, [docs, query, filter, uid]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Vault</Text>
        <Pressable style={styles.add} onPress={onOpenAdd}>
          <Text style={styles.addText}>+ Add</Text>
        </Pressable>
      </View>
      <TextInput
        style={styles.search}
        placeholder="Search item name, type..."
        placeholderTextColor="#8A8A8A"
        value={query}
        onChangeText={setQuery}
      />
      <View style={styles.chips}>
        {(['all', 'mine', 'shared'] as const).map((k) => (
          <Pressable
            key={k}
            style={[styles.chip, filter === k && styles.chipOn]}
            onPress={() => setFilter(k)}
          >
            <Text style={[styles.chipText, filter === k && styles.chipTextOn]}>
              {k === 'all' ? 'All' : k === 'mine' ? 'Mine' : 'Shared'}
            </Text>
          </Pressable>
        ))}
      </View>
      {loading && docs.length === 0 ? (
        <ActivityIndicator color="#AD8438" style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(i) => i.id}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={load} />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>No documents. Tap + Add.</Text>
          }
          renderItem={({ item }) => {
            const isShared = !!(uid && item.owner_user_id !== uid);
            return (
              <Pressable
                style={styles.row}
                onPress={() => onOpenDocument(item.id, item)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{displayTitle(item)}</Text>
                  <Text style={styles.rowSub}>{displaySubtitle(item)}</Text>
                  {isShared && (
                    <Text style={styles.shared}>Shared with you</Text>
                  )}
                  {!!item.expiry_date && (
                    <Text style={styles.exp}>
                      {formatExpiryLabel(item.expiry_date)}
                    </Text>
                  )}
                </View>
                {!isShared && (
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
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5', paddingTop: 52 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    alignItems: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 28, fontWeight: '700', color: '#152447' },
  add: {
    backgroundColor: '#AD8438',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addText: { color: '#fff', fontWeight: '700' },
  search: {
    marginHorizontal: 24,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#fff',
    marginBottom: 8,
    color: '#152447',
  },
  chips: { flexDirection: 'row', paddingHorizontal: 24, gap: 8, marginBottom: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: '#152447', borderColor: '#152447' },
  chipText: { color: '#5C5C5C', fontWeight: '600', fontSize: 13 },
  chipTextOn: { color: '#fff' },
  empty: { textAlign: 'center', color: '#5C5C5C', marginTop: 40 },
  row: {
    flexDirection: 'row',
    marginHorizontal: 24,
    marginBottom: 8,
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    alignItems: 'center',
  },
  rowTitle: { fontSize: 16, fontWeight: '700', color: '#152447' },
  rowSub: { fontSize: 13, color: '#5C5C5C', marginTop: 2 },
  shared: { color: '#1A5F9E', fontSize: 12, fontWeight: '600', marginTop: 4 },
  exp: { color: '#A96A2A', fontSize: 13, marginTop: 4, fontWeight: '600' },
  del: { color: '#A96A2A', fontWeight: '600', marginLeft: 8 },
});
