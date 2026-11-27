import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { supabase } from './lib/supabase';
import LoginScreen from './screens/LoginScreen';
import HomeScreen from './screens/HomeScreen';
import VaultScreen from './screens/VaultScreen';
import AddDocumentScreen from './screens/AddDocumentScreen';
import DocumentDetailScreen from './screens/DocumentDetailScreen';
import FamilyScreen from './screens/FamilyScreen';
import MedicineScreen from './screens/MedicineScreen';
import AccountScreen from './screens/AccountScreen';
import TabBar, { TabKey } from './components/TabBar';
import { ensureMyProfile, Profile } from './lib/profile';
import { DocumentRow } from './lib/documents';
import { clearDocumentCache } from './lib/cache';

type Screen =
  | 'home'
  | 'vault'
  | 'family'
  | 'meds'
  | 'account'
  | 'add'
  | 'detail';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [docId, setDocId] = useState<string | null>(null);
  const [preloaded, setPreloaded] = useState<DocumentRow | null>(null);

  const boot = async () => {
    const { data } = await supabase.auth.getSession();
    const ok = !!data.session;
    setSession(ok);
    if (ok) setProfile(await ensureMyProfile());
    else setProfile(null);
    setLoading(false);
  };

  useEffect(() => {
    boot();
    const { data: sub } = supabase.auth.onAuthStateChange(async (_e, s) => {
      setSession(!!s);
      if (s) setProfile(await ensureMyProfile());
      else {
        setProfile(null);
        setScreen('home');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await clearDocumentCache();
    await supabase.auth.signOut();
    setSession(false);
    setScreen('home');
  };

  const openDoc = (id: string, doc?: DocumentRow) => {
    setDocId(id);
    setPreloaded(doc ?? null);
    setScreen('detail');
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#AD8438" />
        <Text style={styles.hint}>Bharosa</Text>
      </View>
    );
  }

  if (!session) {
    return (
      <>
        <StatusBar style="dark" />
        <LoginScreen onLoggedIn={boot} />
      </>
    );
  }

  const tabScreens: Screen[] = ['home', 'vault', 'family', 'meds', 'account'];
  const showTabs = tabScreens.includes(screen);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.body}>
        {screen === 'home' && (
          <HomeScreen
            profile={profile}
            onOpenVault={() => setScreen('vault')}
            onOpenAdd={() => setScreen('add')}
            onOpenMeds={() => setScreen('meds')}
            onOpenFamily={() => setScreen('family')}
            onOpenAccount={() => setScreen('account')}
            onOpenDocument={openDoc}
          />
        )}
        {screen === 'vault' && (
          <VaultScreen
            onOpenAdd={() => setScreen('add')}
            onOpenDocument={openDoc}
          />
        )}
        {screen === 'add' && (
          <AddDocumentScreen
            onBack={() => setScreen('vault')}
            onCreated={(id) => openDoc(id)}
          />
        )}
        {screen === 'family' && <FamilyScreen />}
        {screen === 'meds' && <MedicineScreen />}
        {screen === 'account' && <AccountScreen onSignOut={signOut} />}
        {screen === 'detail' && docId && (
          <DocumentDetailScreen
            documentId={docId}
            initialDoc={preloaded}
            onBack={() => {
              setDocId(null);
              setScreen('vault');
            }}
            onDeleted={() => {
              setDocId(null);
              setScreen('vault');
            }}
          />
        )}
      </View>
      {showTabs && (
        <TabBar
          active={screen as TabKey}
          onChange={(t) => setScreen(t)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F7F5' },
  body: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F7F7F5',
  },
  hint: { marginTop: 12, fontWeight: '700', color: '#152447', fontSize: 18 },
});
