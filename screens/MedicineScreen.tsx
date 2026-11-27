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
  todayDoseStats,
  Medicine,
} from '../lib/medicines';

type Props = { onBack: () => void };

export default function MedicineScreen({ onBack }: Props) {
  const [meds, setMeds] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [time, setTime] = useState('08:00');
  const [stats, setStats] = useState({ taken: 0, pending: 0, skipped: 0 });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const rows = await listMedicines();
    setMeds(rows);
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
      time_of_day: time || '08:00',
      label: 'Daily',
    });
    setBusy(false);
    if (!r.ok) Alert.alert('Error', r.message);
    else {
      setName('');
      setDosage('');
      await load();
    }
  };

  return (
    <View style={styles.container}>
      <Pressable onPress={onBack}>
        <Text style={styles.back}>← Home</Text>
      </Pressable>
      <Text style={styles.title}>Medicines</Text>

      <View style={styles.stats}>
        <Text style={styles.stat}>Taken {stats.taken}</Text>
        <Text style={styles.stat}>Pending {stats.pending}</Text>
        <Text style={styles.stat}>Skipped {stats.skipped}</Text>
      </View>
      <Text style={styles.note}>
        Notifications need a production/dev build (limited in Expo Go).
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Add medicine</Text>
        <TextInput
          style={styles.input}
          placeholder="Name (e.g. Thyronorm)"
          placeholderTextColor="#8A8A8A"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={styles.input}
          placeholder="Dosage (e.g. 50mcg)"
          placeholderTextColor="#8A8A8A"
          value={dosage}
          onChangeText={setDosage}
        />
        <TextInput
          style={styles.input}
          placeholder="Time HH:MM (24h)"
          placeholderTextColor="#8A8A8A"
          value={time}
          onChangeText={setTime}
        />
        <Pressable
          style={[styles.primary, busy && { opacity: 0.6 }]}
          onPress={onAdd}
          disabled={busy}
        >
          <Text style={styles.primaryText}>Save medicine</Text>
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
            <Text style={styles.empty}>No medicines yet.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {item.name}
                  {item.is_paused ? ' (paused)' : ''}
                </Text>
                {!!item.dosage && (
                  <Text style={styles.rowMeta}>{item.dosage}</Text>
                )}
              </View>
              <Pressable
                onPress={async () => {
                  await markDose({
                    medicine_id: item.id,
                    status: 'taken',
                  });
                  load();
                }}
              >
                <Text style={styles.action}>Taken</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  await setMedicinePaused(item.id, !item.is_paused);
                  load();
                }}
              >
                <Text style={styles.action}>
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
                <Text style={styles.danger}>Del</Text>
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
  back: { color: '#1A5F9E', fontSize: 16, marginBottom: 8 },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#152447',
    marginBottom: 12,
  },
  stats: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  stat: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    fontWeight: '600',
    color: '#152447',
  },
  note: { fontSize: 12, color: '#8A8A8A', marginBottom: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#152447',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    fontSize: 16,
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '700' },
  empty: { textAlign: 'center', color: '#5C5C5C', marginTop: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    gap: 8,
  },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#152447' },
  rowMeta: { fontSize: 13, color: '#5C5C5C' },
  action: { color: '#1A5F9E', fontWeight: '600', fontSize: 13 },
  danger: { color: '#A96A2A', fontWeight: '600', fontSize: 13 },
});
