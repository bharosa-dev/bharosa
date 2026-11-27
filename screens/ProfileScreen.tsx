import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Image, ActivityIndicator, Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { ensureMyProfile, getAvatarUrl, pickAndUploadAvatar, updateMyProfile } from '../lib/profile';
import { Colors, BLOOD_GROUPS } from '../constants/theme';
import { APP_VERSION } from './PrivacyPolicyScreen';
import { canUseBiometric, isBiometricEnabled, setBiometricEnabled, promptBiometric } from '../lib/biometric';
import ExpiryDateField from '../components/ExpiryDateField';

export default function ProfileScreen({
  onOpenFamily, onOpenSupport, onOpenDataRights, onOpenSharing, onOpenMedicines,
}: any) {
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<any>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [name, setName] = useState('');
  const [dob, setDob] = useState<string | null>(null);
  const [blood, setBlood] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bioOn, setBioOn] = useState(false);

  const load = useCallback(async () => {
    try {
      const p = await ensureMyProfile();
      setProfile(p);
      setName(p?.full_name || '');
      setDob(p?.date_of_birth || null);
      setBlood(p?.blood_group || '');
      setPhone(p?.phone || '');
      setArea(p?.area || '');
      setStateCode(p?.state_code || '');
      if (p?.avatar_path) setAvatarUrl(await getAvatarUrl(p.avatar_path));
      else setAvatarUrl(null);
      setBioOn(await isBiometricEnabled());
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await updateMyProfile({
        full_name: name.trim(),
        date_of_birth: dob,
        blood_group: blood || null,
        phone: phone.trim() || null,
        area: area.trim() || null,
        state_code: stateCode || null,
      } as any);
      setShowEdit(false);
      await load();
    } catch (e: any) { Alert.alert('Error', e.message); }
    finally { setSaving(false); }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color={Colors.ink} /></View>;

  const rows = [
    { icon: 'person-outline', label: 'My details', on: () => setShowEdit(true) },
    { icon: 'people-outline', label: 'Family members', on: onOpenFamily },
    { icon: 'medkit-outline', label: 'Medicines & reminders', on: onOpenMedicines },
    { icon: 'share-social-outline', label: 'Sharing', on: onOpenSharing },
    { icon: 'help-circle-outline', label: 'Contact support', on: onOpenSupport },
    { icon: 'shield-checkmark-outline', label: 'Privacy & emergency', on: onOpenDataRights },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: Colors.background }}
      contentContainerStyle={{ paddingTop: Math.max(insets.top, 12), paddingHorizontal: 20, paddingBottom: 120 }}
    >
      <View style={styles.avatarWrap}>
        <TouchableOpacity onPress={async () => {
          try {
            const path = await pickAndUploadAvatar();
            if (path) setAvatarUrl(await getAvatarUrl(path));
          } catch (e: any) {
            Alert.alert(
              'Photo',
              (e?.message || 'Upload failed') +
              '\n\nIn Supabase Storage create private bucket "avatars". Policy: folder name = auth.uid().'
            );
          }
        }}>
          {avatarUrl ? (
            <Image key={avatarUrl} source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.ph]}><Ionicons name="person" size={36} color={Colors.gold} /></View>
          )}
        </TouchableOpacity>
        <Text style={styles.changePhoto}>Change photo</Text>
        <Text style={styles.nameTitle}>{profile?.full_name || 'Your profile'}</Text>
      </View>

      {rows.map((r) => (
        <TouchableOpacity key={r.label} style={styles.row} onPress={() => r.on?.()}>
          <Ionicons name={r.icon as any} size={20} color={Colors.ink} />
          <Text style={styles.rowText}>{r.label}</Text>
          <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
        </TouchableOpacity>
      ))}

      <TouchableOpacity style={styles.row} onPress={async () => {
        if (!(await canUseBiometric())) { Alert.alert('Not available on this device'); return; }
        if (!bioOn) {
          if (await promptBiometric('Enable unlock')) { await setBiometricEnabled(true); setBioOn(true); }
        } else { await setBiometricEnabled(false); setBioOn(false); }
      }}>
        <Ionicons name="finger-print-outline" size={20} color={Colors.ink} />
        <Text style={styles.rowText}>Fingerprint / Face {bioOn ? '(On)' : '(Off)'}</Text>
      </TouchableOpacity>

      <Text style={styles.version}>App v{APP_VERSION}</Text>
      <TouchableOpacity style={styles.row} onPress={() => supabase.auth.signOut()}>
        <Ionicons name="log-out-outline" size={20} color="#C0392B" />
        <Text style={[styles.rowText, { color: '#C0392B' }]}>Sign out</Text>
      </TouchableOpacity>

      <Modal visible={showEdit} animationType="slide">
        <ScrollView
          style={{ flex: 1, backgroundColor: Colors.background }}
          contentContainerStyle={{ paddingTop: Math.max(insets.top, 16), padding: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.nameTitle}>My details</Text>
          <Text style={styles.label}>Full name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholderTextColor={Colors.muted} />
          <ExpiryDateField value={dob} onChange={setDob} label="Date of birth" />
          <Text style={styles.label}>Blood group</Text>
          <ScrollView horizontal>
            {BLOOD_GROUPS.map((g) => (
              <TouchableOpacity key={g} onPress={() => setBlood(g)} style={[styles.chip, blood === g && styles.chipOn]}>
                <Text style={{ color: blood === g ? '#fff' : Colors.ink }}>{g}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <Text style={styles.label}>Phone</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholderTextColor={Colors.muted} />
          <Text style={styles.label}>State code</Text>
          <TextInput style={styles.input} value={stateCode} onChangeText={setStateCode} placeholder="TG" placeholderTextColor={Colors.muted} />
          <Text style={styles.label}>City / area</Text>
          <TextInput style={styles.input} value={area} onChangeText={setArea} placeholderTextColor={Colors.muted} />
          <TouchableOpacity style={styles.goldBtn} onPress={save} disabled={saving}>
            <Text style={styles.goldBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowEdit(false)}>
            <Text style={{ textAlign: 'center', color: Colors.muted, marginTop: 16 }}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  avatarWrap: { alignItems: 'center', marginBottom: 16 },
  avatar: { width: 96, height: 96, borderRadius: 48 },
  ph: { backgroundColor: Colors.ink, alignItems: 'center', justifyContent: 'center' },
  changePhoto: { color: Colors.gold, fontWeight: '700', marginTop: 8 },
  nameTitle: { fontSize: 20, fontWeight: '800', color: Colors.ink, marginTop: 10 },
  label: { fontSize: 12, color: Colors.muted, marginTop: 8, marginBottom: 4 },
  input: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, borderRadius: 12, height: 48, paddingHorizontal: 14, color: Colors.ink },
  goldBtn: { backgroundColor: Colors.gold, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  goldBtnText: { color: '#fff', fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 12, padding: 14, marginTop: 8, borderWidth: 1, borderColor: Colors.border, gap: 10 },
  rowText: { flex: 1, color: Colors.ink, fontWeight: '600' },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: Colors.border, marginRight: 8 },
  chipOn: { backgroundColor: Colors.ink },
  version: { color: Colors.muted, marginTop: 16, fontSize: 12 },
});
