import { useMemo, useState } from 'react';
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
import { DOC_TEMPLATES, templateById } from '../lib/docTemplates';
import {
  createDocumentStructured,
  attachFileToDocument,
} from '../lib/documents';

type Props = {
  onBack: () => void;
  onCreated: (id: string) => void;
};

export default function AddDocumentScreen({ onBack, onCreated }: Props) {
  const [step, setStep] = useState<'type' | 'fields'>('type');
  const [typeId, setTypeId] = useState('other');
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const template = useMemo(() => templateById(typeId), [typeId]);

  const setField = (key: string, v: string) =>
    setValues((prev) => ({ ...prev, [key]: v }));

  const save = async (withPhoto: boolean) => {
    for (const f of template.fields) {
      if (f.required && !values[f.key]?.trim()) {
        Alert.alert('Required', f.label);
        return;
      }
    }
    setBusy(true);
    const item_name = values.item_name || values.title || 'Untitled';
    const meta: Record<string, string> = { ...values };
    delete meta.item_name;
    delete meta.issuer;
    delete meta.expiry_date;
    delete meta.notes;

    const result = await createDocumentStructured({
      title: item_name,
      item_name,
      doc_type: template.id,
      category: template.category,
      issuer: values.issuer || undefined,
      expiry_date: values.expiry_date || values.warranty_until || values.insurance_until || undefined,
      notes: values.notes || undefined,
      meta,
    });
    if (!result.ok) {
      setBusy(false);
      Alert.alert('Could not save', result.message);
      return;
    }
    if (withPhoto) {
      const att = await attachFileToDocument(result.id, 'image');
      if (!att.ok && att.message !== 'Cancelled') {
        Alert.alert('Saved without file', att.message);
      }
    }
    setBusy(false);
    onCreated(result.id);
  };

  if (step === 'type') {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.pad}>
        <Pressable onPress={onBack}>
          <Text style={styles.back}>← Cancel</Text>
        </Pressable>
        <Text style={styles.title}>What are you adding?</Text>
        <Text style={styles.help}>Photo is optional. Choose a type first.</Text>
        {DOC_TEMPLATES.map((t) => (
          <Pressable
            key={t.id}
            style={styles.typeRow}
            onPress={() => {
              setTypeId(t.id);
              setValues({});
              setStep('fields');
            }}
          >
            <Text style={styles.typeLabel}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.pad}>
      <Pressable onPress={() => setStep('type')}>
        <Text style={styles.back}>← Change type</Text>
      </Pressable>
      <Text style={styles.title}>{template.label}</Text>
      <Text style={styles.help}>{template.attachHint}</Text>

      {template.fields.map((f) => (
        <View key={f.key} style={{ marginBottom: 10 }}>
          <Text style={styles.fieldLabel}>
            {f.label}
            {f.required ? ' *' : ''}
          </Text>
          <TextInput
            style={styles.input}
            placeholder={f.placeholder || f.label}
            placeholderTextColor="#8A8A8A"
            value={values[f.key] || ''}
            onChangeText={(v) => setField(f.key, v)}
          />
        </View>
      ))}

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        onPress={() => save(false)}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryText}>Save without photo</Text>
        )}
      </Pressable>

      <Pressable
        style={[styles.secondary, busy && { opacity: 0.6 }]}
        onPress={() => save(true)}
        disabled={busy}
      >
        <Text style={styles.secondaryText}>Save + attach photo</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5' },
  pad: { paddingHorizontal: 24, paddingTop: 52, paddingBottom: 40 },
  back: { color: '#1A5F9E', marginBottom: 12, fontSize: 16 },
  title: { fontSize: 24, fontWeight: '700', color: '#152447', marginBottom: 8 },
  help: { fontSize: 14, color: '#5C5C5C', marginBottom: 16 },
  typeRow: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  typeLabel: { fontSize: 16, fontWeight: '600', color: '#152447' },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5C5C5C',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#fff',
    fontSize: 16,
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondary: {
    borderWidth: 1,
    borderColor: '#AD8438',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryText: { color: '#AD8438', fontWeight: '600', fontSize: 16 },
});
