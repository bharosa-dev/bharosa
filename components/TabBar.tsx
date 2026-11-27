import { View, Text, Pressable, StyleSheet } from 'react-native';

type Tab = 'home' | 'vault' | 'family';

type Props = {
  active: Tab;
  onChange: (tab: Tab) => void;
};

export default function TabBar({ active, onChange }: Props) {
  const items: { key: Tab; label: string }[] = [
    { key: 'home', label: 'Home' },
    { key: 'vault', label: 'Vault' },
    { key: 'family', label: 'Family' },
  ];

  return (
    <View style={styles.bar}>
      {items.map((item) => {
        const isActive = active === item.key;
        return (
          <Pressable
            key={item.key}
            style={styles.item}
            onPress={() => onChange(item.key)}
          >
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {item.label}
            </Text>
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
  label: { fontSize: 14, color: '#5C5C5C', fontWeight: '600' },
  labelActive: { color: '#AD8438', fontWeight: '700' },
});
