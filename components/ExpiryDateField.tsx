import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Colors, Radius } from '../constants/theme';

export default function ExpiryDateField({
  value,
  onChange,
  label = 'Expiry Date',
}: {
  value?: string | null;
  onChange: (isoDate: string | null) => void;
  label?: string;
}) {
  const [show, setShow] = useState(false);
  const date = value ? new Date(value) : new Date();

  const handleChange = (event: any, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShow(false);
      if (event?.type === 'dismissed') return;
    }
    if (selected) {
      onChange(selected.toISOString().slice(0, 10));
    }
  };

  return (
    <View>
      <TouchableOpacity style={styles.field} onPress={() => setShow(true)}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>
          {value
            ? new Date(value).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : 'Tap to set'}
        </Text>
      </TouchableOpacity>
      {show && (
        <DateTimePicker
          value={Number.isNaN(date.getTime()) ? new Date() : date}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleChange}
        />
      )}
      {Platform.OS === 'ios' && show && (
        <TouchableOpacity style={styles.doneBtn} onPress={() => setShow(false)}>
          <Text style={styles.doneText}>Done</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 16,
    marginVertical: 8,
  },
  label: { fontSize: 12, color: Colors.muted, marginBottom: 4 },
  value: { fontSize: 16, color: Colors.ink, fontWeight: '500' },
  doneBtn: { alignSelf: 'flex-end', paddingHorizontal: 16, paddingVertical: 8 },
  doneText: { color: Colors.gold, fontWeight: '600', fontSize: 15 },
});
