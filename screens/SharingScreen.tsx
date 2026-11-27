import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList, RefreshControl, Alert, ActivityIndicator,
} from 'react-native';
import { Colors } from '../constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listSharedByMe, listSharedWithMe, revokeShare } from '../lib/sharing';

export default function SharingScreen({
  onBack,
  onOpenDocument,
}: {
  onBack?: () => void;
  onOpenDocument?: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<'with_me' | 'by_me'>('with_me');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = tab === 'with_me' ? await listSharedWithMe() : await listSharedByMe();
      setItems(data);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { setLoading(true); load(); }, [load]);

  return (
    <View style={[styles.wrap, { paddingTop: Math.max(insets.top, 8) }]}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={{ paddingHorizontal: 16, paddingTop: 12 }} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={{ color: Colors.gold, fontWeight: '700' }}>← Back</Text>
        </TouchableOpacity>
      ) : null}
      <Text style={styles.h1}>Sharing</Text>
      <View style={styles.tabs}>
        <TouchableOpacity style={[styles.tab, tab === 'with_me' && styles.tabOn]} onPress={() => setTab('with_me')}>
          <Text style={[styles.tabText, tab === 'with_me' && styles.tabTextOn]}>Shared with you</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, tab === 'by_me' && styles.tabOn]} onPress={() => setTab('by_me')}>
          <Text style={[styles.tabText, tab === 'by_me' && styles.tabTextOn]}>Shared by me · last 30</Text>
        </TouchableOpacity>
      </View>
      {loading ? <ActivityIndicator color={Colors.ink} style={{ marginTop: 20 }} /> : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
          ListEmptyComponent={<Text style={styles.empty}>Nothing here yet.</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => {
                const docId = item.documents?.id || item.document_id;
                if (docId) onOpenDocument?.(docId);
                else Alert.alert('Document', 'Could not open this share');
              }}
            >
              <Text style={styles.title}>{item.documents?.title || 'Document'}</Text>
              <Text style={styles.meta}>
                {tab === 'by_me' ? `To: ${item.target_email}` : `Role: ${item.role || 'viewer'}`} · {item.documents?.category}
              </Text>
              <Text style={styles.meta}>{item.documents?.expiry_date || 'No date'} · tap to open</Text>
              {tab === 'by_me' ? (
                <TouchableOpacity
                  style={styles.revoke}
                  onPress={() => {
                    Alert.alert('Revoke access', 'Stop sharing?', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Revoke', style: 'destructive', onPress: async () => {
                        try { await revokeShare(item.id); await load(); } catch (e: any) { Alert.alert('Error', e.message); }
                      }},
                    ]);
                  }}
                >
                  <Text style={{ color: '#C0392B', fontWeight: '700' }}>Revoke</Text>
                </TouchableOpacity>
              ) : null}
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Colors.background },
  h1: { fontSize: 24, fontWeight: '800', color: Colors.ink, paddingHorizontal: 16, marginTop: 8 },
  tabs: { flexDirection: 'row', margin: 16, backgroundColor: Colors.surface, borderRadius: 12, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabOn: { backgroundColor: Colors.ink },
  tabText: { color: Colors.muted, fontWeight: '600', fontSize: 13 },
  tabTextOn: { color: '#fff' },
  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: Colors.border,
  },
  title: { fontWeight: '800', color: Colors.ink, fontSize: 16 },
  meta: { color: Colors.muted, fontSize: 12, marginTop: 4 },
  revoke: { marginTop: 10, alignSelf: 'flex-start' },
  empty: { color: Colors.muted, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
});
