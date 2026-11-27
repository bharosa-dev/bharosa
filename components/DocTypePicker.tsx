import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors } from '../constants/theme';

const TYPES: Record<string, string[]> = {
  identity: ['Aadhaar', 'PAN', 'Passport', 'Driving License', 'Voter ID', 'Other'],
  insurance: ['Health', 'Life', 'Vehicle', 'Home', 'Travel', 'Other'],
  vehicles: ['RC', 'Insurance', 'PUC', 'Loan', 'Other'],
  health: ['Lab report', 'Prescription', 'Medicine', 'Vaccination', 'Discharge Summary', 'Other'],
  appliances: ['Warranty', 'Invoice', 'AMC', 'Other'],
};

export default function DocTypePicker({
  category,
  value,
  onChange,
}: {
  category: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const opts = TYPES[category] || ['Other'];
  return (
    <View style={styles.wrap}>
      {opts.map((t) => {
        const on = value === t;
        return (
          <TouchableOpacity
            key={t}
            style={[styles.chip, on && styles.chipOn]}
            onPress={() => onChange(t)}
          >
            <Text style={[styles.text, on && styles.textOn]} numberOfLines={1}>{t}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipOn: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  text: { color: Colors.ink, fontWeight: '600', fontSize: 13 },
  textOn: { color: '#fff' },
});
