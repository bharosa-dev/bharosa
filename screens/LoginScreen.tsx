import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { supabase } from '../lib/supabase';

type Props = { onLoggedIn: () => void };

export default function LoginScreen({ onLoggedIn }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');

  const submit = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Enter email and password');
      return;
    }
    setBusy(true);
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setBusy(false);
      if (error) {
        Alert.alert('Login failed', error.message);
        return;
      }
      onLoggedIn();
    } else {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      setBusy(false);
      if (error) {
        Alert.alert('Sign up failed', error.message);
        return;
      }
      Alert.alert('Check email', 'Confirm if required, then sign in.');
      setMode('login');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={styles.brand}>Bharosa</Text>
      <Text style={styles.sub}>Your family document vault</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor="#8A8A8A"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor="#8A8A8A"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Pressable
        style={[styles.primary, busy && { opacity: 0.6 }]}
        onPress={submit}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryText}>
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </Text>
        )}
      </Pressable>

      <Pressable
        onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}
        style={{ marginTop: 16 }}
      >
        <Text style={styles.link}>
          {mode === 'login'
            ? 'New here? Create account'
            : 'Have an account? Sign in'}
        </Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  brand: {
    fontSize: 32,
    fontWeight: '700',
    color: '#152447',
    textAlign: 'center',
  },
  sub: {
    fontSize: 15,
    color: '#5C5C5C',
    textAlign: 'center',
    marginBottom: 32,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#152447',
  },
  primary: {
    backgroundColor: '#AD8438',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  link: { color: '#1A5F9E', textAlign: 'center', fontSize: 15 },
});
