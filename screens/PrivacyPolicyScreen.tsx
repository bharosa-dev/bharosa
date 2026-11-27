import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const APP_VERSION = '1.0.5';
export const SUPPORT_EMAIL = 'murali.bharosa@gmail.com';
export const SUPPORT_PHONE = '+91 9912068678';
const POLICY_VERSION = '2026.09-dpdp3';

export default function PrivacyPolicyScreen({
  onAccept,
  onClose,
  requireAccept,
}: {
  onAccept?: () => void | Promise<void>;
  onClose?: () => void;
  requireAccept?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = React.useState(false);

  const handleAccept = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (onAccept) await onAccept();
    } catch (e) {
      console.log('privacy accept', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.wrap, { paddingTop: Math.max(insets.top, 12) }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 24 }}
        showsVerticalScrollIndicator
      >
        <Text style={styles.h1}>Bharosa Privacy Policy</Text>
        <Text style={styles.ver}>Version {POLICY_VERSION} · App v{APP_VERSION}</Text>

        <Text style={styles.p}>
          Bharosa is a family document vault for users in India. This notice explains what we collect
          and the controls available to you. This is product information, not legal advice.
        </Text>

        <Text style={styles.h2}>1. Who we are</Text>
        <Text style={styles.p}>
          Contact: {SUPPORT_EMAIL} · {SUPPORT_PHONE}. Use in-app Support for privacy questions.
        </Text>

        <Text style={styles.h2}>2. Data we process</Text>
        <Text style={styles.p}>
          Account (email, name, phone, DOB, blood group, state/city, optional photo, push token).{'\n'}
          Vault documents and files you upload.{'\n'}
          Family members you add (may include children).{'\n'}
          Health-related items you enter (vaccines, medicines, labs).{'\n'}
          Sharing records (who, role, revoke).{'\n'}
          Support messages you send.{'\n'}
          Production OCR and WhatsApp ingest are not active in this version.
        </Text>

        <Text style={styles.h2}>3. Purposes</Text>
        <Text style={styles.p}>
          Account security, document vault and reminders, family sharing you choose, health records you
          upload, customer support, and optional aggregated product improvement. We do not sell your documents.
        </Text>

        <Text style={styles.h2}>4. Children & family</Text>
        <Text style={styles.p}>
          You may add family members without a Bharosa account. For members under 18, you confirm you are
          the parent or legal guardian. Share carefully.
        </Text>

        <Text style={styles.h2}>5. Sharing</Text>
        <Text style={styles.p}>
          You control view/edit shares and can revoke them. Content shared outside the app (e.g. WhatsApp)
          cannot be revoked by Bharosa.
        </Text>

        <Text style={styles.h2}>6. Your rights</Text>
        <Text style={styles.p}>
          Under Profile you can export data, correct details, and request account deletion. Core privacy
          acceptance is required to use the service.
        </Text>

        <Text style={styles.h2}>7. Security</Text>
        <Text style={styles.p}>
          Login, row-level security on the database, and private file storage. Use a strong password.
        </Text>
      </ScrollView>

      {requireAccept ? (
        <TouchableOpacity
          style={[styles.accept, busy && { opacity: 0.7 }]}
          onPress={handleAccept}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.acceptText}>I understand and accept</Text>
          )}
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={styles.accept} onPress={() => onClose?.()}>
          <Text style={styles.acceptText}>Close</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#FAF8F5' },
  h1: { fontSize: 22, fontWeight: '800', color: '#1A2744' },
  ver: { color: '#C4A35A', fontWeight: '700', marginBottom: 12, marginTop: 4 },
  h2: { fontSize: 16, fontWeight: '700', color: '#1A2744', marginTop: 14, marginBottom: 6 },
  p: { color: '#5C5A63', lineHeight: 21, marginBottom: 6 },
  accept: {
    margin: 16,
    backgroundColor: '#C4A35A',
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: { color: '#fff', fontWeight: '800' },
});