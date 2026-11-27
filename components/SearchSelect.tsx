import React, { useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, Modal, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/theme';

export default function SearchSelect({
  label,
  value,
  options,
  onSelect,
  onChange,
  placeholder = 'Search…',
}: {
  label?: string;
  value?: string | null;
  options: string[];
  onSelect?: (v: string) => void;
  onChange?: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const pick = onSelect || onChange || (() => {});

  const list = Array.isArray(options) ? options.filter(Boolean).map(String) : [];
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return list.slice(0, 100);
    return list.filter((o) => o.toLowerCase().includes(s)).slice(0, 100);
  }, [q, list]);

  return (
    <View style={{ marginBottom: 10 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TouchableOpacity style={styles.box} onPress={() => setOpen(true)}>
        <Text style={{ color: value ? Colors.ink : Colors.muted, flex: 1 }} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={Colors.muted} />
      </TouchableOpacity>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{label || 'Select'}</Text>
            <TextInput
              style={styles.input}
              placeholder={placeholder}
              placeholderTextColor={Colors.muted}
              value={q}
              onChangeText={setQ}
              autoFocus
            />
            <FlatList
              data={filtered}
              keyExtractor={(i, idx) => `${i}-${idx}`}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.row}
                  onPress={() => {
                    try { pick(item); } catch (e) { console.log(e); }
                    setOpen(false);
                    setQ('');
                  }}
                >
                  <Text style={{ color: Colors.ink }}>{item}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={{ color: Colors.muted, padding: 12 }}>No matches</Text>}
            />
            <TouchableOpacity style={styles.close} onPress={() => setOpen(false)}>
              <Text style={{ color: Colors.gold, fontWeight: '700' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, color: Colors.muted, marginBottom: 6, fontWeight: '600' },
  box: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: Colors.border, borderRadius: 12,
    paddingHorizontal: 14, height: 48, backgroundColor: Colors.surface,
  },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modal: { backgroundColor: Colors.background, borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '80%', padding: 16 },
  modalTitle: { fontWeight: '800', fontSize: 18, color: Colors.ink, marginBottom: 10 },
  input: {
    borderWidth: 1, borderColor: Colors.border, borderRadius: 12, height: 44,
    paddingHorizontal: 12, marginBottom: 8, color: Colors.ink, backgroundColor: Colors.surface,
  },
  row: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  close: { alignItems: 'center', paddingVertical: 14 },
});
