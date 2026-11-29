import { View, Text, Pressable, StyleSheet } from 'react-native';
import { en } from '../i18n/en';

export type TabKey = 'home' | 'vault' | 'account';

type Props = { active: TabKey; onChange: (t: TabKey) => void };

const ITEMS: { key: TabKey; label: string }[] = [
  { key: 'home', label: en.home },
  { key: 'vault', label: en.vault },
  { key: 'account', label: en.account },
];

export default function TabBar({ active, onChange }: Props) {
  return (
    <View style={styles.bar}>
      {ITEMS.map((item) => {
        const on = active === item.key;
        return (
          <Pressable key={item.key} style={styles.item} onPress={() => onChange(item.key)}>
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
  item: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  label: { fontSize: 14, color: '#666', fontWeight: '600' },
  on: { color: '#AD8438', fontWeight: '800' },
});
