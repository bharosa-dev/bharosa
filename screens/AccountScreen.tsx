import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Alert,
} from 'react-native';
import { Profile, ensureMyProfile, updateMyProfile } from '../lib/profile';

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

  const save = async () => {
    const r = await updateMyProfile({ full_name: name, phone });
    if (!r.ok) Alert.alert(r.message);
    else Alert.alert('Saved');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>My account</Text>
      <Text style={styles.muted}>{profile?.email || ''}</Text>
      <TextInput
        style={styles.input}
        placeholder="Full name"
        placeholderTextColor="#8A8A8A"
        value={name}
        onChangeText={setName}
      />
      <TextInput
        style={styles.input}
        placeholder="Phone"
        placeholderTextColor="#8A8A8A"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <Pressable style={styles.primary} onPress={save}>
        <Text style={styles.primaryText}>Save profile</Text>
      </Pressable>
      <Pressable style={styles.signOut} onPress={onSignOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    paddingHorizontal: 24,
    paddingTop: 52,
  },
  title: { fontSize: 28, fontWeight: '700', color: '#152447' },
  muted: { color: '#5C5C5C', marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    backgroundColor: '#fff',
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '700' },
  signOut: { marginTop: 24, alignItems: 'center' },
  signOutText: { color: '#A96A2A', fontWeight: '600' },
});
