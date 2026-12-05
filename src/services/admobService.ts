import mobileAds, { AdsConsent } from 'react-native-google-mobile-ads';
import { ADMOB_CONFIG } from '../constants/admob';

let initialized = false;
let initPromise: Promise<boolean> | null = null;

/**
 * Gathers GDPR/UMP consent (when required) and initializes the Google Mobile Ads SDK.
 * Safe to call multiple times; returns whether the SDK initialized successfully.
 */
export async function initAdMob(): Promise<boolean> {
  if (initialized) {
    return true;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      try {
        await AdsConsent.requestInfoUpdate();
        await AdsConsent.loadAndShowConsentFormIfRequired();
      } catch {
        // Consent form may be unavailable offline or before UMP is configured in AdMob;
        // proceed with SDK initialization so non-personalized / default serving still works.
      }

      await mobileAds().initialize();
      initialized = true;
      return true;
    } catch {
      return false;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export function isAdMobReady(): boolean {
  return initialized;
}

export function getBannerAdUnitId(): string {
  return __DEV__ ? ADMOB_CONFIG.testBannerId : ADMOB_CONFIG.bannerAdUnitId;
}
