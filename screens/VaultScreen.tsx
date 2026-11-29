import { useCallback, useEffect, useState } from 'react';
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
import {
  listMyDocumentsFast,
  listMyDocuments,
  deleteDocumentPermanently,
  formatExpiryLabel,
  displayTitle,
  displaySubtitle,
  DocumentRow,
} from '../lib/documents';
import { en } from '../i18n/en';

type Props = {
  onOpenAdd: () => void;
  onOpenDocument: (id: string, doc: DocumentRow) => void;
};

export default function VaultScreen({ onOpenAdd, onOpenDocument }: Props) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    setError(null);
    const fast = await listMyDocumentsFast();
    setDocs(fast.docs);
    if (fast.error) setError(fast.error);
    setLoading(false);
    const res = await listMyDocuments();
    if (!res.ok) setError(res.message);
    else setDocs(res.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = docs.filter((d) => {
    const hay = `${displayTitle(d)} ${d.issuer || ''} ${d.doc_type}`.toLowerCase();
    return !q.trim() || hay.includes(q.trim().toLowerCase());
  });

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <Text style={styles.title}>{en.vault}</Text>
        <Pressable style={styles.add} onPress={onOpenAdd}>
          <Text style={styles.addText}>+</Text>
        </Pressable>
      </View>
      <TextInput
        style={styles.search}
        placeholder="Search item name…"
        placeholderTextColor="#999"
        value={q}
        onChangeText={setQ}
      />
      {error ? (
        <Text style={styles.err} onPress={load}>
          {error} · Tap to retry
        </Text>
      ) : null}
      {loading && !docs.length ? (
        <ActivityIndicator color="#AD8438" style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(i) => i.id}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={load} />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>{en.noDocuments}</Text>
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
              </View>
              <Pressable
                onPress={() =>
                  Alert.alert(en.remove, en.deleteConfirm, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: en.remove,
                      style: 'destructive',
                      onPress: async () => {
                        const r = await deleteDocumentPermanently(item.id);
                        if (!r.ok) Alert.alert(r.message);
                        else load();
                      },
                    },
                  ])
                }
              >
                <Text style={styles.del}>{en.remove}</Text>
              </Pressable>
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
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  title: { fontSize: 28, fontWeight: '800', color: '#152447' },
  add: {
    backgroundColor: '#AD8438',
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { color: '#fff', fontSize: 24, fontWeight: '700' },
  search: {
    margin: 22,
    marginBottom: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 12,
    color: '#152447',
  },
  err: { color: '#92400E', paddingHorizontal: 22, marginBottom: 8 },
  empty: { textAlign: 'center', color: '#777', marginTop: 40 },
  row: {
    flexDirection: 'row',
    marginHorizontal: 22,
    marginBottom: 8,
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECECEC',
    alignItems: 'center',
  },
  rowTitle: { fontSize: 17, fontWeight: '700', color: '#152447' },
  rowSub: { color: '#777', marginTop: 2 },
  exp: { color: '#B45309', fontWeight: '600', marginTop: 4 },
  del: { color: '#B45309', fontWeight: '700', marginLeft: 8 },
});
