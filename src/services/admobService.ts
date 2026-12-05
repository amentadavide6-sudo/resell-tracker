import { ADMOB_CONFIG } from '../constants/admob';

type GoogleMobileAdsModule = typeof import('react-native-google-mobile-ads');

let cachedModule: GoogleMobileAdsModule | null | undefined;
let initialized = false;
let initPromise: Promise<boolean> | null = null;

/**
 * Lazily loads react-native-google-mobile-ads inside try/catch so missing native
 * bindings or unexpected runtime errors can never crash the app at boot.
 */
export function getGoogleMobileAdsModule(): GoogleMobileAdsModule | null {
  if (cachedModule !== undefined) {
    return cachedModule;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    cachedModule = require('react-native-google-mobile-ads') as GoogleMobileAdsModule;
  } catch (err) {
    console.warn('[AdMob] Native module unavailable:', err);
    cachedModule = null;
  }
  return cachedModule;
}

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
      const gma = getGoogleMobileAdsModule();
      if (!gma || typeof gma.default !== 'function') {
        return false;
      }

      try {
        if (gma.AdsConsent) {
          await gma.AdsConsent.requestInfoUpdate();
          await gma.AdsConsent.loadAndShowConsentFormIfRequired();
        }
      } catch {
        // Consent form may be unavailable offline or before UMP is configured in AdMob;
        // proceed with SDK initialization so default/non-personalized serving still works.
      }

      await gma.default().initialize();
      initialized = true;
      return true;
    } catch (err) {
      console.warn('[AdMob] Initialization failed safely:', err);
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
