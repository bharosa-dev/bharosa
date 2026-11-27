import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
  FlatList,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {
  getMyFamily,
  createFamily,
  addFamilyPerson,
  listFamilyPeople,
  Family,
  FamilyPerson,
} from '../lib/family';

const RELATIONS = [
  'Spouse',
  'Father',
  'Mother',
  'Son',
  'Daughter',
  'Sibling',
  'Other',
];

export default function FamilyScreen() {
  const [family, setFamily] = useState<Family | null>(null);
  const [people, setPeople] = useState<FamilyPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [familyName, setFamilyName] = useState('My Family');
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    age: '',
    dob: '',
    gender: 'unspecified',
    relation: 'Other',
  });

  const load = async () => {
    setLoading(true);
    const f = await getMyFamily();
    setFamily(f);
    if (f) setPeople(await listFamilyPeople(f.id));
    else setPeople([]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async () => {
    setBusy(true);
    const r = await createFamily(familyName.trim() || 'My Family');
    setBusy(false);
    if (!r.ok) Alert.alert('Error', r.message);
    else load();
  };

  const onAddPerson = async () => {
    if (!family) return;
    if (!form.full_name.trim()) {
      Alert.alert('Name required');
      return;
    }
    setBusy(true);
    const r = await addFamilyPerson({
      family_id: family.id,
      full_name: form.full_name,
      phone: form.phone,
      email: form.email,
      age: form.age ? parseInt(form.age, 10) : undefined,
      dob: form.dob || undefined,
      gender: form.gender,
      relation: form.relation,
    });
    setBusy(false);
    if (!r.ok) Alert.alert('Error', r.message);
    else {
      setForm({
        full_name: '',
        phone: '',
        email: '',
        age: '',
        dob: '',
        gender: 'unspecified',
        relation: 'Other',
      });
      load();
      Alert.alert(
        'Saved',
        form.email
          ? 'If they already have Bharosa, they are linked. Otherwise saved as contact for sharing.'
          : 'Saved as family contact (no account required).'
      );
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#AD8438" size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.pad}>
      <Text style={styles.title}>Family</Text>
      {!family ? (
        <View style={styles.card}>
          <Text style={styles.label}>Create family</Text>
          <TextInput
            style={styles.input}
            value={familyName}
            onChangeText={setFamilyName}
            placeholder="Family name"
            placeholderTextColor="#8A8A8A"
          />
          <Pressable style={styles.primary} onPress={onCreate} disabled={busy}>
            <Text style={styles.primaryText}>Create</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={styles.sub}>{family.name}</Text>
          <View style={styles.card}>
            <Text style={styles.label}>Add person (account optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Full name *"
              placeholderTextColor="#8A8A8A"
              value={form.full_name}
              onChangeText={(v) => setForm({ ...form, full_name: v })}
            />
            <TextInput
              style={styles.input}
              placeholder="Mobile"
              placeholderTextColor="#8A8A8A"
              keyboardType="phone-pad"
              value={form.phone}
              onChangeText={(v) => setForm({ ...form, phone: v })}
            />
            <TextInput
              style={styles.input}
              placeholder="Email (links if they join Bharosa)"
              placeholderTextColor="#8A8A8A"
              autoCapitalize="none"
              value={form.email}
              onChangeText={(v) => setForm({ ...form, email: v })}
            />
            <TextInput
              style={styles.input}
              placeholder="Age"
              placeholderTextColor="#8A8A8A"
              keyboardType="number-pad"
              value={form.age}
              onChangeText={(v) => setForm({ ...form, age: v })}
            />
            <TextInput
              style={styles.input}
              placeholder="DOB YYYY-MM-DD"
              placeholderTextColor="#8A8A8A"
              value={form.dob}
              onChangeText={(v) => setForm({ ...form, dob: v })}
            />
            <View style={styles.row}>
              {['male', 'female', 'other'].map((g) => (
                <Pressable
                  key={g}
                  style={[styles.chip, form.gender === g && styles.chipOn]}
                  onPress={() => setForm({ ...form, gender: g })}
                >
                  <Text
                    style={[
                      styles.chipText,
                      form.gender === g && styles.chipTextOn,
                    ]}
                  >
                    {g}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.row}>
              {RELATIONS.map((r) => (
                <Pressable
                  key={r}
                  style={[styles.chip, form.relation === r && styles.chipOn]}
                  onPress={() => setForm({ ...form, relation: r })}
                >
                  <Text
                    style={[
                      styles.chipText,
                      form.relation === r && styles.chipTextOn,
                    ]}
                  >
                    {r}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={[styles.primary, busy && { opacity: 0.6 }]}
              onPress={onAddPerson}
              disabled={busy}
            >
              <Text style={styles.primaryText}>Save family member</Text>
            </Pressable>
          </View>
          <FlatList
            data={people}
            scrollEnabled={false}
            keyExtractor={(p) => p.id}
            renderItem={({ item }) => (
              <View style={styles.person}>
                <Text style={styles.personName}>{item.full_name}</Text>
                <Text style={styles.muted}>
                  {item.relation || '—'}
                  {item.phone ? ` · ${item.phone}` : ''}
                  {item.email ? ` · ${item.email}` : ''}
                </Text>
                <Text style={styles.muted}>
                  {item.user_id
                    ? 'Has Bharosa account'
                    : 'Contact only (no account yet)'}
                </Text>
              </View>
            )}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5' },
  pad: { paddingHorizontal: 24, paddingTop: 52, paddingBottom: 40 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F7F7F5',
  },
  title: { fontSize: 28, fontWeight: '700', color: '#152447' },
  sub: { color: '#5C5C5C', marginBottom: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    marginBottom: 12,
  },
  label: { fontWeight: '700', color: '#152447', marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryText: { color: '#fff', fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipOn: { backgroundColor: '#152447', borderColor: '#152447' },
  chipText: { fontSize: 12, color: '#5C5C5C' },
  chipTextOn: { color: '#fff' },
  person: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  personName: { fontWeight: '700', color: '#152447' },
  muted: { color: '#5C5C5C', fontSize: 13, marginTop: 2 },
});
