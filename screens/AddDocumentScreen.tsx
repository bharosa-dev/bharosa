import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {
  createDocumentSimple,
  attachFileToDocument,
} from '../lib/documents';

const TYPES = [
  { id: 'appliance', label: 'Appliance (washer, AC, TV…)' },
  { id: 'vehicle', label: 'Vehicle (car / bike)' },
  { id: 'insurance', label: 'Insurance' },
  { id: 'id', label: 'ID (Aadhaar, PAN, Passport)' },
  { id: 'education', label: 'Education certificate' },
  { id: 'other', label: 'Other' },
];

type Props = {
  onBack: () => void;
  onCreated: (id: string) => void;
};

export default function AddDocumentScreen({ onBack, onCreated }: Props) {
  const [docType, setDocType] = useState('other');
  const [itemName, setItemName] = useState('');
  const [issuer, setIssuer] = useState('');
  const [expiry, setExpiry] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (withPhoto: boolean) => {
    if (!itemName.trim()) {
      Alert.alert('Enter item name', 'Example: Washing machine, Family car');
      return;
    }
    setBusy(true);
    const r = await createDocumentSimple({
      title: itemName.trim(),
      item_name: itemName.trim(),
      doc_type: docType,
      issuer: issuer.trim() || undefined,
      expiry_date: expiry.trim() || undefined,
    });
    if (!r.ok) {
      setBusy(false);
      Alert.alert('Could not save', r.message);
      return;
    }
    if (withPhoto) {
      const a = await attachFileToDocument(r.id, 'image');
      if (!a.ok && a.message !== 'Cancelled') {
        Alert.alert('Saved without photo', a.message);
      }
    }
    setBusy(false);
    onCreated(r.id);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.pad}>
      <Pressable onPress={onBack}>
        <Text style={styles.back}>← Cancel</Text>
      </Pressable>
      <Text style={styles.title}>Add document</Text>
      <Text style={styles.help}>
        Name the item first. Photo is optional.
      </Text>

      <Text style={styles.label}>Type</Text>
      <View style={styles.chips}>
        {TYPES.map((t) => (
          <Pressable
            key={t.id}
            style={[styles.chip, docType === t.id && styles.chipOn]}
            onPress={() => setDocType(t.id)}
          >
            <Text
              style={[styles.chipText, docType === t.id && styles.chipTextOn]}
            >
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Item name *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Washing machine"
        placeholderTextColor="#999"
        value={itemName}
        onChangeText={setItemName}
      />

      <Text style={styles.label}>Company / issuer</Text>
      <TextInput
        style={styles.input}
        placeholder="Optional"
        placeholderTextColor="#999"
        value={issuer}
        onChangeText={setIssuer}
      />

      <Text style={styles.label}>Expiry / warranty (YYYY-MM-DD)</Text>
      <TextInput
        style={styles.input}
        placeholder="Optional"
        placeholderTextColor="#999"
        value={expiry}
        onChangeText={setExpiry}
      />

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        onPress={() => save(false)}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryText}>Save</Text>
        )}
      </Pressable>
      <Pressable
        style={[styles.secondary, busy && { opacity: 0.6 }]}
        onPress={() => save(true)}
        disabled={busy}
      >
        <Text style={styles.secondaryText}>Save + photo</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5' },
  pad: { paddingHorizontal: 22, paddingTop: 52, paddingBottom: 40 },
  back: { color: '#1A5F9E', fontSize: 16, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '800', color: '#152447' },
  help: { color: '#666', marginBottom: 16, marginTop: 6 },
  label: {
    fontWeight: '700',
    color: '#444',
    marginBottom: 6,
    marginTop: 8,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: '#152447', borderColor: '#152447' },
  chipText: { fontSize: 13, color: '#555' },
  chipTextOn: { color: '#fff' },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: '#152447',
    marginBottom: 4,
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  secondary: {
    borderWidth: 1.5,
    borderColor: '#AD8438',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryText: { color: '#AD8438', fontWeight: '700' },
});
