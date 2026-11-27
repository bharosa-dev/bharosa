import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  ActivityIndicator,
  Linking,
  ScrollView,
  TextInput,
} from 'react-native';
import { supabase } from '../lib/supabase';
import {
  getDocumentById,
  attachFileToDocument,
  getDocumentSignedUrl,
  softDeleteDocument,
  confirmDocumentFields,
  formatExpiryLabel,
  DocumentRow,
} from '../lib/documents';
import {
  getMyFamily,
  listFamilyMembers,
  shareDocumentWithUser,
  FamilyMember,
} from '../lib/family';
import {
  listSharesForDocument,
  getMyPermissionForDocument,
  revokeShare,
  removeSharedDocFromMyVault,
  permissionLabel,
  ShareRow,
} from '../lib/sharing';

type Props = {
  documentId: string;
  initialDoc?: DocumentRow | null;
  onBack: () => void;
  onDeleted: () => void;
};

function formatUpdatedAt(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleString();
}

export default function DocumentDetailScreen({
  documentId,
  initialDoc = null,
  onBack,
  onDeleted,
}: Props) {
  const [doc, setDoc] = useState<DocumentRow | null>(initialDoc);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initialDoc);
  const [busy, setBusy] = useState(false);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [shares, setShares] = useState<ShareRow[]>([]);
  const [myPerm, setMyPerm] = useState<ShareRow | null>(null);
  const [title, setTitle] = useState(initialDoc?.title || '');
  const [issuer, setIssuer] = useState(initialDoc?.issuer || '');
  const [expiryDate, setExpiryDate] = useState(initialDoc?.expiry_date || '');

  const isOwner = !!(doc && myUserId && doc.owner_user_id === myUserId);
  const canEdit = isOwner || !!myPerm?.can_edit;

  const load = async () => {
    if (!initialDoc) setLoading(true);
    const [{ data: userData }, row] = await Promise.all([
      supabase.auth.getUser(),
      getDocumentById(documentId),
    ]);
    const uid = userData.user?.id ?? null;
    setMyUserId(uid);
    setDoc(row);
    if (row) {
      setTitle(row.title || '');
      setIssuer(row.issuer || '');
      setExpiryDate(row.expiry_date || '');
    }
    const ownerNow = !!(row && uid && row.owner_user_id === uid);
    const tasks: Promise<unknown>[] = [
      getMyPermissionForDocument(documentId).then(setMyPerm),
    ];
    if (ownerNow) {
      tasks.push(listSharesForDocument(documentId).then(setShares));
      tasks.push(
        (async () => {
          const family = await getMyFamily();
          if (family) setMembers(await listFamilyMembers(family.id));
          else setMembers([]);
        })()
      );
    } else {
      setShares([]);
      setMembers([]);
    }
    await Promise.all(tasks);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [documentId]);

  useEffect(() => {
    const channel = supabase
      .channel(`doc-speed-${documentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'documents',
          filter: `id=eq.${documentId}`,
        },
        () => load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [documentId]);

  const onOpen = async () => {
    if (!doc?.file_path) {
      Alert.alert('No file attached');
      return;
    }
    if (!isOwner && myPerm && !myPerm.can_download) {
      Alert.alert('View only', 'Download not allowed.');
      return;
    }
    const url = await getDocumentSignedUrl(doc.file_path);
    if (!url) {
      Alert.alert('Could not open file');
      return;
    }
    Linking.openURL(url);
  };

  const onSave = async () => {
    if (!canEdit) return;
    if (!title.trim()) {
      Alert.alert('Title required');
      return;
    }
    setBusy(true);
    const result = await confirmDocumentFields(documentId, {
      title,
      issuer,
      expiry_date: expiryDate || null,
    });
    setBusy(false);
    if (!result.ok) Alert.alert('Save failed', result.message);
    else {
      await load();
      Alert.alert('Saved');
    }
  };

  const onAttach = () => {
    if (!isOwner) return;
    Alert.alert('Attach', 'Choose source', [
      {
        text: 'Camera',
        onPress: async () => {
          setBusy(true);
          const r = await attachFileToDocument(documentId, 'camera');
          setBusy(false);
          if (!r.ok && r.message !== 'Cancelled') Alert.alert('Error', r.message);
          else if (r.ok) await load();
        },
      },
      {
        text: 'Library',
        onPress: async () => {
          setBusy(true);
          const r = await attachFileToDocument(documentId, 'image');
          setBusy(false);
          if (!r.ok && r.message !== 'Cancelled') Alert.alert('Error', r.message);
          else if (r.ok) await load();
        },
      },
      {
        text: 'PDF / file',
        onPress: async () => {
          setBusy(true);
          const r = await attachFileToDocument(documentId, 'file');
          setBusy(false);
          if (!r.ok && r.message !== 'Cancelled') Alert.alert('Error', r.message);
          else if (r.ok) await load();
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const onShare = () => {
    if (!isOwner || members.length === 0) {
      Alert.alert('Add family members first');
      return;
    }
    (async () => {
      const ids = members.map((m) => m.user_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', ids);
      const buttons = members
        .filter((m) => m.user_id !== myUserId)
        .map((m) => {
          const p = profiles?.find((x) => x.id === m.user_id);
          const label = p?.full_name || p?.email || 'Member';
          return {
            text: label,
            onPress: () => {
              Alert.alert('Access', label, [
                {
                  text: 'View only',
                  onPress: async () => {
                    const r = await shareDocumentWithUser(documentId, m.user_id, {
                      can_view: true,
                      can_download: false,
                      can_edit: false,
                    });
                    if (!r.ok) Alert.alert(r.message);
                    else await load();
                  },
                },
                {
                  text: 'View + Download',
                  onPress: async () => {
                    const r = await shareDocumentWithUser(documentId, m.user_id, {
                      can_view: true,
                      can_download: true,
                      can_edit: false,
                    });
                    if (!r.ok) Alert.alert(r.message);
                    else await load();
                  },
                },
                { text: 'Cancel', style: 'cancel' },
              ]);
            },
          };
        });
      Alert.alert('Share', 'Choose member', [
        ...buttons,
        { text: 'Cancel', style: 'cancel' },
      ]);
    })();
  };

  const onDelete = () => {
    if (!doc) return;
    if (isOwner) {
      Alert.alert('Remove?', doc.title, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const r = await softDeleteDocument(doc.id);
            if (!r.ok) Alert.alert(r.message);
            else onDeleted();
          },
        },
      ]);
    } else {
      Alert.alert('Remove from your vault?', '', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const r = await removeSharedDocFromMyVault(doc.id);
            if (!r.ok) Alert.alert(r.message);
            else onDeleted();
          },
        },
      ]);
    }
  };

  if (loading && !doc) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#AD8438" />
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
      <Text style={styles.title}>{doc.title}</Text>
      <Text style={styles.meta}>
        {doc.doc_type}
        {doc.issuer ? ` · ${doc.issuer}` : ''}
      </Text>
      <Text style={styles.status}>
        {isOwner ? 'You own this' : 'Shared with you'}
      </Text>
      {!!formatUpdatedAt(doc.updated_at || doc.created_at) && (
        <Text style={styles.updated}>
          Updated {formatUpdatedAt(doc.updated_at || doc.created_at)}
        </Text>
      )}

      {!isOwner && myPerm && (
        <View style={styles.card}>
          <Text style={styles.label}>Access: {permissionLabel(myPerm)}</Text>
          <Pressable style={styles.secondary} onPress={onOpen}>
            <Text style={styles.secondaryText}>
              {myPerm.can_download ? 'Open file' : 'View only'}
            </Text>
          </Pressable>
        </View>
      )}

      {!!doc.expiry_date && (
        <View style={styles.card}>
          <Text style={styles.label}>Expiry</Text>
          <Text>{formatExpiryLabel(doc.expiry_date)}</Text>
        </View>
      )}

      {canEdit && (
        <View style={styles.card}>
          <Text style={styles.label}>Details</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Title"
            placeholderTextColor="#8A8A8A"
          />
          <TextInput
            style={styles.input}
            value={issuer}
            onChangeText={setIssuer}
            placeholder="Issuer"
            placeholderTextColor="#8A8A8A"
          />
          <TextInput
            style={styles.input}
            value={expiryDate}
            onChangeText={setExpiryDate}
            placeholder="Expiry YYYY-MM-DD"
            placeholderTextColor="#8A8A8A"
          />
          <Pressable
            style={[styles.primary, busy && { opacity: 0.6 }]}
            onPress={onSave}
            disabled={busy}
          >
            <Text style={styles.primaryText}>Save</Text>
          </Pressable>
        </View>
      )}

      {isOwner && shares.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.label}>Shared with</Text>
          {shares.map((s) => (
            <View key={s.id} style={styles.shareRow}>
              <Text style={{ flex: 1 }}>
                {s.full_name || s.email || 'Member'}
              </Text>
              <Pressable
                onPress={async () => {
                  await revokeShare(s.id);
                  load();
                }}
              >
                <Text style={styles.delete}>Revoke</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {isOwner && (
        <Pressable style={styles.secondary} onPress={onShare}>
          <Text style={styles.secondaryText}>Share</Text>
        </Pressable>
      )}
      {isOwner && (
        <Pressable style={styles.secondary} onPress={onAttach}>
          <Text style={styles.secondaryText}>
            {doc.file_path ? 'Replace file' : 'Attach file'}
          </Text>
        </Pressable>
      )}
      {isOwner && !!doc.file_path && (
        <Pressable style={styles.secondary} onPress={onOpen}>
          <Text style={styles.secondaryText}>Open file</Text>
        </Pressable>
      )}
      <Pressable style={styles.danger} onPress={onDelete}>
        <Text style={styles.delete}>
          {isOwner ? 'Remove document' : 'Remove for me'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F5' },
  pad: { paddingHorizontal: 24, paddingTop: 52, paddingBottom: 40 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F7F5',
  },
  back: { color: '#1A5F9E', fontSize: 16, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '700', color: '#152447' },
  meta: { fontSize: 15, color: '#5C5C5C', marginTop: 4 },
  status: { fontSize: 13, color: '#1F6F54', fontWeight: '600', marginTop: 6 },
  updated: { fontSize: 12, color: '#8A8A8A', marginBottom: 12, marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5C5C5C',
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
    marginTop: 4,
  },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondary: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#AD8438',
  },
  secondaryText: { color: '#AD8438', fontWeight: '600', fontSize: 16 },
  shareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  danger: { marginTop: 24, alignItems: 'center', padding: 12 },
  delete: { color: '#A96A2A', fontWeight: '600' },
});
