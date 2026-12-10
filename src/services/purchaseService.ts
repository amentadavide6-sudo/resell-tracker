import { Platform } from 'react-native';
import Purchases, {
  CustomerInfo,
  LOG_LEVEL,
  PurchasesPackage,
} from 'react-native-purchases';
import { setProUser, isProUser } from './proManager';

/**
 * GOOGLE PLAY BILLING & REVENUECAT ARCHITECTURE
 * 
 * Target Product IDs on Google Play Console:
 * 1. 'reselltracker_pro' -> In-app Managed Product: 5,99 € Una Tantum (Lifetime)
 * 2. 'reselltracker_pro_monthly' -> Subscription Product: 1,99 € / month
 * 
 * Entitlement identifier configured on RevenueCat dashboard:
 * 'pro'
 */

// Official RevenueCat Google Public API Key for ResellTracker
export const REVENUECAT_GOOGLE_API_KEY = 'goog_QJXQUJHazInfFziDvjpXJlVEngz';

export const ENTITLEMENT_ID = 'pro';
export const SKU_PRO_LIFETIME = 'reselltracker_pro_lifetime';
export const SKU_PRO_MONTHLY = 'reselltracker_pro_monthly';

export type PurchasePlanId = 'lifetime' | 'monthly';

export interface PlanConfig {
  id: PurchasePlanId;
  sku: string;
  badge?: string;
  badgeColor?: string;
  title: string;
  price: string;
  originalPrice?: string;
  billingPeriod: string;
  description: string;
  savingsPercent?: string;
}

export const PLAN_CONFIGS: Record<PurchasePlanId, PlanConfig> = {
  lifetime: {
    id: 'lifetime',
    sku: SKU_PRO_LIFETIME,
    badge: 'PIÙ SCELTO • SCONTO LANCIO',
    badgeColor: '#F59E0B',
    title: 'Accesso a Vita (Fondatori)',
    price: '5,99 €',
    originalPrice: '12,99 €',
    billingPeriod: 'una tantum',
    description: 'Nessun rinnovo o abbonamento. Paghi 1 volta sola, tuo per sempre.',
    savingsPercent: '-55%',
  },
  monthly: {
    id: 'monthly',
    sku: SKU_PRO_MONTHLY,
    badge: 'FLESSIBILE',
    badgeColor: '#6366F1',
    title: 'Abbonamento Mensile',
    price: '1,99 €',
    billingPeriod: '/ mese',
    description: 'Massima libertà. Disdici in qualsiasi momento su Google Play.',
  },
};

let isIapInitialized = false;

/**
 * Safely verify if customer has active Pro entitlement regardless of exact identifier or casing.
 */
export function checkHasProEntitlement(customerInfo?: CustomerInfo | null): boolean {
  if (!customerInfo || !customerInfo.entitlements || !customerInfo.entitlements.active) {
    return false;
  }
  const active = customerInfo.entitlements.active;
  return (
    typeof active[ENTITLEMENT_ID] !== 'undefined' ||
    typeof active['pro'] !== 'undefined' ||
    typeof active['reselltracker_pro'] !== 'undefined' ||
    typeof active['ResellTracker Pro'] !== 'undefined' ||
    Object.keys(active).length > 0
  );
}

function isLiveKeyConfigured(): boolean {
  return (
    typeof REVENUECAT_GOOGLE_API_KEY === 'string' &&
    REVENUECAT_GOOGLE_API_KEY.startsWith('goog_') &&
    !REVENUECAT_GOOGLE_API_KEY.includes('placeholder')
  );
}

/**
 * Initialize Google Play Billing via RevenueCat.
 * Call this once when the application boots in App.tsx.
 */
export async function initIapConnection(): Promise<boolean> {
  if (isIapInitialized) return true;

  try {
    if (Platform.OS === 'android' && isLiveKeyConfigured()) {
      Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.INFO);
      await Purchases.configure({ apiKey: REVENUECAT_GOOGLE_API_KEY });

      // Automatically sync active subscription status
      Purchases.addCustomerInfoUpdateListener((customerInfo: CustomerInfo) => {
        const hasPro = checkHasProEntitlement(customerInfo);
        setProUser(hasPro);
      });

      // Check current customer info on boot and sync both active and expired states
      const info = await Purchases.getCustomerInfo();
      const hasPro = checkHasProEntitlement(info);
      setProUser(hasPro);
      isIapInitialized = true;
      return true;
    } else {
      console.log(
        '[In-App Billing] Running in developer test mode. Set your live REVENUECAT_GOOGLE_API_KEY in purchaseService.ts when ready for Google Play production.'
      );
      isIapInitialized = true;
      return true;
    }
  } catch (err) {
    console.warn('[In-App Billing] Initialization warning (offline or sandbox):', err);
    return false;
  }
}

