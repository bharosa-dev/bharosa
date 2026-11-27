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
  todayDoseStats,
  Medicine,
  DoseLog,
} from '../lib/medicines';

export default function MedicineScreen() {
  const [meds, setMeds] = useState<Medicine[]>([]);
  const [history, setHistory] = useState<DoseLog[]>([]);
  const [stats, setStats] = useState({ taken: 0, pending: 0, skipped: 0 });
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setMeds(await listMedicines());
    setHistory(await listRecentDoseLogs(20));
    setStats(await todayDoseStats());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onAdd = async () => {
    if (!name.trim()) {
      Alert.alert('Enter medicine name');
      return;
    }
    setBusy(true);
    const r = await addMedicine({
      name,
      dosage,
      time_of_day: '08:00',
    });
    setBusy(false);
    if (!r.ok) Alert.alert(r.message);
    else {
      setName('');
      setDosage('');
      load();
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Medicines</Text>
      <View style={styles.stats}>
        <Text style={styles.stat}>Taken {stats.taken}</Text>
        <Text style={styles.stat}>Pending {stats.pending}</Text>
        <Text style={styles.stat}>Skipped {stats.skipped}</Text>
      </View>
      <Text style={styles.note}>
        Push notifications need a real APK build (not Expo Go).
      </Text>

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          placeholder="Medicine name"
          placeholderTextColor="#8A8A8A"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={styles.input}
          placeholder="Dosage"
          placeholderTextColor="#8A8A8A"
          value={dosage}
          onChangeText={setDosage}
        />
        <Pressable style={styles.primary} onPress={onAdd} disabled={busy}>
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
          ListHeaderComponent={
            <Text style={styles.section}>Today / active</Text>
          }
          ListFooterComponent={
            <View style={{ marginTop: 16 }}>
              <Text style={styles.section}>Last 20 records</Text>
              {history.map((h) => (
                <View key={h.id} style={styles.hist}>
                  <Text style={styles.histTitle}>
                    {h.medicine_name || 'Medicine'} · {h.status}
                  </Text>
                  <Text style={styles.muted}>
                    {h.dose_date}
                    {h.taken_at
                      ? ` · ${new Date(h.taken_at).toLocaleString()}`
                      : ''}
                  </Text>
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
                  await markDose({ medicine_id: item.id, status: 'taken' });
                  load();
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
    paddingHorizontal: 24,
    paddingTop: 52,
  },
  title: { fontSize: 28, fontWeight: '700', color: '#152447' },
  stats: { flexDirection: 'row', gap: 8, marginVertical: 8 },
  stat: {
    backgroundColor: '#fff',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    fontWeight: '600',
    color: '#152447',
  },
  note: { fontSize: 12, color: '#8A8A8A', marginBottom: 8 },
  card: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '700' },
  section: {
    fontWeight: '700',
    color: '#152447',
    marginBottom: 8,
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    gap: 8,
  },
  rowTitle: { fontWeight: '600', color: '#152447' },
  muted: { color: '#5C5C5C', fontSize: 13 },
  act: { color: '#1A5F9E', fontWeight: '600', fontSize: 13 },
  del: { color: '#A96A2A', fontWeight: '600', fontSize: 13 },
  hist: {
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  histTitle: { fontWeight: '600', color: '#152447' },
});
