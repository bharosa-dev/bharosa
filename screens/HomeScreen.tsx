import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
  ScrollView,
  RefreshControl,
  TextInput,
  Modal,
} from 'react-native';
import { Profile } from '../lib/profile';
import {
  listMyDocumentsCached,
  listMyDocuments,
  getAttentionDocuments,
  formatExpiryLabel,
  computeVaultScore,
  quickAddWithPhoto,
  DocumentRow,
} from '../lib/documents';
import { filterDocumentsBySearch } from '../lib/search';
import { supabase } from '../lib/supabase';
import { getMyFamily } from '../lib/family';
import { todayDoseStats } from '../lib/medicines';

type Props = {
  profile: Profile | null;
  onSignOut: () => void;
  onOpenVault: () => void;
  onOpenDocument: (id: string, doc?: DocumentRow) => void;
  onOpenMedicines: () => void;
};

export default function HomeScreen({
  profile,
  onSignOut,
  onOpenVault,
  onOpenDocument,
  onOpenMedicines,
}: Props) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [attention, setAttention] = useState<DocumentRow[]>([]);
  const [score, setScore] = useState(0);
  const [tips, setTips] = useState<string[]>([]);
  const [ownedCount, setOwnedCount] = useState(0);
  const [sharedCount, setSharedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [medStats, setMedStats] = useState({ taken: 0, pending: 0, skipped: 0 });

  const applyDocs = useCallback(async (rows: DocumentRow[], userId: string | null) => {
    setDocs(rows);
    setAttention(getAttentionDocuments(rows, 30).slice(0, 5));
    if (userId) {
      setOwnedCount(rows.filter((d) => d.owner_user_id === userId).length);
      setSharedCount(rows.filter((d) => d.owner_user_id !== userId).length);
    }
    let hasFamily = false;
    try {
      hasFamily = !!(await getMyFamily());
    } catch {
      hasFamily = false;
    }
    const s = computeVaultScore({ docs: rows, uid: userId, hasFamily });
    setScore(s.score);
    setTips(s.tips);
  }, []);

  const load = useCallback(
    async (forceNetwork = false) => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const userId = userData.user?.id ?? null;
        const { docs: rows, fromCache } = await listMyDocumentsCached({
          forceNetwork,
        });
        await applyDocs(rows, userId);
        if (fromCache && !forceNetwork) {
          const fresh = await listMyDocuments();
          await applyDocs(fresh, userId);
        }
        try {
          setMedStats(await todayDoseStats());
        } catch {
          /* medicines table may not exist yet */
        }
      } finally {
        setLoading(false);
      }
    },
    [applyDocs]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const searchResults = filterDocumentsBySearch(docs, searchQ);

  const onQuickAdd = () => {
    Alert.alert('Add document', 'Photo first — details later', [
      {
        text: 'Camera',
        onPress: async () => {
          setAdding(true);
          const r = await quickAddWithPhoto('camera');
          setAdding(false);
          if (!r.ok) {
            if (r.message !== 'Cancelled') Alert.alert('Could not add', r.message);
            return;
          }
          await load(true);
          onOpenDocument(r.id);
        },
      },
      {
        text: 'Photo library',
        onPress: async () => {
          setAdding(true);
          const r = await quickAddWithPhoto('library');
          setAdding(false);
          if (!r.ok) {
            if (r.message !== 'Cancelled') Alert.alert('Could not add', r.message);
            return;
          }
          await load(true);
          onOpenDocument(r.id);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const displayName = profile?.full_name || 'there';
  const scoreColor =
    score >= 80 ? '#1F6F54' : score >= 50 ? '#AD8438' : '#A96A2A';

  return (
    <View style={{ flex: 1, backgroundColor: '#F7F7F5' }}>
      <ScrollView
        style={styles.home}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => load(true)} />
        }
      >
        <Text style={styles.brand}>Bharosa</Text>
        <Text style={styles.hello}>Hi, {displayName}</Text>

        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>Vault readiness</Text>
          <Text style={[styles.scoreNumber, { color: scoreColor }]}>
            {loading && docs.length === 0 ? '—' : score}
            <Text style={styles.scoreOutOf}> / 100</Text>
          </Text>
          {tips.map((t) => (
            <Text key={t} style={styles.tip}>
              • {t}
            </Text>
          ))}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{ownedCount}</Text>
            <Text style={styles.statLabel}>My docs</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{sharedCount}</Text>
            <Text style={styles.statLabel}>Shared</Text>
          </View>
        </View>

        <Pressable style={styles.medBanner} onPress={onOpenMedicines}>
          <Text style={styles.medTitle}>Today medicines</Text>
          <Text style={styles.medBody}>
            Taken {medStats.taken} · Pending {medStats.pending} · Skipped{' '}
            {medStats.skipped}
          </Text>
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Needs attention</Text>
          {attention.length === 0 ? (
            <Text style={styles.cardBody}>Nothing due in 30 days.</Text>
          ) : (
            attention.map((d) => (
              <Pressable
                key={d.id}
                style={styles.attentionRow}
                onPress={() => onOpenDocument(d.id, d)}
              >
                <Text style={styles.attentionTitle}>{d.title}</Text>
                <Text style={styles.attentionMeta}>
                  {formatExpiryLabel(d.expiry_date)}
                </Text>
              </Pressable>
            ))
          )}
        </View>

        <Pressable style={styles.secondaryBtn} onPress={onOpenVault}>
          <Text style={styles.secondaryBtnText}>Open full Vault</Text>
        </Pressable>

        <Pressable style={styles.signOut} onPress={onSignOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </ScrollView>

      <View style={styles.actionBar}>
        <Pressable style={styles.actionBtn} onPress={() => setSearchOpen(true)}>
          <Text style={styles.actionText}>Search</Text>
        </Pressable>
        <Pressable
          style={[styles.actionBtn, styles.actionPrimary]}
          onPress={onQuickAdd}
          disabled={adding}
        >
          {adding ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[styles.actionText, { color: '#fff' }]}>Add</Text>
          )}
        </Pressable>
        <Pressable style={styles.actionBtn} onPress={() => load(true)}>
          <Text style={styles.actionText}>Home</Text>
        </Pressable>
      </View>

      <Modal visible={searchOpen} animationType="slide">
        <View style={styles.searchModal}>
          <Text style={styles.searchTitle}>Search documents</Text>
          <TextInput
            style={styles.searchInput}
            placeholder='Try "washing" or "insurance"'
            placeholderTextColor="#8A8A8A"
            value={searchQ}
            onChangeText={setSearchQ}
            autoFocus
          />
          <ScrollView>
            {searchResults.map((d) => (
              <Pressable
                key={d.id}
                style={styles.searchRow}
                onPress={() => {
                  setSearchOpen(false);
                  onOpenDocument(d.id, d);
                }}
              >
                <Text style={styles.attentionTitle}>{d.title}</Text>
                <Text style={styles.rowMeta}>
                  {d.doc_type}
                  {d.issuer ? ` · ${d.issuer}` : ''}
                </Text>
              </Pressable>
            ))}
            {searchQ.trim() && searchResults.length === 0 && (
              <Text style={styles.cardBody}>No matches.</Text>
            )}
          </ScrollView>
          <Pressable style={styles.secondaryBtn} onPress={() => setSearchOpen(false)}>
            <Text style={styles.secondaryBtnText}>Close</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  home: { flex: 1, paddingHorizontal: 24, paddingTop: 56 },
  brand: { fontSize: 28, fontWeight: '700', color: '#152447' },
  hello: { fontSize: 16, color: '#5C5C5C', marginBottom: 16, marginTop: 4 },
  scoreCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  scoreLabel: { fontSize: 13, fontWeight: '600', color: '#5C5C5C', marginBottom: 4 },
  scoreNumber: { fontSize: 40, fontWeight: '700' },
  scoreOutOf: { fontSize: 18, color: '#5C5C5C', fontWeight: '600' },
  tip: { fontSize: 13, color: '#5C5C5C', marginTop: 4 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  statNumber: { fontSize: 28, fontWeight: '700', color: '#AD8438', marginBottom: 4 },
  statLabel: { fontSize: 13, color: '#5C5C5C', fontWeight: '600' },
  medBanner: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  medTitle: { fontSize: 16, fontWeight: '700', color: '#152447' },
  medBody: { fontSize: 14, color: '#5C5C5C', marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#152447', marginBottom: 8 },
  cardBody: { fontSize: 14, color: '#5C5C5C' },
  attentionRow: { marginBottom: 10 },
  attentionTitle: { fontSize: 15, fontWeight: '600', color: '#152447' },
  attentionMeta: { fontSize: 13, color: '#A96A2A', marginTop: 2 },
  rowMeta: { fontSize: 13, color: '#5C5C5C', marginTop: 2 },
  secondaryBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#AD8438',
  },
  secondaryBtnText: { color: '#AD8438', fontSize: 16, fontWeight: '600' },
  signOut: { marginTop: 20, alignItems: 'center', padding: 12 },
  signOutText: { color: '#5C5C5C', fontSize: 15 },
  actionBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: 16,
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  actionPrimary: { backgroundColor: '#AD8438', borderColor: '#AD8438' },
  actionText: { fontWeight: '700', color: '#152447', fontSize: 15 },
  searchModal: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    paddingTop: 56,
    paddingHorizontal: 24,
  },
  searchTitle: { fontSize: 22, fontWeight: '700', color: '#152447', marginBottom: 12 },
  searchInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#fff',
    fontSize: 16,
    marginBottom: 12,
    color: '#152447',
  },
  searchRow: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
});