/**
 * Fetches real localized prices from Google Play / RevenueCat (e.g. "$4.99", "£4.99", "9,99 €")
 * with automatic fallback to PLAN_CONFIGS when offline or in sandbox mode.
 */
export async function fetchLivePlanPrices(): Promise<{ lifetime: string; monthly: string }> {
  const fallback = {
    lifetime: PLAN_CONFIGS.lifetime.price,
    monthly: PLAN_CONFIGS.monthly.price,
  };

  try {
    if (Platform.OS === 'android' && isLiveKeyConfigured()) {
      const offerings = await Purchases.getOfferings();
      const current = offerings.current;
      if (!current) return fallback;

      const lifetimePkg =
        current.lifetime ||
        current.availablePackages.find(
          (p) =>
            p.identifier.toLowerCase().includes('lifetime') ||
            p.product.identifier === SKU_PRO_LIFETIME ||
            p.product.identifier === 'reselltracker_pro'
        );

      const monthlyPkg =
        current.monthly ||
        current.availablePackages.find(
          (p) =>
            p.identifier.toLowerCase().includes('monthly') ||
            p.product.identifier === SKU_PRO_MONTHLY
        );

      return {
        lifetime: lifetimePkg?.product?.priceString || fallback.lifetime,
        monthly: monthlyPkg?.product?.priceString || fallback.monthly,
      };
    }
  } catch {
    // Offline or not yet configured — use safe fallback
  }

  return fallback;
}

/**
 * Request real Google Play purchase for Lifetime or Monthly.
 */
export async function purchaseProProduct(planId: PurchasePlanId = 'lifetime'): Promise<boolean> {
  try {
    if (Platform.OS === 'android' && isLiveKeyConfigured()) {
      const offerings = await Purchases.getOfferings();
      let packageToBuy: PurchasesPackage | null = null;

      if (offerings.current) {
        if (planId === 'lifetime') {
          packageToBuy =
            offerings.current.lifetime ||
            offerings.current.availablePackages.find(
              (p) =>
                p.identifier.toLowerCase().includes('lifetime') ||
                p.product.identifier === SKU_PRO_LIFETIME ||
                p.product.identifier === 'reselltracker_pro'
            ) ||
            null;
        } else {
          packageToBuy =
            offerings.current.monthly ||
            offerings.current.availablePackages.find(
              (p) =>
                p.identifier.toLowerCase().includes('monthly') ||
                p.product.identifier === SKU_PRO_MONTHLY
            ) ||
            null;
        }
      }

      if (packageToBuy) {
        const { customerInfo } = await Purchases.purchasePackage(packageToBuy);
        const isEntitled = checkHasProEntitlement(customerInfo);
        if (isEntitled) {
          setProUser(true);
          return true;
        }
        return false;
      } else {
        // Fallback: try direct product purchase
        const products = await Purchases.getProducts(
          [planId === 'lifetime' ? SKU_PRO_LIFETIME : SKU_PRO_MONTHLY]
        );
        if (products.length > 0) {
          const { customerInfo } = await Purchases.purchaseStoreProduct(products[0]);
          const isEntitled = checkHasProEntitlement(customerInfo);
          if (isEntitled) {
            setProUser(true);
            return true;
          }
        }
        return false;
      }
    } else {
      // Developer / Sandbox test mode
      console.log(`[In-App Billing] Simulated purchase completed for plan: ${planId}`);
      setProUser(true);
      return true;
    }
  } catch (err: any) {
    if (err.userCancelled) {
      console.log('[In-App Billing] User cancelled Google Play purchase sheet.');
      return false;
    }
    console.error('[In-App Billing] Purchase error:', err);
    throw err;
  }
}

/**
 * Restore previous purchases from Google Play.
 * Standard requirement for Google Play Store approval.
 */
export async function restoreProPurchases(): Promise<boolean> {
  try {
    if (Platform.OS === 'android' && isLiveKeyConfigured()) {
      const customerInfo = await Purchases.restorePurchases();
      const isEntitled = checkHasProEntitlement(customerInfo);
      if (isEntitled) {
        setProUser(true);
        return true;
      }
      return false;
    } else {
      // Developer / Sandbox test mode
      return isProUser();
    }
  } catch (err) {
    console.error('[In-App Billing] Error restoring purchases:', err);
    return false;
  }
}
