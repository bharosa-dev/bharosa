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
  updateDocumentFields,
  attachFileToDocument,
  softDeleteDocument,
  saveDocumentForOffline,
  openDocumentFile,
  displayTitle,
  formatExpiryLabel,
  DocumentRow,
} from '../lib/documents';
import { getOfflineFileUri } from '../lib/cache';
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
  const [itemName, setItemName] = useState(
    initialDoc?.item_name || initialDoc?.title || ''
  );
  const [issuer, setIssuer] = useState(initialDoc?.issuer || '');
  const [expiry, setExpiry] = useState(initialDoc?.expiry_date || '');
  const [offline, setOffline] = useState(false);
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
    const local = await getOfflineFileUri(documentId);
    setOffline(!!local);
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
      {offline && (
        <Text style={styles.offlineBadge}>Available offline</Text>
      )}

      {isOwner && (
        <View style={styles.card}>
          <Text style={styles.label}>Item name</Text>
          <TextInput
            style={styles.input}
            value={itemName}
            onChangeText={setItemName}
            placeholderTextColor="#999"
          />
          <Text style={styles.label}>Company</Text>
          <TextInput
            style={styles.input}
            value={issuer}
            onChangeText={setIssuer}
            placeholderTextColor="#999"
          />
          <Text style={styles.label}>Expiry YYYY-MM-DD</Text>
          <TextInput
            style={styles.input}
            value={expiry}
            onChangeText={setExpiry}
            placeholderTextColor="#999"
          />
          <Pressable
            style={styles.primary}
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              await updateDocumentFields(documentId, {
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

      <Pressable
        style={styles.secondary}
        onPress={async () => {
          const r = await openDocumentFile(doc);
          if (!r.ok) Alert.alert(r.message);
          else Linking.openURL(r.uri);
        }}
      >
        <Text style={styles.secondaryText}>Open file</Text>
      </Pressable>

      {!!doc.file_path && (
        <Pressable
          style={styles.secondary}
          onPress={async () => {
            setBusy(true);
            const r = await saveDocumentForOffline(doc);
            setBusy(false);
            if (!r.ok) Alert.alert(r.message);
            else {
              setOffline(true);
              Alert.alert(
                'Saved on this phone',
                'You can open this file without internet on this device.'
              );
            }
          }}
        >
          <Text style={styles.secondaryText}>
            {offline ? 'Re-download for offline' : 'Save for offline'}
          </Text>
        </Pressable>
      )}

      {isOwner && (
        <Pressable
          style={styles.secondary}
          onPress={() =>
            Alert.alert('Attach', '', [
              {
                text: 'Photo',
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
              { text: 'Cancel', style: 'cancel' },
            ])
          }
        >
          <Text style={styles.secondaryText}>
            {doc.file_path ? 'Replace photo' : 'Attach photo'}
          </Text>
        </Pressable>
      )}

      {isOwner && (
        <Pressable
          style={styles.danger}
          onPress={() =>
            Alert.alert('Remove?', displayTitle(doc), [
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
  pad: { paddingHorizontal: 22, paddingTop: 52, paddingBottom: 40 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F7F7F5',
  },
  back: { color: '#1A5F9E', marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '800', color: '#152447' },
  muted: { color: '#666', marginTop: 4 },
  exp: { color: '#B45309', fontWeight: '700', marginTop: 6 },
  offlineBadge: {
    marginTop: 8,
    color: '#1F6F54',
    fontWeight: '700',
    fontSize: 13,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },
  label: { fontWeight: '700', color: '#444', marginBottom: 4, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 12,
    color: '#152447',
    marginBottom: 4,
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 10,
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
