import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Alert, Modal, Switch, ActivityIndicator, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../constants/theme';
import {
  listMedications, createMedication, updateMedication, setMedicationTracking,
  scheduleDoseRemindersForToday, markDoseStatus, listTodayDoses,
} from '../lib/medications';
import { listFamilyPeople } from '../lib/familyPeople';
import ExpiryDateField from '../components/ExpiryDateField';

const SLOT_OPTIONS = [
  { key: 'before_breakfast', label: 'Before breakfast', group: 'breakfast', time: '07:30' },
  { key: 'after_breakfast', label: 'After breakfast', group: 'breakfast', time: '08:30' },
  { key: 'before_lunch', label: 'Before lunch', group: 'lunch', time: '12:30' },
  { key: 'after_lunch', label: 'After lunch', group: 'lunch', time: '14:00' },
  { key: 'before_dinner', label: 'Before dinner', group: 'dinner', time: '19:00' },
  { key: 'after_dinner', label: 'After dinner', group: 'dinner', time: '21:00' },
  { key: 'bedtime', label: 'Bedtime', group: 'night', time: '22:00' },
];

export default function MedicinesScreen() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<any[]>([]);
  const [today, setToday] = useState<any[]>([]);
  const [family, setFamily] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [track, setTrack] = useState(true);
  const [ongoing, setOngoing] = useState(true);
  const [startDate, setStartDate] = useState<string | null>(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(['after_breakfast']);
  const [assigneeId, setAssigneeId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await listMedications());
      try { setToday(await listTodayDoses()); } catch { setToday([]); }
      try { setFamily(await listFamilyPeople()); } catch { setFamily([]); }
    } catch (e: any) {
      console.log(e);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleSlot = (key: string) => {
    const opt = SLOT_OPTIONS.find((s) => s.key === key);
    if (!opt) return;
    setSelected((prev) => {
      const has = prev.includes(key);
      if (has) return prev.filter((k) => k !== key);
      const cleared = prev.filter((k) => {
        const o = SLOT_OPTIONS.find((s) => s.key === k);
        return !o || o.group !== opt.group;
      });
      return [...cleared, key];
    });
  };

  const openNew = () => {
    setEditId(null);
    setName('');
    setInstructions('');
    setTrack(true);
    setOngoing(true);
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate(null);
    setSelected(['after_breakfast']);
    setAssigneeId(null);
    setShowAdd(true);
  };

  const openEdit = (item: any) => {
    if (item._isAssignee) {
      Alert.alert('Assigned medicine', 'You can mark doses as Taken. Only the owner can edit the schedule.');
      return;
    }
    setEditId(item.id);
    setName(item.name || '');
    setInstructions(item.instructions || '');
    setTrack(!!item.tracking_enabled);
    setOngoing(item.mode !== 'course');
    setStartDate(item.start_date || null);
    setEndDate(item.end_date || null);
    setAssigneeId(item.assignee_person_id || null);
    const keys = (item.medication_schedule_slots || []).map((s: any) => s.food_relation);
    setSelected(keys.length ? keys : ['after_breakfast']);
    setShowAdd(true);
  };

  const save = async () => {
    try {
      if (!name.trim()) { Alert.alert('Name required'); return; }
      if (!startDate) { Alert.alert('Start date required'); return; }
      if (!ongoing && !endDate) { Alert.alert('End date required for a course (or mark as ongoing)'); return; }
      if (!selected.length) { Alert.alert('Pick at least one time'); return; }
      const slots = selected.map((k) => {
        const s = SLOT_OPTIONS.find((x) => x.key === k)!;
        return { food_relation: k, custom_time: s.time };
      });
      const person = family.find((f) => f.id === assigneeId);
      const payload = {
        name,
        instructions,
        tracking_enabled: track,
        mode: (ongoing ? 'ongoing' : 'course') as 'ongoing' | 'course',
        start_date: startDate,
        end_date: ongoing ? null : endDate,
        assignee_person_id: assigneeId,
        assignee_email: person?.email || null,
        assignee_phone: person?.phone || null,
        slots,
      };
      if (editId) await updateMedication(editId, payload);
      else await createMedication(payload);
      if (track) await scheduleDoseRemindersForToday();
      setShowAdd(false);
      await load();
    } catch (e: any) {
      Alert.alert('Meds', e.message);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={Colors.ink} />
      </View>
    );
  }

  return (
    <View style={[styles.wrap, { paddingTop: Math.max(insets.top, 12) }]}>
      <Text style={styles.h1}>Medicines</Text>
      <Text style={styles.sub}>
        Start date required. End date for courses. Assign to a family member so they can mark Taken if they have Bharosa.
        Notifications stay generic.
      </Text>

      {today.length > 0 ? (
        <View style={styles.todayBox}>
          <Text style={styles.todayTitle}>Today</Text>
          {today.map((d) => (
            <View key={d.id} style={styles.doseRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{d.medication_name}</Text>
                <Text style={styles.meta}>{String(d.slot_label).replace(/_/g, ' ')} · {d.status}</Text>
              </View>
              {d.status !== 'taken' ? (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity style={styles.snoozeBtn} onPress={async () => {
                    if (d.can_take === false) { Alert.alert('Too early'); return; }
                    await markDoseStatus(d.id, 'snoozed');
                    Alert.alert('Snoozed', '15 minutes');
                  }}>
                    <Text style={styles.snoozeText}>15m</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.takenBtn, d.can_take === false && { opacity: 0.4 }]}
                    onPress={async () => {
                      try {
                        if (d.can_take === false) {
                          Alert.alert('Too early', 'Mark Taken only after the scheduled time.');
                          return;
                        }
                        await markDoseStatus(d.id, 'taken');
                        await load();
                      } catch (e: any) { Alert.alert('Dose', e.message); }
                    }}
                  >
                    <Text style={styles.takenBtnText}>{d.can_take === false ? 'Later' : 'Taken'}</Text>
                  </TouchableOpacity>
                </View>
              ) : <Text style={{ color: '#1e8e3e', fontWeight: '700' }}>✓</Text>}
            </View>
          ))}
        </View>
      ) : null}

      <TouchableOpacity style={styles.addBtn} onPress={openNew}>
        <Text style={styles.addBtnText}>+ Add medicine</Text>
      </TouchableOpacity>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListEmptyComponent={<Text style={styles.empty}>No medicines yet</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => openEdit(item)}>
            <Text style={styles.title}>{item.name}{item._isAssignee ? ' · assigned to you' : ''}</Text>
            <Text style={styles.meta}>
              {item.start_date || '?'} → {item.end_date || (item.mode === 'ongoing' ? 'ongoing' : '?')}
            </Text>
            <Text style={styles.meta}>
              {(item.medication_schedule_slots || []).map((s: any) => String(s.food_relation).replace(/_/g, ' ')).join(' · ') || 'No times'}
            </Text>
            {!item._isAssignee ? (
              <View style={styles.row}>
                <Text style={styles.meta}>Track</Text>
                <Switch
                  value={!!item.tracking_enabled}
                  onValueChange={async (v) => {
                    try {
                      await setMedicationTracking(item.id, v);
                      if (v) await scheduleDoseRemindersForToday();
                      await load();
                    } catch (e: any) { Alert.alert('Meds', e.message); }
                  }}
                />
              </View>
            ) : null}
          </TouchableOpacity>
        )}
      />

      <Modal visible={showAdd} transparent animationType="slide">
        <View style={styles.modalBg}>
          <ScrollView style={styles.modal} keyboardShouldPersistTaps="handled">
            <Text style={styles.h1}>{editId ? 'Edit medicine' : 'New medicine'}</Text>
            <TextInput style={styles.input} placeholder="Medicine name *" value={name} onChangeText={setName} placeholderTextColor={Colors.muted} />
            <ExpiryDateField value={startDate} onChange={setStartDate} label="Start date *" />
            <View style={styles.row}>
              <Text>Ongoing (no end date)</Text>
              <Switch value={ongoing} onValueChange={setOngoing} />
            </View>
            {!ongoing ? (
              <ExpiryDateField value={endDate} onChange={setEndDate} label="End date *" />
            ) : null}

            <Text style={[styles.meta, { marginTop: 10 }]}>Assign to (optional)</Text>
            <ScrollView horizontal style={{ marginVertical: 6 }}>
              <TouchableOpacity
                style={[styles.chip, !assigneeId && styles.chipOn]}
                onPress={() => setAssigneeId(null)}
              >
                <Text style={{ color: !assigneeId ? '#fff' : Colors.ink }}>Self</Text>
              </TouchableOpacity>
              {family.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.chip, assigneeId === f.id && styles.chipOn]}
                  onPress={() => setAssigneeId(f.id)}
                >
                  <Text style={{ color: assigneeId === f.id ? '#fff' : Colors.ink }}>{f.display_name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.meta}>When to take</Text>
            {SLOT_OPTIONS.map((s) => {
              const on = selected.includes(s.key);
              return (
                <TouchableOpacity key={s.key} style={[styles.slotRow, on && styles.slotOn]} onPress={() => toggleSlot(s.key)}>
                  <Text style={{ color: on ? '#fff' : Colors.ink, fontWeight: '600' }}>{s.label}</Text>
                  <Text style={{ color: on ? '#fff' : Colors.muted, fontSize: 12 }}>{s.time}</Text>
                </TouchableOpacity>
              );
            })}
            <TextInput style={[styles.input, { height: 70, marginTop: 8 }]} placeholder="Doctor notes (optional)" value={instructions} onChangeText={setInstructions} multiline placeholderTextColor={Colors.muted} />
            <View style={styles.row}><Text>Track & notify</Text><Switch value={track} onValueChange={setTrack} /></View>
            <TouchableOpacity style={styles.addBtn} onPress={save}><Text style={styles.addBtnText}>Save</Text></TouchableOpacity>
            {editId ? (
              <TouchableOpacity onPress={async () => {
                await updateMedication(editId, { status: 'stopped' });
                setShowAdd(false);
                await load();
              }}>
                <Text style={{ textAlign: 'center', color: '#C0392B', marginTop: 12 }}>Stop this medicine</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity onPress={() => setShowAdd(false)}>
              <Text style={{ textAlign: 'center', color: Colors.muted, marginVertical: 16 }}>Cancel</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Colors.background, padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 22, fontWeight: '800', color: Colors.ink },
  sub: { color: Colors.muted, marginVertical: 8, fontSize: 12, lineHeight: 18 },
  todayBox: { backgroundColor: '#e8f5e9', borderRadius: 12, padding: 12, marginBottom: 10 },
  todayTitle: { fontWeight: '800', marginBottom: 8 },
  doseRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  takenBtn: { backgroundColor: Colors.ink, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  takenBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  snoozeBtn: { backgroundColor: Colors.border, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  snoozeText: { fontWeight: '700', fontSize: 12, color: Colors.ink },
  addBtn: { backgroundColor: Colors.gold, borderRadius: 12, padding: 14, alignItems: 'center', marginVertical: 8 },
  addBtnText: { color: '#fff', fontWeight: '800' },
  card: { backgroundColor: Colors.surface, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Colors.border },
  title: { fontWeight: '800', color: Colors.ink },
  meta: { color: Colors.muted, fontSize: 12, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  empty: { color: Colors.muted, textAlign: 'center', marginTop: 40 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modal: { backgroundColor: Colors.background, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, maxHeight: '92%' },
  input: { borderWidth: 1, borderColor: Colors.border, borderRadius: 12, padding: 12, marginTop: 8, color: Colors.ink, backgroundColor: Colors.surface },
  slotRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, marginTop: 6 },
  slotOn: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: Colors.border, marginRight: 8 },
  chipOn: { backgroundColor: Colors.ink, borderColor: Colors.ink },
});
