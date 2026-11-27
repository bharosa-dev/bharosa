import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, ActivityIndicator, Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius } from '../constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createSupportTicket, listMyTickets, SUPPORT_EMAIL, SUPPORT_PHONE } from '../lib/support';
import { APP_VERSION } from './PrivacyPolicyScreen';

export default function SupportScreen({ onBack }: { onBack?: () => void }) {
  const insets = useSafeAreaInsets();

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try { setTickets(await listMyTickets()); } catch {}
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: Colors.background, paddingTop: Math.max(insets.top, 8) }} contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
      {onBack ? <TouchableOpacity onPress={onBack} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}><Text style={{ color: Colors.gold, fontWeight: '700', marginBottom: 12 }}>← Back</Text></TouchableOpacity> : null}

      <View style={styles.hero}>
        <Ionicons name="headset-outline" size={32} color={Colors.gold} />
        <Text style={styles.h1}>We are here to help</Text>
        <Text style={styles.sub}>App v{APP_VERSION} · Tickets kept 10 days</Text>
      </View>

      <TouchableOpacity style={styles.contactCard} onPress={() => Linking.openURL('tel:' + SUPPORT_PHONE.replace(/[^0-9+]/g, ''))}>
        <Ionicons name="call" size={22} color={Colors.ink} />
        <View style={{ marginLeft: 12 }}>
          <Text style={styles.contactLabel}>Call us</Text>
          <Text style={styles.contactValue}>{SUPPORT_PHONE}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity style={styles.contactCard} onPress={() => Linking.openURL('mailto:' + SUPPORT_EMAIL)}>
        <Ionicons name="mail" size={22} color={Colors.ink} />
        <View style={{ marginLeft: 12 }}>
          <Text style={styles.contactLabel}>Email</Text>
          <Text style={styles.contactValue}>{SUPPORT_EMAIL}</Text>
        </View>
      </TouchableOpacity>

      <Text style={styles.section}>Send a request</Text>
      <TextInput style={styles.input} value={subject} onChangeText={setSubject} placeholder="Subject" placeholderTextColor={Colors.muted} />
      <TextInput style={[styles.input, { height: 110, textAlignVertical: 'top' }]} value={message} onChangeText={setMessage} multiline placeholder="How can we help?" placeholderTextColor={Colors.muted} />
      <TouchableOpacity style={styles.btn} disabled={sending} onPress={async () => {
        setSending(true);
        try {
          await createSupportTicket(subject, message);
          setSubject(''); setMessage('');
          Alert.alert('Sent', 'Saved in app for 10 days. Email app should open.');
          await load();
        } catch (e: any) { Alert.alert('Error', e.message); }
        finally { setSending(false); }
      }}>
        <Text style={styles.btnText}>{sending ? 'Sending…' : 'Submit request'}</Text>
      </TouchableOpacity>

      <Text style={styles.section}>Recent (10 days)</Text>
      {loading ? <ActivityIndicator color={Colors.ink} /> : null}
      {tickets.length === 0 ? <Text style={{ color: Colors.muted }}>No recent tickets</Text> : null}
      {tickets.map((t) => (
        <View key={t.id} style={styles.ticket}>
          <Text style={{ fontWeight: '700', color: Colors.ink }}>{t.subject}</Text>
          <Text style={{ color: Colors.muted, marginTop: 4 }}>{t.message}</Text>
          <Text style={{ color: Colors.muted, fontSize: 11, marginTop: 6 }}>{t.status} · {new Date(t.created_at).toLocaleString()}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: '#1A2744', borderRadius: 16, padding: 20, marginBottom: 16 },
  h1: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 8 },
  sub: { color: '#c9b896', marginTop: 4 },
  contactCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Colors.border,
  },
  contactLabel: { color: Colors.muted, fontSize: 12 },
  contactValue: { color: Colors.ink, fontWeight: '700', fontSize: 15 },
  section: { fontSize: 16, fontWeight: '800', color: Colors.ink, marginTop: 16, marginBottom: 8 },
  input: {
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    borderRadius: Radius.md, paddingHorizontal: 14, height: 48, color: Colors.ink, marginBottom: 8,
  },
  btn: { backgroundColor: Colors.gold, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontWeight: '800' },
  ticket: { backgroundColor: Colors.surface, borderRadius: 12, padding: 12, marginTop: 8, borderWidth: 1, borderColor: Colors.border },
});
