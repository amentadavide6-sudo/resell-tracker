import { CalculationInput, CalculationResult, PlatformConfig } from '../types';
import { getPlatformById } from './customPlatformManager';
import { getActiveCurrencySymbol } from './fiscalManager';

export function calculateResellProfit(input: CalculationInput): CalculationResult {
  const {
    sellingPrice = 0,
    purchaseCost = 0,
    sellerShippingCost = 0,
    packagingCost = 0,
    platformId,
    customSellerFeePercent,
    customSellerFixedFee,
  } = input;

  const platform: PlatformConfig = getPlatformById(platformId);

  // Determine seller fee percentages (allows overriding defaults on any platform)
  const sellerFeePercent =
    customSellerFeePercent !== undefined
      ? customSellerFeePercent
      : platform.sellerFeePercent;

  const sellerFixedFee =
    customSellerFixedFee !== undefined
      ? customSellerFixedFee
      : platform.sellerFixedFee;

  // Calculate platform seller fee
  const sellerPlatformFee =
    sellingPrice > 0 ? (sellingPrice * (sellerFeePercent / 100)) + sellerFixedFee : 0;

  // Payment processing fee (if applicable, e.g. Depop/Stripe)
  const paymentFee =
    sellingPrice > 0 && platform.paymentProcessingPercent > 0
      ? (sellingPrice * (platform.paymentProcessingPercent / 100)) + platform.paymentProcessingFixed
      : 0;

  const totalSellerFees = Math.max(0, sellerPlatformFee + paymentFee);

  // Buyer fee
  const buyerProtectionFee =
    sellingPrice > 0 && platform.buyerProtectionPercent > 0
      ? (sellingPrice * (platform.buyerProtectionPercent / 100)) + platform.buyerProtectionFixed
      : 0;

  const buyerTotalEstimated = sellingPrice + buyerProtectionFee;

  // Direct costs paid by seller
  const directCosts = purchaseCost + sellerShippingCost + packagingCost;

  // Net amount the seller actually receives in their pocket
  const netReceivedFromPlatform = sellingPrice - totalSellerFees;
  const netProfit = netReceivedFromPlatform - directCosts;

  // Total costs overall
  const totalCosts = directCosts + totalSellerFees;

  // Profit margin: Net Profit / Selling Price
  const marginPercent =
    sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;

  // Return on Investment (ROI): Net Profit / directCosts
  let roiPercent = 0;
  if (directCosts > 0) {
    roiPercent = (netProfit / directCosts) * 100;
  } else if (sellingPrice > 0 && netProfit > 0) {
    roiPercent = 100; // Found for 0€
  }

  return {
    sellingPrice: roundCurrency(sellingPrice),
    purchaseCost: roundCurrency(purchaseCost),
    sellerShippingCost: roundCurrency(sellerShippingCost),
    packagingCost: roundCurrency(packagingCost),
    sellerPlatformFee: roundCurrency(sellerPlatformFee),
    paymentFee: roundCurrency(paymentFee),
    totalSellerFees: roundCurrency(totalSellerFees),
    buyerProtectionFee: roundCurrency(buyerProtectionFee),
    buyerTotalEstimated: roundCurrency(buyerTotalEstimated),
    totalCosts: roundCurrency(totalCosts),
    netProfit: roundCurrency(netProfit),
    marginPercent: Math.round(marginPercent * 10) / 10,
    roiPercent: Math.round(roiPercent * 10) / 10,
  };
}

export function roundCurrency(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Reverse calculator: given a desired net profit and costs, computes the required
 * listing/selling price on the selected platform (including platform & payment fees).
 */
export function calculateRequiredSellingPrice(params: {
  desiredNetProfit: number;
  purchaseCost: number;
  sellerShippingCost: number;
  packagingCost: number;
  platformId: CalculationInput['platformId'];
  customSellerFeePercent?: number;
  customSellerFixedFee?: number;
}): number {
  const {
    desiredNetProfit = 0,
    purchaseCost = 0,
    sellerShippingCost = 0,
    packagingCost = 0,
    platformId,
    customSellerFeePercent,
    customSellerFixedFee,
  } = params;

  const platform: PlatformConfig = getPlatformById(platformId);
  const sellerFeePercent =
    customSellerFeePercent !== undefined ? customSellerFeePercent : platform.sellerFeePercent;
  const sellerFixedFee =
    customSellerFixedFee !== undefined ? customSellerFixedFee : platform.sellerFixedFee;

  const paymentPct = platform.paymentProcessingPercent > 0 ? platform.paymentProcessingPercent : 0;
  const paymentFixed = platform.paymentProcessingPercent > 0 ? platform.paymentProcessingFixed : 0;

  const totalPctRate = (sellerFeePercent + paymentPct) / 100;
  const totalFixedFees = sellerFixedFee + paymentFixed;
  const directCosts = purchaseCost + sellerShippingCost + packagingCost;

  const numerator = desiredNetProfit + directCosts + totalFixedFees;
  if (numerator <= 0) return 0;

  const denominator = Math.max(0.05, 1 - totalPctRate);
  return roundCurrency(numerator / denominator);
}

export function formatCurrency(val: number, customSymbol?: string): string {
  const safeVal = typeof val === 'number' && !isNaN(val) ? val : 0;
  const symbol = customSymbol || getActiveCurrencySymbol();

  if (symbol === '$') {
    return `$${safeVal.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (symbol === '£') {
    return `£${safeVal.toLocaleString('en-GB', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  return `${safeVal.toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

/**
 * Backwards-compatible alias for formatCurrency
 */
export function formatEuro(val: number): string {
  return formatCurrency(val);
}
