import { View, Text, Pressable, StyleSheet } from 'react-native';

export type TabKey = 'home' | 'vault' | 'family' | 'meds' | 'account';

type Props = {
  active: TabKey;
  onChange: (tab: TabKey) => void;
};

const ITEMS: { key: TabKey; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'vault', label: 'Vault' },
  { key: 'family', label: 'Family' },
  { key: 'meds', label: 'Meds' },
  { key: 'account', label: 'Account' },
];

/** Single bottom bar only — no second Search/Add/Home bar */
export default function TabBar({ active, onChange }: Props) {
  return (
    <View style={styles.bar}>
      {ITEMS.map((item) => {
        const on = active === item.key;
        return (
          <Pressable
            key={item.key}
            style={styles.item}
            onPress={() => onChange(item.key)}
          >
            <Text style={[styles.label, on && styles.labelOn]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
    backgroundColor: '#FFFFFF',
    paddingBottom: 10,
    paddingTop: 8,
  },
  item: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  label: { fontSize: 12, color: '#5C5C5C', fontWeight: '600' },
  labelOn: { color: '#AD8438', fontWeight: '700' },
});
