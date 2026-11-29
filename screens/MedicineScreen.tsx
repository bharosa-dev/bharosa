import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  FlatList,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import {
  listMedicines,
  addMedicine,
  setMedicinePaused,
  softDeleteMedicine,
  markDose,
  listRecentDoseLogs,
  Medicine,
  DoseLog,
} from '../lib/medicines';

export default function MedicineScreen() {
  const [meds, setMeds] = useState<Medicine[]>([]);
  const [history, setHistory] = useState<DoseLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await listMedicines();
    if (!res.ok) {
      setError(res.message);
      setMeds([]);
    } else {
      setError(null);
      setMeds(res.data);
    }
    setHistory(await listRecentDoseLogs(20));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onAdd = async () => {
    setBusy(true);
    const r = await addMedicine({ name, dosage });
    setBusy(false);
    if (!r.ok) Alert.alert('Cannot add', r.message);
    else {
      setName('');
      setDosage('');
      load();
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Medicines</Text>
      {error ? (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          placeholder="Medicine name"
          placeholderTextColor="#999"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={styles.input}
          placeholder="Dosage (optional)"
          placeholderTextColor="#999"
          value={dosage}
          onChangeText={setDosage}
        />
        <Pressable
          style={[styles.primary, busy && { opacity: 0.6 }]}
          onPress={onAdd}
          disabled={busy}
        >
          <Text style={styles.primaryText}>Add medicine</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color="#AD8438" />
      ) : (
        <FlatList
          data={meds}
          keyExtractor={(m) => m.id}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={load} />
          }
          ListEmptyComponent={
            !error ? (
              <Text style={styles.empty}>No medicines yet.</Text>
            ) : null
          }
          ListFooterComponent={
            <View style={{ marginTop: 16, marginBottom: 40 }}>
              <Text style={styles.section}>Last 20 records</Text>
              {history.map((h) => (
                <View key={h.id} style={styles.hist}>
                  <Text style={styles.histTitle}>
                    {h.medicine_name || 'Med'} · {h.status}
                  </Text>
                  <Text style={styles.muted}>{h.dose_date}</Text>
                </View>
              ))}
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {item.name}
                  {item.is_paused ? ' (paused)' : ''}
                </Text>
                {!!item.dosage && (
                  <Text style={styles.muted}>{item.dosage}</Text>
                )}
              </View>
              <Pressable
                onPress={async () => {
                  const r = await markDose(item.id, 'taken');
                  if (!r.ok) Alert.alert(r.message);
                  else load();
                }}
              >
                <Text style={styles.act}>Taken</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  await setMedicinePaused(item.id, !item.is_paused);
                  load();
                }}
              >
                <Text style={styles.act}>
                  {item.is_paused ? 'Resume' : 'Pause'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  Alert.alert('Remove?', item.name, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Remove',
                      style: 'destructive',
                      onPress: async () => {
                        await softDeleteMedicine(item.id);
                        load();
                      },
                    },
                  ])
                }
              >
                <Text style={styles.del}>Del</Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    paddingHorizontal: 22,
    paddingTop: 52,
  },
  title: { fontSize: 28, fontWeight: '800', color: '#152447', marginBottom: 12 },
  errBox: {
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
  },
  errText: { color: '#92400E', fontSize: 13 },
  card: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECECEC',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '800' },
  empty: { textAlign: 'center', color: '#777', marginTop: 20 },
  section: { fontWeight: '800', color: '#152447', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#ECECEC',
    gap: 8,
  },
  rowTitle: { fontWeight: '700', color: '#152447' },
  muted: { color: '#777', fontSize: 13 },
  act: { color: '#1A5F9E', fontWeight: '700', fontSize: 13 },
  del: { color: '#B45309', fontWeight: '700', fontSize: 13 },
  hist: {
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },
  histTitle: { fontWeight: '600', color: '#152447' },
});
