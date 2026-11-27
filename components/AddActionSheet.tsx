import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/theme';

export type AddAction = 'document' | 'family' | 'vehicle' | 'appliance' | 'pet' | 'vaccines' | 'medicine';

const ACTIONS: { key: AddAction; label: string; sub: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { key: 'document', label: 'Document', sub: 'Insurance, ID, bills…', icon: 'document-text', color: '#1A2744' },
  { key: 'family', label: 'Family member', sub: 'Child, parent, spouse…', icon: 'people', color: '#2d6a4f' },
  { key: 'vaccines', label: 'Vaccines', sub: 'Family vaccine board', icon: 'fitness', color: '#b78100' },
  { key: 'medicine', label: 'Medicine tracker', sub: 'Schedule & reminders', icon: 'medkit', color: '#c0392b' },
  { key: 'vehicle', label: 'Vehicle', sub: 'Car, bike…', icon: 'car', color: '#1d3557' },
  { key: 'appliance', label: 'Appliance', sub: 'AC, fridge…', icon: 'tv', color: '#6a4c93' },
  { key: 'pet', label: 'Pet', sub: 'Pet records', icon: 'paw', color: '#b5651d' },
];

export default function AddActionSheet({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (action: AddAction) => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <Text style={styles.title}>Add to Bharosa</Text>
          {ACTIONS.map((a) => (
            <TouchableOpacity
              key={a.key}
              style={styles.row}
              activeOpacity={0.85}
              onPress={() => { onClose(); onSelect(a.key); }}
            >
              <View style={[styles.iconWrap, { backgroundColor: a.color }]}>
                <Ionicons name={a.icon} size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>{a.label}</Text>
                <Text style={styles.desc}>{a.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.cancel} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.background, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 16, paddingBottom: 28, paddingTop: 10, maxHeight: '85%',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '800', color: Colors.ink, marginBottom: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 14, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: Colors.border,
  },
  iconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  label: { fontWeight: '800', color: Colors.ink, fontSize: 15 },
  desc: { color: Colors.muted, fontSize: 12, marginTop: 2 },
  cancel: { alignItems: 'center', paddingVertical: 14 },
  cancelText: { color: Colors.muted, fontWeight: '700' },
});
