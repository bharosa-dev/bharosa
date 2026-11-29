import { View, Text, Pressable, StyleSheet } from 'react-native';

export type TabKey = 'home' | 'vault' | 'meds' | 'account';

type Props = {
  active: TabKey;
  onChange: (tab: TabKey) => void;
};

const ITEMS: { key: TabKey; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'vault', label: 'Vault' },
  { key: 'meds', label: 'Meds' },
  { key: 'account', label: 'Account' },
];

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
            <Text style={[styles.label, on && styles.on]}>{item.label}</Text>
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
    backgroundColor: '#fff',
    paddingTop: 10,
    paddingBottom: 12,
  },
  item: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  label: { fontSize: 13, color: '#6B6B6B', fontWeight: '600' },
  on: { color: '#AD8438', fontWeight: '800' },
});
