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
} from 'react-native';
import { Profile } from '../lib/profile';
import {
  listMyDocumentsCached,
  listMyDocuments,
  getAttentionDocuments,
  formatExpiryLabel,
  displayTitle,
  DocumentRow,
} from '../lib/documents';
import { computeVaultScore } from '../lib/score';
import { filterDocumentsBySearch } from '../lib/search';
import { supabase } from '../lib/supabase';
import { getMyFamily } from '../lib/family';
import { todayDoseStats } from '../lib/medicines';

type Props = {
  profile: Profile | null;
  onOpenVault: () => void;
  onOpenAdd: () => void;
  onOpenMeds: () => void;
  onOpenFamily: () => void;
  onOpenAccount: () => void;
  onOpenDocument: (id: string, doc?: DocumentRow) => void;
};

export default function HomeScreen({
  profile,
  onOpenVault,
  onOpenAdd,
  onOpenMeds,
  onOpenFamily,
  onOpenAccount,
  onOpenDocument,
}: Props) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [score, setScore] = useState(0);
  const [tips, setTips] = useState<string[]>([]);
  const [owned, setOwned] = useState(0);
  const [shared, setShared] = useState(0);
  const [attention, setAttention] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const [med, setMed] = useState({ taken: 0, pending: 0, skipped: 0 });

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? null;
    const { docs: rows } = await listMyDocumentsCached();
    setDocs(rows);
    setAttention(getAttentionDocuments(rows, 30).slice(0, 5));
    if (uid) {
      setOwned(rows.filter((d) => d.owner_user_id === uid).length);
      setShared(rows.filter((d) => d.owner_user_id !== uid).length);
    }
    let hasFamily = false;
    try {
      hasFamily = !!(await getMyFamily());
    } catch {
      /* */
    }
    const s = computeVaultScore({ docs: rows, uid, hasFamily });
    setScore(s.score);
    setTips(s.tips);
    try {
      setMed(await todayDoseStats());
    } catch {
      /* */
    }
    setLoading(false);
    void listMyDocuments().then(async (fresh) => {
      setDocs(fresh);
      setAttention(getAttentionDocuments(fresh, 30).slice(0, 5));
      if (uid) {
        setOwned(fresh.filter((d) => d.owner_user_id === uid).length);
        setShared(fresh.filter((d) => d.owner_user_id !== uid).length);
      }
      const s2 = computeVaultScore({ docs: fresh, uid, hasFamily });
      setScore(s2.score);
      setTips(s2.tips);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const results = filterDocumentsBySearch(docs, q);
  const scoreColor =
    score >= 80 ? '#1F6F54' : score >= 50 ? '#AD8438' : '#A96A2A';

  return (
    <View style={{ flex: 1, backgroundColor: '#F7F7F5' }}>
      <ScrollView
        contentContainerStyle={styles.pad}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={load} />
        }
      >
        <Text style={styles.brand}>Bharosa</Text>
        <Text style={styles.hello}>
          Hi, {profile?.full_name || 'there'}
        </Text>

        <View style={styles.scoreCard}>
          <Text style={styles.muted}>Vault readiness</Text>
          <Text style={[styles.score, { color: scoreColor }]}>
            {score}
            <Text style={styles.out}> / 100</Text>
          </Text>
          {tips.map((t) => (
            <Text key={t} style={styles.tip}>
              • {t}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          <Pressable style={styles.tile} onPress={onOpenAdd}>
            <Text style={styles.tileTitle}>Add</Text>
            <Text style={styles.tileSub}>Document</Text>
          </Pressable>
          <Pressable style={styles.tile} onPress={() => setSearchOpen(true)}>
            <Text style={styles.tileTitle}>Search</Text>
            <Text style={styles.tileSub}>Find docs</Text>
          </Pressable>
          <Pressable style={styles.tile} onPress={onOpenVault}>
            <Text style={styles.tileTitle}>{owned}</Text>
            <Text style={styles.tileSub}>My docs</Text>
          </Pressable>
          <Pressable style={styles.tile} onPress={onOpenVault}>
            <Text style={styles.tileTitle}>{shared}</Text>
            <Text style={styles.tileSub}>Shared</Text>
          </Pressable>
          <Pressable style={styles.tile} onPress={onOpenMeds}>
            <Text style={styles.tileTitle}>
              {med.taken}/{med.taken + med.pending}
            </Text>
            <Text style={styles.tileSub}>Meds today</Text>
          </Pressable>
          <Pressable style={styles.tile} onPress={onOpenFamily}>
            <Text style={styles.tileTitle}>Family</Text>
            <Text style={styles.tileSub}>People</Text>
          </Pressable>
        </View>

        <Pressable style={styles.linkRow} onPress={onOpenAccount}>
          <Text style={styles.linkText}>My account →</Text>
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Needs attention</Text>
          {attention.length === 0 ? (
            <Text style={styles.muted}>Nothing due in 30 days</Text>
          ) : (
            attention.map((d) => (
              <Pressable
                key={d.id}
                onPress={() => onOpenDocument(d.id, d)}
                style={{ marginBottom: 8 }}
              >
                <Text style={styles.docTitle}>{displayTitle(d)}</Text>
                <Text style={styles.exp}>
                  {formatExpiryLabel(d.expiry_date)}
                </Text>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>

      <Modal visible={searchOpen} animationType="slide">
        <View style={styles.searchWrap}>
          <Text style={styles.cardTitle}>Search</Text>
          <TextInput
            style={styles.input}
            placeholder='e.g. washing, car, insurance'
            placeholderTextColor="#8A8A8A"
            value={q}
            onChangeText={setQ}
            autoFocus
          />
          <ScrollView>
            {results.map((d) => (
              <Pressable
                key={d.id}
                style={styles.searchRow}
                onPress={() => {
                  setSearchOpen(false);
                  onOpenDocument(d.id, d);
                }}
              >
                <Text style={styles.docTitle}>{displayTitle(d)}</Text>
                <Text style={styles.muted}>
                  {d.issuer || d.doc_type}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <Pressable
            style={styles.secondary}
            onPress={() => setSearchOpen(false)}
          >
            <Text style={styles.secondaryText}>Close</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 24 },
  brand: { fontSize: 28, fontWeight: '700', color: '#152447' },
  hello: { color: '#5C5C5C', marginBottom: 12, marginTop: 4 },
  scoreCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    marginBottom: 12,
  },
  score: { fontSize: 40, fontWeight: '700' },
  out: { fontSize: 18, color: '#5C5C5C' },
  tip: { color: '#5C5C5C', marginTop: 4, fontSize: 13 },
  muted: { color: '#5C5C5C', fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '31%',
    flexGrow: 1,
    minWidth: '30%',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  tileTitle: { fontSize: 18, fontWeight: '700', color: '#AD8438' },
  tileSub: { fontSize: 12, color: '#5C5C5C', marginTop: 4 },
  linkRow: { marginVertical: 12 },
  linkText: { color: '#1A5F9E', fontWeight: '600' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#152447',
    marginBottom: 8,
  },
  docTitle: { fontSize: 15, fontWeight: '600', color: '#152447' },
  exp: { fontSize: 13, color: '#A96A2A' },
  searchWrap: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    paddingTop: 56,
    paddingHorizontal: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#fff',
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
  secondary: {
    borderWidth: 1,
    borderColor: '#AD8438',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginVertical: 16,
  },
  secondaryText: { color: '#AD8438', fontWeight: '600' },
});
