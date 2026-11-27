import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Colors } from '../constants/theme';
import { LIFE_PACK_DEFS, activateLifePack, listMyLifePacks } from '../lib/lifePacks';

export default function LifePacksScreen() {
  const [active, setActive] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const rows = await listMyLifePacks();
      setActive(new Set(rows.filter((r: any) => r.status === 'active').map((r: any) => r.pack_key)));
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <View style={styles.center}><ActivityIndicator color={Colors.ink} /></View>;

  return (
    <View style={styles.wrap}>
      <Text style={styles.h1}>Life packs</Text>
      <Text style={styles.sub}>Guided sets of documents that matter. Activate a pack, then fill gaps from Vault.</Text>
      <FlatList
        data={LIFE_PACK_DEFS}
        keyExtractor={(i) => i.key}
        contentContainerStyle={{ paddingBottom: 100 }}
        renderItem={({ item }) => {
          const on = active.has(item.key);
          return (
            <View style={styles.card}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.meta}>{item.description}</Text>
              <TouchableOpacity
                style={[styles.btn, on && styles.btnOn]}
                onPress={async () => {
                  try {
                    await activateLifePack(item.key);
                    Alert.alert('Activated', `${item.title} is on. Add related docs in Vault.`);
                    await load();
                  } catch (e: any) {
                    Alert.alert('Life pack', e.message + '\n\nRun PHASE2 SQL if table missing.');
                  }
                }}
              >
                <Text style={styles.btnText}>{on ? 'Active' : 'Activate'}</Text>
              </TouchableOpacity>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Colors.background, padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 22, fontWeight: '800', color: Colors.ink },
  sub: { color: Colors.muted, marginVertical: 8, fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: Colors.border },
  title: { fontWeight: '800', color: Colors.ink, fontSize: 16 },
  meta: { color: Colors.muted, marginTop: 6, fontSize: 13 },
  btn: { marginTop: 12, backgroundColor: Colors.gold, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  btnOn: { backgroundColor: '#1e8e3e' },
  btnText: { color: '#fff', fontWeight: '800' },
});
