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
import { humanError } from '../lib/errors';
import { en } from '../i18n/en';

type Props = { onLoggedIn: () => void };

export default function LoginScreen({ onLoggedIn }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');

  const submit = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert('Enter email and password (min 6 characters)');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) Alert.alert('Login failed', humanError(error));
        else onLoggedIn();
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) Alert.alert('Sign up failed', humanError(error));
        else {
          Alert.alert(
            'Check your email',
            'If confirmation is enabled, confirm then sign in.'
          );
          setMode('login');
        }
      }
    } catch (e) {
      Alert.alert(humanError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.wrap}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={styles.brand}>{en.appName}</Text>
      <Text style={styles.sub}>{en.tagline}</Text>
      <TextInput
        style={styles.input}
        placeholder={en.email}
        placeholderTextColor="#999"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder={en.password}
        placeholderTextColor="#999"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Pressable
        style={[styles.btn, busy && { opacity: 0.6 }]}
        onPress={submit}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.btnText}>
            {mode === 'login' ? en.signIn : en.createAccount}
          </Text>
        )}
      </Pressable>
      <Pressable
        onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}
        style={{ marginTop: 16 }}
      >
        <Text style={styles.link}>
          {mode === 'login'
            ? 'New user? Create account'
            : 'Have account? Sign in'}
        </Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: '#F7F7F5',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  brand: {
    fontSize: 34,
    fontWeight: '800',
    color: '#152447',
    textAlign: 'center',
  },
  sub: { textAlign: 'center', color: '#666', marginBottom: 28, marginTop: 8 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    fontSize: 16,
    color: '#152447',
  },
  btn: {
    backgroundColor: '#AD8438',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  link: { textAlign: 'center', color: '#1A5F9E' },
});
