import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Share,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../constants/theme';
import {
  DPDP_POLICY_VERSION,
  PURPOSE_LABELS,
  PROCESSING_PURPOSES,
  RETENTION_SUMMARY,
  exportMyData,
  exportMyDataPdf,
  requestAccountErasure,
  withdrawConsent,
} from '../lib/dpdp';
import { shareEmergencyCard } from '../lib/emergencyShare';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from './PrivacyPolicyScreen';

export default function DataRightsScreen({ onBack }: { onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>, okMsg?: string) => {
    setBusy(true);
    try {
      await fn();
      if (okMsg) Alert.alert('Done', okMsg);
    } catch (e: any) {
      Alert.alert('Privacy', e?.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.background }}
      contentContainerStyle={{ paddingTop: Math.max(insets.top, 8), padding: 20, paddingBottom: 120 }}
    >
      {onBack ? (
        <TouchableOpacity onPress={onBack} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={{ color: Colors.gold, fontWeight: '700', marginBottom: 12 }}>← Back</Text>
        </TouchableOpacity>
      ) : null}

      <Text style={styles.h1}>Privacy & data rights</Text>
      <Text style={styles.sub}>
        Policy {DPDP_POLICY_VERSION}. Practical controls for access, correction, sharing awareness,
        and account deletion. Not a legal certification.
      </Text>

      {busy ? <ActivityIndicator color={Colors.ink} style={{ marginVertical: 12 }} /> : null}

      <Text style={styles.section}>Access</Text>
      <TouchableOpacity
        style={styles.btn}
        disabled={busy}
        onPress={() => run(async () => { await exportMyDataPdf(); }, 'Export ready — choose an app to save or share the file. Keep it private.')}
      >
        <Text style={styles.btnText}>Export my data (PDF / text)</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.outline}
        disabled={busy}
        onPress={() => run(async () => {
          const data = await exportMyData();
          await Share.share({
            message: JSON.stringify(data, null, 2).slice(0, 8000),
            title: 'Bharosa JSON export',
          });
        })}
      >
        <Text style={styles.outlineText}>Export JSON (advanced)</Text>
      </TouchableOpacity>

      <Text style={styles.section}>Correction</Text>
      <Text style={styles.hint}>Edit your name, DOB, blood group, phone, and photo under Profile → My details. Edit family members under Family members.</Text>

      <Text style={styles.section}>Optional processing</Text>
      <Text style={styles.hint}>
        {PURPOSE_LABELS.product_improvement_aggregated}. Withdrawing stops optional improvement use only.
        Core vault features need basic account processing.
      </Text>
      <TouchableOpacity
        style={styles.outline}
        disabled={busy}
        onPress={() => run(async () => {
          await withdrawConsent('processing_purposes');
        }, 'Optional processing consent withdrawn. Core account consent remains while you use Bharosa.')}
      >
        <Text style={styles.outlineText}>Withdraw optional processing consent</Text>
      </TouchableOpacity>

      <Text style={styles.section}>Emergency</Text>
      <TouchableOpacity
        style={styles.btn}
        disabled={busy}
        onPress={() => run(async () => { await shareEmergencyCard(); })}
      >
        <Text style={styles.btnText}>Share emergency card (system share)</Text>
      </TouchableOpacity>
      <Text style={styles.hint}>Leaves Bharosa (e.g. WhatsApp). We cannot revoke external copies.</Text>

      <Text style={styles.section}>Retention (summary)</Text>
      <Text style={styles.hint}>
        Support tickets: {RETENTION_SUMMARY.support_tickets}{"\n"}
        Documents: {RETENTION_SUMMARY.documents}
      </Text>

      <Text style={styles.section}>Delete account</Text>
      <Text style={styles.hint}>
        Soft-deletes your vault, revokes shares you created, clears profile fields, and signs you out.
        Hard removal of auth backups may take additional provider time. Contact {SUPPORT_EMAIL} if needed.
      </Text>
      <TouchableOpacity
        style={[styles.outline, { borderColor: '#C0392B' }]}
        disabled={busy}
        onPress={() => {
          Alert.alert(
            'Delete account & vault data',
            'This cannot be undone from the app. Continue?',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => run(async () => { await requestAccountErasure(); }),
              },
            ],
          );
        }}
      >
        <Text style={[styles.outlineText, { color: '#C0392B' }]}>Delete account & vault data</Text>
      </TouchableOpacity>

      <Text style={styles.section}>Grievance / support</Text>
      <Text style={styles.hint}>Email: {SUPPORT_EMAIL}{"\n"}Phone: {SUPPORT_PHONE}{"\n"}Or use Profile → Contact support. Target response: 7 business days.</Text>

      <Text style={[styles.hint, { marginTop: 20 }]}>
        Purposes we process for: {PROCESSING_PURPOSES.map((p) => PURPOSE_LABELS[p]).join('; ')}.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '800', color: Colors.ink },
  sub: { color: Colors.muted, marginTop: 8, marginBottom: 8, lineHeight: 20 },
  section: { fontSize: 15, fontWeight: '800', color: Colors.ink, marginTop: 18, marginBottom: 8 },
  hint: { color: Colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 8 },
  btn: { backgroundColor: Colors.gold, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  btnText: { color: '#fff', fontWeight: '800' },
  outline: {
    borderWidth: 1, borderColor: Colors.border, minHeight: 48, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', marginTop: 10, backgroundColor: Colors.surface, paddingHorizontal: 12, paddingVertical: 12,
  },
  outlineText: { color: Colors.ink, fontWeight: '700', textAlign: 'center' },
});
