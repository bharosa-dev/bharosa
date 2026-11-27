import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { supabase } from '../lib/supabase';
import {
  listMyDocumentsCached,
  listMyDocuments,
  softDeleteDocument,
  formatExpiryLabel,
  quickAddWithPhoto,
  DocumentRow,
} from '../lib/documents';
import {
  removeSharedDocFromMyVault,
  listMySharedOutDocumentIds,
} from '../lib/sharing';
import { filterDocumentsBySearch } from '../lib/search';

type Props = {
  onBack: () => void;
  onOpenDocument: (id: string, doc: DocumentRow) => void;
};

type SectionFilter = 'all' | 'mine' | 'shared';

export default function VaultScreen({ onBack, onOpenDocument }: Props) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [sharedOutIds, setSharedOutIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async (forceNetwork = false) => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? null;
    setMyUserId(uid);

    const { docs: rows } = await listMyDocumentsCached({ forceNetwork });
    setDocs(rows);

    if (uid) {
      const mineIds = rows
        .filter((d) => d.owner_user_id === uid)
        .map((d) => d.id);
      setSharedOutIds(await listMySharedOutDocumentIds(uid, mineIds));
    }

    if (!forceNetwork) {
      const fresh = await listMyDocuments();
      setDocs(fresh);
      if (uid) {
        const mineIds = fresh
          .filter((d) => d.owner_user_id === uid)
          .map((d) => d.id);
        setSharedOutIds(await listMySharedOutDocumentIds(uid, mineIds));
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
    let t: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase
      .channel('vault-docs-speed')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'documents' },
        () => {
          if (t) clearTimeout(t);
          t = setTimeout(() => load(true), 800);
        }
      )
      .subscribe();
    return () => {
      if (t) clearTimeout(t);
      supabase.removeChannel(channel);
    };
  }, [load]);

  const listData = useMemo(() => {
    let rows = docs;
    if (myUserId && sectionFilter === 'mine') {
      rows = rows.filter((d) => d.owner_user_id === myUserId);
    } else if (myUserId && sectionFilter === 'shared') {
      rows = rows.filter((d) => d.owner_user_id !== myUserId);
    }
    rows = filterDocumentsBySearch(rows, query);
    return rows;
  }, [docs, query, sectionFilter, myUserId]);

  const onQuickAdd = () => {
    Alert.alert('Add document', 'Photo first — details later', [
      {
        text: 'Camera',
        onPress: async () => {
          setAdding(true);
          const r = await quickAddWithPhoto('camera');
          setAdding(false);
          if (!r.ok) {
            if (r.message !== 'Cancelled') Alert.alert('Error', r.message);
            return;
          }
          await load(true);
          const doc = (await listMyDocuments()).find((d) => d.id === r.id);
          if (doc) onOpenDocument(r.id, doc);
        },
      },
      {
        text: 'Library',
        onPress: async () => {
          setAdding(true);
          const r = await quickAddWithPhoto('library');
          setAdding(false);
          if (!r.ok) {
            if (r.message !== 'Cancelled') Alert.alert('Error', r.message);
            return;
          }
          await load(true);
          const doc = (await listMyDocuments()).find((d) => d.id === r.id);
          if (doc) onOpenDocument(r.id, doc);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const onDelete = (item: DocumentRow) => {
    const isShared = myUserId && item.owner_user_id !== myUserId;
    if (isShared) {
      Alert.alert('Remove for you only?', item.title, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const r = await removeSharedDocFromMyVault(item.id);
            if (!r.ok) Alert.alert('Error', r.message);
            else await load(true);
          },
        },
      ]);
    } else {
      Alert.alert('Remove document?', item.title, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const r = await softDeleteDocument(item.id);
            if (!r.ok) Alert.alert('Error', r.message);
            else await load(true);
          },
        },
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onBack}>
          <Text style={styles.back}>← Home</Text>
        </Pressable>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Vault</Text>
          <Pressable
            style={styles.addBtn}
            onPress={onQuickAdd}
            disabled={adding}
          >
            {adding ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.addBtnText}>+ Add</Text>
            )}
          </Pressable>
        </View>
      </View>

      <TextInput
        style={styles.search}
        placeholder="Search..."
        placeholderTextColor="#8A8A8A"
        value={query}
        onChangeText={setQuery}
      />

      <View style={styles.chips}>
        {(
          [
            ['all', 'All'],
            ['mine', 'Mine'],
            ['shared', 'Shared'],
          ] as const
        ).map(([key, label]) => (
          <Pressable
            key={key}
            style={[styles.chip, sectionFilter === key && styles.chipOn]}
            onPress={() => setSectionFilter(key)}
          >
            <Text
              style={[
                styles.chipText,
                sectionFilter === key && styles.chipTextOn,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading && docs.length === 0 ? (
        <ActivityIndicator style={{ marginTop: 32 }} color="#AD8438" />
      ) : (
        <FlatList
          data={listData}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => load(true)}
            />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>No documents. Tap + Add.</Text>
          }
          initialNumToRender={12}
          windowSize={8}
          renderItem={({ item }) => {
            const isShared = !!(myUserId && item.owner_user_id !== myUserId);
            return (
              <Pressable
                style={styles.row}
                onPress={() => onOpenDocument(item.id, item)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowMeta}>
                    {item.doc_type}
                    {item.file_path ? ' · File' : ''}
                  </Text>
                  {!isShared && sharedOutIds.has(item.id) && (
                    <Text style={styles.sharedOut}>Shared with family</Text>
                  )}
                  {isShared && (
                    <Text style={styles.sharedIn}>Shared with you</Text>
                  )}
                  {!!item.expiry_date && (
                    <Text style={styles.expiry}>
                      {formatExpiryLabel(item.expiry_date)}
                    </Text>
                  )}
                </View>
                <Pressable onPress={() => onDelete(item)}>
                  <Text style={styles.delete}>
                    {isShared ? 'Remove' : 'Delete'}
                  </Text>
                </Pressable>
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
  header: { paddingHorizontal: 24, marginBottom: 8 },
  back: { color: '#1A5F9E', fontSize: 16, marginBottom: 8 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 28, fontWeight: '700', color: '#152447' },
  addBtn: {
    backgroundColor: '#AD8438',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    minWidth: 64,
    alignItems: 'center',
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  search: {
    marginHorizontal: 24,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    fontSize: 16,
    color: '#152447',
  },
  chips: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    marginBottom: 8,
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  chipOn: { backgroundColor: '#152447', borderColor: '#152447' },
  chipText: { fontSize: 13, color: '#5C5C5C', fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  empty: {
    textAlign: 'center',
    color: '#5C5C5C',
    marginTop: 40,
    paddingHorizontal: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 24,
    marginBottom: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  rowTitle: { fontSize: 16, fontWeight: '600', color: '#152447' },
  rowMeta: { fontSize: 13, color: '#5C5C5C', marginTop: 2 },
  sharedOut: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '700',
    color: '#AD8438',
  },
  sharedIn: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '700',
    color: '#1A5F9E',
  },
  expiry: {
    fontSize: 13,
    color: '#A96A2A',
    marginTop: 4,
    fontWeight: '600',
  },
  delete: { color: '#A96A2A', fontWeight: '600', marginLeft: 8 },
});
