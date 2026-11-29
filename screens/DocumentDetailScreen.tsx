import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  ScrollView,
  TextInput,
  Linking,
  ActivityIndicator,
} from 'react-native';
import DateField from '../components/DateField';
import {
  getDocumentById,
  updateDocument,
  attachFile,
  deleteDocumentPermanently,
  getSignedUrl,
  displayTitle,
  formatExpiryLabel,
  DocumentRow,
} from '../lib/documents';
import { en } from '../i18n/en';

type Props = {
  documentId: string;
  initialDoc?: DocumentRow | null;
  onBack: () => void;
  onDeleted: () => void;
};

export default function DocumentDetailScreen({
  documentId,
  initialDoc,
  onBack,
  onDeleted,
}: Props) {
  const [doc, setDoc] = useState<DocumentRow | null>(initialDoc ?? null);
  const [loading, setLoading] = useState(!initialDoc);
  const [itemName, setItemName] = useState(
    initialDoc?.item_name || initialDoc?.title || ''
  );
  const [issuer, setIssuer] = useState(initialDoc?.issuer || '');
  const [expiry, setExpiry] = useState(initialDoc?.expiry_date || '');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await getDocumentById(documentId);
    if (!res.ok) {
      setLoading(false);
      Alert.alert(res.message);
      return;
    }
    setDoc(res.data);
    setItemName(res.data.item_name || res.data.title);
    setIssuer(res.data.issuer || '');
    setExpiry(res.data.expiry_date || '');
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [documentId]);

  if (loading && !doc) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#AD8438" size="large" />
      </View>
    );
  }
  if (!doc) {
    return (
      <View style={styles.center}>
        <Text>Not found</Text>
        <Pressable onPress={onBack}>
          <Text style={styles.back}>← Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.pad}>
      <Pressable onPress={onBack}>
        <Text style={styles.back}>← {en.vault}</Text>
      </Pressable>
      <Text style={styles.title}>{displayTitle(doc)}</Text>
      {!!doc.expiry_date && (
        <Text style={styles.exp}>{formatExpiryLabel(doc.expiry_date)}</Text>
      )}

      <View style={styles.card}>
        <Text style={styles.label}>{en.itemName}</Text>
        <TextInput
          style={styles.input}
          value={itemName}
          onChangeText={setItemName}
          placeholderTextColor="#999"
        />
        <Text style={styles.label}>{en.company}</Text>
        <TextInput
          style={styles.input}
          value={issuer}
          onChangeText={setIssuer}
          placeholderTextColor="#999"
        />
        <DateField label={en.expiry} value={expiry} onChange={setExpiry} />
        <Pressable
          style={styles.primary}
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            const r = await updateDocument(documentId, {
              title: itemName,
              item_name: itemName,
              issuer: issuer || null,
              expiry_date: expiry || null,
            });
            setBusy(false);
            if (!r.ok) Alert.alert(r.message);
            else {
              Alert.alert(en.saved);
              load();
            }
          }}
        >
          <Text style={styles.primaryText}>{en.save}</Text>
        </Pressable>
      </View>

      {!!doc.file_path && (
        <Pressable
          style={styles.secondary}
          onPress={async () => {
            const r = await getSignedUrl(doc.file_path!);
            if (!r.ok) Alert.alert(r.message);
            else Linking.openURL(r.url);
          }}
        >
          <Text style={styles.secondaryText}>{en.openFile}</Text>
        </Pressable>
      )}

      <Pressable
        style={styles.secondary}
        onPress={() =>
          Alert.alert(en.attachPhoto, '', [
            {
              text: 'Library',
              onPress: async () => {
                const r = await attachFile(documentId, 'image');
                if (!r.ok && r.message !== 'Cancelled') Alert.alert(r.message);
                else load();
              },
            },
            {
              text: 'Camera',
              onPress: async () => {
                const r = await attachFile(documentId, 'camera');
                if (!r.ok && r.message !== 'Cancelled') Alert.alert(r.message);
                else load();
              },
            },
            { text: 'Cancel', style: 'cancel' },
          ])
        }
      >
        <Text style={styles.secondaryText}>{en.attachPhoto}</Text>
      </Pressable>

      <Pressable
        style={styles.danger}
        onPress={() =>
          Alert.alert(en.remove, en.deleteConfirm, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: en.remove,
              style: 'destructive',
              onPress: async () => {
                const r = await deleteDocumentPermanently(documentId);
                if (!r.ok) Alert.alert(r.message);
                else onDeleted();
              },
            },
          ])
        }
      >
        <Text style={styles.dangerText}>{en.remove}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5' },
  pad: { paddingHorizontal: 22, paddingTop: 52, paddingBottom: 40 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F7F7F5',
  },
  back: { color: '#1A5F9E', marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '800', color: '#152447' },
  exp: { color: '#B45309', fontWeight: '700', marginTop: 6, marginBottom: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },
  label: { fontWeight: '700', color: '#444', marginTop: 6, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 12,
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryText: { color: '#fff', fontWeight: '800' },
  secondary: {
    borderWidth: 1.5,
    borderColor: '#AD8438',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryText: { color: '#AD8438', fontWeight: '700' },
  danger: { marginTop: 28, alignItems: 'center' },
  dangerText: { color: '#B45309', fontWeight: '700' },
});
