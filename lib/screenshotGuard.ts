import { Platform } from 'react-native';

/** Best-effort screenshot block (Android FLAG_SECURE). No-op if module missing. */
export async function enableScreenshotGuard(enabled: boolean) {
  try {
    const ScreenCapture = require('expo-screen-capture');
    if (enabled) {
      await ScreenCapture.preventScreenCaptureAsync?.();
    } else {
      await ScreenCapture.allowScreenCaptureAsync?.();
    }
  } catch (e) {
    console.log('screenshot guard unavailable', e);
  }
}
