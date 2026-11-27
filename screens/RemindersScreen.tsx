import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listDocuments } from '../lib/documents';
import { pendingVaccinesBoard, markVaccineDone } from '../lib/familyPeople';
import { listTodayDoses, markDoseStatus } from '../lib/medications';
import { Colors } from '../constants/theme';
import { formatDateIN, getExpiryTone, ExpiryColors } from '../lib/expiryStyle';

type Row = {
  id: string;
  kind: 'doc' | 'vaccine' | 'medicine';
  title: string;
  subtitle: string;
  tone?: string;
  canTake?: boolean;
  onPress?: () => void;
  onComplete?: () => void;
};

export default function RemindersScreen({
  onOpenDocument,
}: {
  onOpenDocument?: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const rows: Row[] = [];
      const docs = await listDocuments('all');
      const end = Date.now() + 30 * 86400000;
      for (const d of docs || []) {
        const t = d.expiry_date || d.secondary_date;
        if (!t) continue;
        if (new Date(t).getTime() > end) continue;
        const tone = getExpiryTone(d.expiry_date, d.secondary_date);
        rows.push({
          id: `doc-${d.id}`,
          kind: 'doc',
          title: d.title,
          subtitle: `${formatDateIN(t)} · document`,
          tone,
          onPress: () => onOpenDocument?.(d.id),
        });
      }
      try {
        const board = await pendingVaccinesBoard();
        for (const b of board) {
          for (const n of (b.pending || []).slice(0, 8)) {
            const personId = n.personId || b.person?.id;
            rows.push({
              id: `vax-${personId}-${n.code}`,
              kind: 'vaccine',
              title: `${n.name} · ${b.person.display_name}`,
              subtitle: `Due ~ ${n.dueDate} · tap to mark done`,
              tone: 'soon',
              onComplete: async () => {
                try {
                  await markVaccineDone(personId, n.code, true);
                  await load();
                } catch (e: any) {
                  Alert.alert('Vaccine', e.message || 'Could not mark complete');
                }
              },
            });
          }
        }
      } catch {}
      try {
        const doses = await listTodayDoses();
        for (const d of doses.filter((x: any) => x.status === 'pending' || x.status === 'missed')) {
          rows.push({
            id: `med-${d.id}`,
            kind: 'medicine',
            title: d.medication_name || 'Medicine dose',
            subtitle: d.can_take === false
              ? `${String(d.slot_label).replace(/_/g, ' ')} · available after schedule`
              : `${String(d.slot_label).replace(/_/g, ' ')} · tap Taken`,
            tone: 'soon',
            canTake: d.can_take !== false,
            onComplete: async () => {
              try {
                if (d.can_take === false) {
                  Alert.alert('Too early', 'Mark Taken only after the scheduled time.');
                  return;
                }
                await markDoseStatus(d.id, 'taken');
                await load();
              } catch (e: any) {
                Alert.alert('Medicine', e.message || 'Could not mark taken');
              }
            },
          });
        }
      } catch {}
      setItems(rows);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  }, [onOpenDocument]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={Colors.ink} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 8) }]}>
      <Text style={styles.h1}>Upcoming</Text>
      <Text style={styles.sub}>Documents (30 days), vaccines due, and today’s medicine doses.</Text>
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="notifications-outline" size={40} color={Colors.muted} />
            <Text style={styles.empty}>Nothing due in the next 30 days</Text>
            <Text style={[styles.empty, { marginTop: 6, fontSize: 12 }]}>
              Add documents with expiry, family vaccines, or medicines to see items here.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const c = ExpiryColors[(item.tone as any) || 'ok'] || ExpiryColors.ok;
          const icon = item.kind === 'vaccine' ? 'fitness' : item.kind === 'medicine' ? 'medkit' : 'calendar-outline';
          return (
            <TouchableOpacity
              style={[styles.row, { borderLeftColor: c.text }]}
              onPress={() => {
                if (item.onComplete) item.onComplete();
                else item.onPress?.();
              }}
            >
              <Ionicons name={icon as any} size={20} color={c.text} />
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={[styles.meta, { color: c.text }]}>{item.subtitle}</Text>
              </View>
              {item.kind === 'medicine' || item.kind === 'vaccine' ? (
                <Text style={{ color: Colors.gold, fontWeight: '800', fontSize: 12 }}>
                  {item.kind === 'medicine' ? (item.canTake === false ? 'Later' : 'Taken') : 'Done'}
                </Text>
              ) : (
                <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
              )}
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 22, fontWeight: '800', color: Colors.ink },
  sub: { color: Colors.muted, marginBottom: 14, marginTop: 4, fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 4,
  },
  title: { fontWeight: '700', color: Colors.ink },
  meta: { fontSize: 12, marginTop: 4, fontWeight: '600' },
  emptyBox: { alignItems: 'center', marginTop: 48, paddingHorizontal: 20 },
  empty: { color: Colors.muted, marginTop: 8, textAlign: 'center' },
});
