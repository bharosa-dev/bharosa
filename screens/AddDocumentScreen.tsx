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
import DateField from '../components/DateField';
import { createDocument, attachFile, DocType } from '../lib/documents';
import { en } from '../i18n/en';

const TYPES: { id: DocType; label: string }[] = [
  { id: 'appliance', label: 'Appliance' },
  { id: 'vehicle', label: 'Vehicle' },
  { id: 'insurance', label: 'Insurance' },
  { id: 'id', label: 'ID document' },
  { id: 'education', label: 'Education' },
  { id: 'other', label: 'Other' },
];

type Props = { onBack: () => void; onCreated: (id: string) => void };

export default function AddDocumentScreen({ onBack, onCreated }: Props) {
  const [docType, setDocType] = useState<DocType>('other');
  const [itemName, setItemName] = useState('');
  const [issuer, setIssuer] = useState('');
  const [expiry, setExpiry] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (withPhoto: boolean) => {
    if (!itemName.trim()) {
      Alert.alert(en.titleRequired);
      return;
    }
    setBusy(true);
    const r = await createDocument({
      item_name: itemName.trim(),
      doc_type: docType,
      issuer: issuer.trim() || undefined,
      expiry_date: expiry || undefined,
    });
    if (!r.ok) {
      setBusy(false);
      Alert.alert('Could not save', r.message);
      return;
    }
    if (withPhoto) {
      const a = await attachFile(r.id, 'image');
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
      <Text style={styles.title}>{en.addDocument}</Text>
      <Text style={styles.help}>{en.optionalPhoto}</Text>

      <Text style={styles.label}>{en.type}</Text>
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

      <Text style={styles.label}>{en.itemName} *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Washing machine"
        placeholderTextColor="#999"
        value={itemName}
        onChangeText={setItemName}
      />

      <Text style={styles.label}>{en.company}</Text>
      <TextInput
        style={styles.input}
        placeholder="Optional"
        placeholderTextColor="#999"
        value={issuer}
        onChangeText={setIssuer}
      />

      <DateField label={en.expiry} value={expiry} onChange={setExpiry} />

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        onPress={() => save(false)}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryText}>{en.save}</Text>
        )}
      </Pressable>
      <Pressable
        style={[styles.secondary, busy && { opacity: 0.6 }]}
        onPress={() => save(true)}
        disabled={busy}
      >
        <Text style={styles.secondaryText}>{en.saveWithPhoto}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5' },
  pad: { paddingHorizontal: 22, paddingTop: 52, paddingBottom: 40 },
  back: { color: '#1A5F9E', marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '800', color: '#152447' },
  help: { color: '#666', marginBottom: 14, marginTop: 4 },
  label: { fontWeight: '700', color: '#444', marginBottom: 6, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
    color: '#152447',
    fontSize: 16,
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
