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
  Alert,
} from 'react-native';
import { Profile } from '../lib/profile';
import {
  listMyDocumentsFast,
  listMyDocuments,
  getDueSoon,
  formatExpiryLabel,
  displayTitle,
  helperScore,
  DocumentRow,
} from '../lib/documents';
import { scheduleLocalExpiryReminders } from '../lib/reminders';
import { en } from '../i18n/en';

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
  const [due, setDue] = useState<DocumentRow[]>([]);
  const [score, setScore] = useState(0);
  const [tips, setTips] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');

  const apply = (rows: DocumentRow[]) => {
    setDocs(rows);
    setDue(getDueSoon(rows, 45).slice(0, 8));
    const s = helperScore(rows);
    setScore(s.score);
    setTips(s.tips);
  };

  const load = useCallback(async () => {
    setError(null);
    const fast = await listMyDocumentsFast();
    if (fast.error) setError(fast.error);
    apply(fast.docs);
    setLoading(false);
    const res = await listMyDocuments();
    if (!res.ok) setError(res.message);
    else {
      apply(res.data);
      void scheduleLocalExpiryReminders(res.data);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = docs.filter((d) => {
    const hay = `${displayTitle(d)} ${d.issuer || ''} ${d.doc_type}`.toLowerCase();
    return !q.trim() || hay.includes(q.trim().toLowerCase());
  });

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
        <Text style={styles.brand}>{en.appName}</Text>

        {error ? (
          <View style={styles.err}>
            <Text style={styles.errText}>{error}</Text>
            <Pressable onPress={load}>
              <Text style={styles.retry}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>Helper score</Text>
          <Text style={styles.scoreNum}>{score}</Text>
          <Text style={styles.hint}>{en.vaultHint}</Text>
          {tips.map((t) => (
            <Text key={t} style={styles.tip}>
              • {t}
            </Text>
          ))}
        </View>

        <Pressable style={styles.btnPrimary} onPress={onOpenAdd}>
          <Text style={styles.btnPrimaryText}>{en.addDocument}</Text>
        </Pressable>
        <Pressable
          style={styles.btnSecondary}
          onPress={() => setSearchOpen(true)}
        >
          <Text style={styles.btnSecondaryText}>{en.search}</Text>
        </Pressable>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{en.dueSoon}</Text>
            <Pressable onPress={onOpenVault}>
              <Text style={styles.link}>{en.vault}</Text>
            </Pressable>
          </View>
          {due.length === 0 ? (
            <Text style={styles.muted}>{en.nothingDue}</Text>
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
                </Text>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>

      <Modal visible={searchOpen} animationType="fade">
        <View style={styles.modal}>
          <Text style={styles.cardTitle}>{en.search}</Text>
          <TextInput
            style={styles.input}
            placeholder="Item name…"
            placeholderTextColor="#999"
            value={q}
            onChangeText={setQ}
            autoFocus
          />
          <ScrollView>
            {filtered.map((d) => (
              <Pressable
                key={d.id}
                style={styles.dueRow}
                onPress={() => {
                  setSearchOpen(false);
                  onOpenDocument(d.id, d);
                }}
              >
                <Text style={styles.dueTitle}>{displayTitle(d)}</Text>
              </Pressable>
            ))}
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
  hello: { color: '#666', fontSize: 15 },
  brand: {
    fontSize: 30,
    fontWeight: '800',
    color: '#152447',
    marginBottom: 16,
  },
  err: {
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  errText: { color: '#92400E' },
  retry: { color: '#1A5F9E', fontWeight: '700', marginTop: 6 },
  scoreCard: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ECECEC',
    marginBottom: 14,
  },
  scoreLabel: { color: '#666', fontWeight: '600' },
  scoreNum: { fontSize: 40, fontWeight: '800', color: '#AD8438' },
  hint: { fontSize: 12, color: '#888', marginTop: 4 },
  tip: { color: '#555', marginTop: 4 },
  btnPrimary: {
    backgroundColor: '#AD8438',
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
    marginBottom: 10,
  },
  btnPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 17 },
  btnSecondary: {
    borderWidth: 1.5,
    borderColor: '#AD8438',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  btnSecondaryText: { color: '#AD8438', fontWeight: '700', fontSize: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#152447' },
  link: { color: '#1A5F9E', fontWeight: '600' },
  muted: { color: '#777' },
  dueRow: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#F3F3F3' },
  dueTitle: { fontSize: 16, fontWeight: '700', color: '#152447' },
  dueMeta: { color: '#B45309', fontWeight: '600', marginTop: 2 },
  modal: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    paddingTop: 56,
    paddingHorizontal: 22,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 14,
    marginVertical: 12,
    color: '#152447',
  },
});
