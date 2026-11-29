import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
} from 'react-native';
import {
  ensureMyProfile,
  updateMyProfile,
  requestAccountDeletionNote,
  Profile,
} from '../lib/profile';
import { en } from '../i18n/en';

type Props = { onSignOut: () => void };

export default function AccountScreen({ onSignOut }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    ensureMyProfile().then((p) => {
      setProfile(p);
      setName(p?.full_name || '');
      setPhone(p?.phone || '');
    });
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{en.account}</Text>
      <Text style={styles.email}>{profile?.email || '—'}</Text>
      <Text style={styles.label}>{en.fullName}</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholderTextColor="#999"
      />
      <Text style={styles.label}>{en.phone}</Text>
      <TextInput
        style={styles.input}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholderTextColor="#999"
      />
      <Pressable
        style={styles.primary}
        onPress={async () => {
          const r = await updateMyProfile({ full_name: name, phone });
          if (!r.ok) Alert.alert(r.message);
          else Alert.alert(en.saved);
        }}
      >
        <Text style={styles.primaryText}>{en.save}</Text>
      </Pressable>
      <Pressable
        style={styles.linkBtn}
        onPress={async () => {
          Alert.alert('Delete account', await requestAccountDeletionNote());
        }}
      >
        <Text style={styles.link}>Delete account info</Text>
      </Pressable>
      <Pressable style={styles.out} onPress={onSignOut}>
        <Text style={styles.outText}>{en.signOut}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    paddingHorizontal: 22,
    paddingTop: 52,
  },
  title: { fontSize: 28, fontWeight: '800', color: '#152447' },
  email: { color: '#666', marginBottom: 20 },
  label: { fontWeight: '700', color: '#444', marginBottom: 6 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '800' },
  linkBtn: { marginTop: 20, alignItems: 'center' },
  link: { color: '#1A5F9E' },
  out: { marginTop: 24, alignItems: 'center' },
  outText: { color: '#B45309', fontWeight: '700', fontSize: 16 },
});
