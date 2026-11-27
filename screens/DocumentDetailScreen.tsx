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
import {
  getDocumentById,
  confirmDocumentFields,
  attachFileToDocument,
  getDocumentSignedUrl,
  softDeleteDocument,
  displayTitle,
  formatExpiryLabel,
  DocumentRow,
} from '../lib/documents';
import {
  getMyFamily,
  listFamilyPeople,
  shareDocWithContact,
  shareDocumentWithUser,
  FamilyPerson,
} from '../lib/family';
import { supabase } from '../lib/supabase';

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
  const [uid, setUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initialDoc);
  const [itemName, setItemName] = useState(initialDoc?.item_name || initialDoc?.title || '');
  const [issuer, setIssuer] = useState(initialDoc?.issuer || '');
  const [expiry, setExpiry] = useState(initialDoc?.expiry_date || '');
  const [people, setPeople] = useState<FamilyPerson[]>([]);
  const [busy, setBusy] = useState(false);

  const isOwner = !!(doc && uid && doc.owner_user_id === uid);

  const load = async () => {
    const [{ data: userData }, row] = await Promise.all([
      supabase.auth.getUser(),
      getDocumentById(documentId),
    ]);
    setUid(userData.user?.id ?? null);
    setDoc(row);
    if (row) {
      setItemName(row.item_name || row.title || '');
      setIssuer(row.issuer || '');
      setExpiry(row.expiry_date || '');
    }
    const family = await getMyFamily();
    if (family) setPeople(await listFamilyPeople(family.id));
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
        <Text style={styles.back}>← Vault</Text>
      </Pressable>
      <Text style={styles.title}>{displayTitle(doc)}</Text>
      <Text style={styles.muted}>
        {doc.doc_type}
        {doc.issuer ? ` · ${doc.issuer}` : ''}
      </Text>
      {!!doc.expiry_date && (
        <Text style={styles.exp}>{formatExpiryLabel(doc.expiry_date)}</Text>
      )}

      {isOwner && (
        <View style={styles.card}>
          <Text style={styles.label}>Edit details</Text>
          <TextInput
            style={styles.input}
            value={itemName}
            onChangeText={setItemName}
            placeholder="Item name"
            placeholderTextColor="#8A8A8A"
          />
          <TextInput
            style={styles.input}
            value={issuer}
            onChangeText={setIssuer}
            placeholder="Company / issuer"
            placeholderTextColor="#8A8A8A"
          />
          <TextInput
            style={styles.input}
            value={expiry}
            onChangeText={setExpiry}
            placeholder="Expiry YYYY-MM-DD"
            placeholderTextColor="#8A8A8A"
          />
          <Pressable
            style={styles.primary}
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              await confirmDocumentFields(documentId, {
                title: itemName,
                item_name: itemName,
                issuer,
                expiry_date: expiry || null,
              });
              setBusy(false);
              load();
              Alert.alert('Saved');
            }}
          >
            <Text style={styles.primaryText}>Save</Text>
          </Pressable>
        </View>
      )}

      {isOwner && (
        <Pressable
          style={styles.secondary}
          onPress={() =>
            Alert.alert('Attach', '', [
              {
                text: 'Photo library',
                onPress: async () => {
                  const r = await attachFileToDocument(documentId, 'image');
                  if (!r.ok && r.message !== 'Cancelled') Alert.alert(r.message);
                  else load();
                },
              },
              {
                text: 'Camera',
                onPress: async () => {
                  const r = await attachFileToDocument(documentId, 'camera');
                  if (!r.ok && r.message !== 'Cancelled') Alert.alert(r.message);
                  else load();
                },
              },
              {
                text: 'File',
                onPress: async () => {
                  const r = await attachFileToDocument(documentId, 'file');
                  if (!r.ok && r.message !== 'Cancelled') Alert.alert(r.message);
                  else load();
                },
              },
              { text: 'Cancel', style: 'cancel' },
            ])
          }
        >
          <Text style={styles.secondaryText}>
            {doc.file_path ? 'Replace file' : 'Attach file (optional)'}
          </Text>
        </Pressable>
      )}

      {!!doc.file_path && (
        <Pressable
          style={styles.secondary}
          onPress={async () => {
            const url = await getDocumentSignedUrl(doc.file_path!);
            if (url) Linking.openURL(url);
          }}
        >
          <Text style={styles.secondaryText}>Open file</Text>
        </Pressable>
      )}

      {isOwner && people.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.label}>Share with family contact</Text>
          {people.map((p) => (
            <Pressable
              key={p.id}
              style={styles.shareRow}
              onPress={async () => {
                if (p.user_id) {
                  const r = await shareDocumentWithUser(documentId, p.user_id, {
                    can_download: true,
                  });
                  Alert.alert(r.ok ? 'Shared in app' : r.message);
                } else {
                  const r = await shareDocWithContact(documentId, p.id, true);
                  Alert.alert(
                    r.ok
                      ? `Shared to contact. Token: ${r.token?.slice(0, 8)}… (link feature later)`
                      : r.message || 'Failed'
                  );
                }
              }}
            >
              <Text style={styles.docTitle}>
                {p.full_name} ({p.relation || 'member'})
              </Text>
              <Text style={styles.muted}>
                {p.user_id ? 'In-app share' : 'Contact share'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {isOwner && (
        <Pressable
          style={styles.danger}
          onPress={() =>
            Alert.alert('Remove document?', displayTitle(doc), [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Remove',
                style: 'destructive',
                onPress: async () => {
                  await softDeleteDocument(documentId);
                  onDeleted();
                },
              },
            ])
          }
        >
          <Text style={styles.dangerText}>Remove document</Text>
        </Pressable>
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
  back: { color: '#1A5F9E', marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: '#152447' },
  muted: { color: '#5C5C5C', marginTop: 4 },
  exp: { color: '#A96A2A', fontWeight: '600', marginTop: 6, marginBottom: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    marginTop: 12,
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
  },
  primaryText: { color: '#fff', fontWeight: '700' },
  secondary: {
    borderWidth: 1,
    borderColor: '#AD8438',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryText: { color: '#AD8438', fontWeight: '600' },
  shareRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  docTitle: { fontWeight: '600', color: '#152447' },
  danger: { marginTop: 24, alignItems: 'center' },
  dangerText: { color: '#A96A2A', fontWeight: '600' },
});
