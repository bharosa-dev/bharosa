/**
 * Biometric app lock (fingerprint / Face ID).
 * Install: npx expo install expo-local-authentication expo-secure-store
 */
import { Platform } from 'react-native';

export async function canUseBiometric(): Promise<boolean> {
  try {
    const LocalAuth = require('expo-local-authentication');
    const has = await LocalAuth.hasHardwareAsync();
    const enrolled = await LocalAuth.isEnrolledAsync();
    return !!(has && enrolled);
  } catch {
    return false;
  }
}

export async function promptBiometric(reason = 'Unlock Bharosa'): Promise<boolean> {
  try {
    const LocalAuth = require('expo-local-authentication');
    const res = await LocalAuth.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Use password',
      disableDeviceFallback: false,
    });
    return !!res.success;
  } catch {
    return false;
  }
}

export async function setBiometricEnabled(enabled: boolean) {
  try {
    const SecureStore = require('expo-secure-store');
    await SecureStore.setItemAsync('bharosa_biometric', enabled ? '1' : '0');
  } catch {}
}

export async function isBiometricEnabled(): Promise<boolean> {
  try {
    const SecureStore = require('expo-secure-store');
    return (await SecureStore.getItemAsync('bharosa_biometric')) === '1';
  } catch {
    return false;
  }
}
