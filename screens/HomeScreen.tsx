import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  RefreshControl,
  TextInput,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Profile } from '../lib/profile';
import {
  listMyDocumentsFast,
  listMyDocuments,
  getDueSoon,
  formatExpiryLabel,
  displayTitle,
  DocumentRow,
} from '../lib/documents';
import { computeVaultScore } from '../lib/score';
import { filterDocumentsBySearch } from '../lib/search';
import { supabase } from '../lib/supabase';

type Props = {
  profile: Profile | null;
  onOpenAdd: () => void;
  onOpenVault: () => void;
  onOpenDocument: (id: string, doc?: DocumentRow) => void;
};

export default function HomeScreen({
  profile,
  onOpenAdd,
  onOpenVault,
  onOpenDocument,
}: Props) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [score, setScore] = useState(0);
  const [tips, setTips] = useState<string[]>([]);
  const [due, setDue] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const [uid, setUid] = useState<string | null>(null);

  const apply = useCallback((rows: DocumentRow[], userId: string | null) => {
    setDocs(rows);
    setDue(getDueSoon(rows, 45).slice(0, 8));
    const s = computeVaultScore({ docs: rows, uid: userId });
    setScore(s.score);
    setTips(s.tips);
  }, []);

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id ?? null;
    setUid(userId);
    const { docs: rows } = await listMyDocumentsFast();
    apply(rows, userId);
    setLoading(false);
    const fresh = await listMyDocuments();
    apply(fresh, userId);
  }, [apply]);

  useEffect(() => {
    load();
  }, [load]);

  const results = filterDocumentsBySearch(docs, q);
  const scoreColor =
    score >= 75 ? '#1F6F54' : score >= 45 ? '#AD8438' : '#B45309';

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.pad}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={load} />
        }
      >
        <Text style={styles.hello}>
          Hello{profile?.full_name ? `, ${profile.full_name}` : ''}
        </Text>
        <Text style={styles.brand}>Bharosa</Text>

        {/* Score */}
        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>Vault score</Text>
          <Text style={[styles.scoreNum, { color: scoreColor }]}>
            {loading && !docs.length ? '…' : score}
            <Text style={styles.scoreMax}> / 100</Text>
          </Text>
          {tips.map((t) => (
            <Text key={t} style={styles.tip}>
              {t}
            </Text>
          ))}
        </View>

        {/* Only two big actions */}
        <View style={styles.actions}>
          <Pressable style={styles.btnPrimary} onPress={onOpenAdd}>
            <Text style={styles.btnPrimaryText}>+ Add document</Text>
          </Pressable>
          <Pressable
            style={styles.btnSecondary}
            onPress={() => setSearchOpen(true)}
          >
            <Text style={styles.btnSecondaryText}>Search</Text>
          </Pressable>
        </View>

        {/* Due soon — simple dashboard */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>Due soon</Text>
            <Pressable onPress={onOpenVault}>
              <Text style={styles.link}>All docs</Text>
            </Pressable>
          </View>
          {due.length === 0 ? (
            <Text style={styles.muted}>Nothing due in the next 45 days.</Text>
          ) : (
            due.map((d) => (
              <Pressable
                key={d.id}
                style={styles.dueRow}
                onPress={() => onOpenDocument(d.id, d)}
              >
                <Text style={styles.dueTitle}>{displayTitle(d)}</Text>
                <Text style={styles.dueMeta}>
                  {formatExpiryLabel(d.expiry_date)}
                  {d.issuer ? ` · ${d.issuer}` : ''}
                </Text>
              </Pressable>
            ))
          )}
        </View>

        <Text style={styles.footerHint}>
          {uid
            ? `${docs.filter((d) => d.owner_user_id === uid).length} documents in vault`
            : ''}
        </Text>
      </ScrollView>

      <Modal visible={searchOpen} animationType="fade">
        <View style={styles.modal}>
          <Text style={styles.cardTitle}>Search</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="washing, car, insurance…"
            placeholderTextColor="#999"
            value={q}
            onChangeText={setQ}
            autoFocus
          />
          <ScrollView>
            {results.map((d) => (
              <Pressable
                key={d.id}
                style={styles.dueRow}
                onPress={() => {
                  setSearchOpen(false);
                  onOpenDocument(d.id, d);
                }}
              >
                <Text style={styles.dueTitle}>{displayTitle(d)}</Text>
                <Text style={styles.muted}>{d.issuer || d.doc_type}</Text>
              </Pressable>
            ))}
            {!!q.trim() && results.length === 0 && (
              <Text style={styles.muted}>No matches</Text>
            )}
          </ScrollView>
          <Pressable
            style={styles.btnSecondary}
            onPress={() => setSearchOpen(false)}
          >
            <Text style={styles.btnSecondaryText}>Close</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F5' },
  pad: { paddingHorizontal: 22, paddingTop: 56, paddingBottom: 32 },
  hello: { fontSize: 15, color: '#666' },
  brand: {
    fontSize: 30,
    fontWeight: '800',
    color: '#152447',
    marginBottom: 16,
  },
  scoreCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#ECECEC',
    marginBottom: 16,
  },
  scoreLabel: { fontSize: 13, color: '#666', fontWeight: '600' },
  scoreNum: { fontSize: 48, fontWeight: '800', marginTop: 4 },
  scoreMax: { fontSize: 20, color: '#888', fontWeight: '600' },
  tip: { marginTop: 6, color: '#555', fontSize: 14 },
  actions: { gap: 10, marginBottom: 16 },
  btnPrimary: {
    backgroundColor: '#AD8438',
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
  },
  btnPrimaryText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  btnSecondary: {
    borderWidth: 1.5,
    borderColor: '#AD8438',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  btnSecondaryText: { color: '#AD8438', fontSize: 16, fontWeight: '700' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },
  cardHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#152447' },
  link: { color: '#1A5F9E', fontWeight: '600' },
  muted: { color: '#777', fontSize: 14 },
  dueRow: {
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F3F3',
  },
  dueTitle: { fontSize: 16, fontWeight: '700', color: '#152447' },
  dueMeta: { fontSize: 13, color: '#B45309', marginTop: 3, fontWeight: '600' },
  footerHint: {
    textAlign: 'center',
    color: '#999',
    marginTop: 20,
    fontSize: 13,
  },
  modal: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    paddingTop: 56,
    paddingHorizontal: 22,
    paddingBottom: 24,
  },
  searchInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
    marginVertical: 12,
    color: '#152447',
  },
});
