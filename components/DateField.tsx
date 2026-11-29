import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

type Props = {
  label: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (ymd: string) => void;
};

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function displayIn(ymd: string): string {
  if (!ymd) return 'Tap to choose date';
  const [y, m, d] = ymd.split('-');
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

export default function DateField({ label, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const date = value ? new Date(value + 'T12:00:00') : new Date();

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.field} onPress={() => setOpen(true)}>
        <Text style={[styles.text, !value && styles.placeholder]}>
          {displayIn(value)}
        </Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={isNaN(date.getTime()) ? new Date() : date}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_e, selected) => {
            if (Platform.OS === 'android') setOpen(false);
            if (selected) onChange(toYmd(selected));
          }}
        />
      )}
      {open && Platform.OS === 'ios' && (
        <Pressable onPress={() => setOpen(false)} style={styles.done}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      )}
      {!!value && (
        <Pressable onPress={() => onChange('')}>
          <Text style={styles.clear}>Clear date</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 10 },
  label: { fontWeight: '700', color: '#444', marginBottom: 6 },
  field: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 14,
  },
  text: { fontSize: 16, color: '#152447' },
  placeholder: { color: '#999' },
  done: { alignSelf: 'flex-end', padding: 8 },
  doneText: { color: '#1A5F9E', fontWeight: '700' },
  clear: { color: '#666', marginTop: 6, fontSize: 13 },
});
