import {
  BRAND_DATABASE,
  CATEGORY_BASE_EUR,
  CONDITION_MULTIPLIER,
  findBrandProfile,
  findKeywordBooster,
  ItemCategoryId,
  ItemConditionId,
  SellSpeed,
} from '../data/brandDatabase';
import { calculateResellProfit, calculateRequiredSellingPrice } from './feeCalculator';
import { getDatabase } from './db';
import { isProUser } from './proManager';
import { PlatformId } from '../types';
import { SupportedLanguage } from '../i18n/types';

export type DealVerdict = 'buy' | 'negotiate' | 'pass';

export interface DealScanInput {
  brandQuery: string;
  modelDetail?: string;
  category: ItemCategoryId;
  condition: ItemConditionId;
  purchaseCost: number;
  platformId: PlatformId;
  size?: string;
  color?: string;
  customResalePrice?: number;
  currencyCode?: string;
}

export interface DealEvaluation {
  matchedBrandName: string | null;
  brandTier: string;
  boosterLabel: string | null;
  quickSalePrice: number;
  recommendedPrice: number;
  highPrice: number;
  netProfit: number;
  marginPercent: number;
  roiPercent: number;
  isOwnClosetItem: boolean;
  platformFee: number;
  maxBuyPrice: number;
  score: number;
  verdict: DealVerdict;
  sellSpeed: SellSpeed;
}

export interface GeneratedListingVariant {
  id: 'vinted' | 'ebay' | 'hype';
  title: string;
  description: string;
  hashtags: string;
}

export interface LiveCompLink {
  id: 'ebay_sold' | 'vinted' | 'depop' | 'google';
  label: string;
  url: string;
  color: string;
}

export interface DealHistoryEntry {
  id: string;
  brandQuery: string;
  modelDetail?: string;
  category: ItemCategoryId;
  condition: ItemConditionId;
  purchaseCost: number;
  recommendedPrice: number;
  netProfit: number;
  score: number;
  verdict: DealVerdict;
  platformId: PlatformId;
  timestamp: number;
}

export const FREE_DAILY_SCAN_LIMIT = 3;

const CURRENCY_FX_FROM_EUR: Record<string, number> = {
  EUR: 1.0,
  USD: 1.08,
  GBP: 0.85,
};

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function getDailyScanCount(): number {
  try {
    const db = getDatabase();
    const row = db.getFirstSync<{ value: string }>(
      'SELECT value FROM user_settings WHERE key = ?',
      [`deal_scans_${getTodayKey()}`]
    );
    return row ? parseInt(row.value, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

export function incrementDailyScanCount(): number {
  try {
    const db = getDatabase();
    const next = getDailyScanCount() + 1;
    db.runSync(
      `INSERT OR REPLACE INTO user_settings (key, value) VALUES (?, ?)`,
      [`deal_scans_${getTodayKey()}`, String(next)]
    );
    return next;
  } catch {
    return 1;
  }
}

export function getRemainingFreeScans(): number {
  if (isProUser()) return 999;
  return Math.max(0, FREE_DAILY_SCAN_LIMIT - getDailyScanCount());
}

export function canRunDealScan(): boolean {
  if (isProUser()) return true;
  return getDailyScanCount() < FREE_DAILY_SCAN_LIMIT;
}

export function getRecentDealHistory(): DealHistoryEntry[] {
  try {
    const db = getDatabase();
    const row = db.getFirstSync<{ value: string }>(
      'SELECT value FROM user_settings WHERE key = ?',
      ['deal_scan_history']
    );
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDealToHistory(entry: Omit<DealHistoryEntry, 'id' | 'timestamp'>): DealHistoryEntry[] {
  try {
    const existing = getRecentDealHistory();
    const newItem: DealHistoryEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
    };
    // Deduplicate consecutive identical brand+category+cost entries
    const filtered = existing.filter(
      (e) =>
        !(
          e.brandQuery.toLowerCase() === entry.brandQuery.toLowerCase() &&
          e.category === entry.category &&
          Math.abs(e.purchaseCost - entry.purchaseCost) < 0.01
        )
    );
    const updated = [newItem, ...filtered].slice(0, 8);
    const db = getDatabase();
    db.runSync(
      `INSERT OR REPLACE INTO user_settings (key, value) VALUES (?, ?)`,
      ['deal_scan_history', JSON.stringify(updated)]
    );
    return updated;
  } catch {
    return [];
  }
}

/**
 * Evaluates a sourcing deal using brand market multipliers, category-specific weights,
 * iconic model/material boosters, localized currency conversion, and ResellTracker's
 * real marketplace fee engine.
 */
export function evaluateDeal(input: DealScanInput): DealEvaluation {
  const safeCost = Number.isFinite(input.purchaseCost) && input.purchaseCost > 0 ? input.purchaseCost : 0;
  const isOwnClosetItem = safeCost === 0;

  const profile = findBrandProfile(input.brandQuery);
  const booster = findKeywordBooster(input.brandQuery, input.modelDetail);

  const fx = CURRENCY_FX_FROM_EUR[(input.currencyCode || 'EUR').toUpperCase()] || 1.0;
  const baseEur = CATEGORY_BASE_EUR[input.category] || 28;
  const brandMult = profile ? profile.multiplier : 1.15;
  const categoryBoost = profile?.categoryBoost?.[input.category] || 1.0;
  const keywordMult = booster ? booster.multiplier : 1.0;
  const condMult = CONDITION_MULTIPLIER[input.condition] || 1.0;

  const estimatedMid = Math.max(8, Math.round(baseEur * brandMult * categoryBoost * keywordMult * condMult * fx));
  const recommendedPrice =
    input.customResalePrice && Number.isFinite(input.customResalePrice) && input.customResalePrice > 0
      ? Math.round(input.customResalePrice * 100) / 100
      : estimatedMid;

  const quickSalePrice = Math.max(5, Math.round(recommendedPrice * 0.82));
  const highPrice = Math.round(recommendedPrice * 1.24);

  const feeResult = calculateResellProfit({
    platformId: input.platformId,
    sellingPrice: recommendedPrice,
    purchaseCost: safeCost,
    sellerShippingCost: 0,
    packagingCost: 0.5,
  });

  // Compute recommended maximum buy price to achieve >= 40% net margin on recommendedPrice
  const targetProfit = recommendedPrice * 0.4;
  const feesAtRecommended = feeResult.totalSellerFees + 0.5;
  const maxBuyPrice = Math.max(1, Math.floor(recommendedPrice - feesAtRecommended - targetProfit));

  const sellSpeed: SellSpeed =
    booster?.speedUpgrade || (profile ? profile.sellSpeed : 'medium');

  const safeRoi = Number.isFinite(feeResult.roiPercent) ? feeResult.roiPercent : 0;
  const safeMargin = Number.isFinite(feeResult.marginPercent) ? feeResult.marginPercent : 0;

  // Score calculation (0 - 99): weighs net profit, ROI (or margin for closet items), and sell speed
  const speedBonus = sellSpeed === 'fast' ? 14 : sellSpeed === 'slow' ? -8 : 6;
  const marginScore = Math.min(35, Math.max(0, (safeMargin / 65) * 35));
  const roiScore = isOwnClosetItem
    ? 28
    : Math.min(30, Math.max(0, (safeRoi / 220) * 30));
  const profitScore = Math.min(25, Math.max(0, (feeResult.netProfit / (35 * fx)) * 25));

  const rawScore =
    feeResult.netProfit <= 0
      ? Math.max(5, Math.round(15 + feeResult.netProfit))
      : Math.round(marginScore + roiScore + profitScore + speedBonus);
  const score = Math.min(99, Math.max(5, rawScore));

  let verdict: DealVerdict = 'pass';
  if (isOwnClosetItem && feeResult.netProfit >= 8 * fx) {
    verdict = 'buy';
  } else if (feeResult.netProfit >= 11 * fx && safeMargin >= 36 && score >= 66) {
    verdict = 'buy';
  } else if (feeResult.netProfit >= 5 * fx && safeMargin >= 18 && score >= 40) {
    verdict = 'negotiate';
  }

  return {
    matchedBrandName: profile ? profile.name : null,
    brandTier: profile ? profile.tier : 'classic',
    boosterLabel: booster ? booster.label : null,
    quickSalePrice,
    recommendedPrice,
    highPrice,
    netProfit: feeResult.netProfit,
    marginPercent: safeMargin,
    roiPercent: safeRoi,
    isOwnClosetItem,
    platformFee: feeResult.totalSellerFees,
    maxBuyPrice,
    score,
    verdict,
    sellSpeed,
  };
}

/**
 * Generates 1-tap official regional marketplace search URLs so resellers
 * verify real sold comps in their own local market (IT/UK/US/ES/FR/DE).
 */
export function getLiveCompLinks(
  brandQuery: string,
  modelDetail: string | undefined,
  categoryLabel: string,
  lang: SupportedLanguage = 'en',
  currencyCode: string = 'EUR'
): LiveCompLink[] {
  const rawQuery = [brandQuery.trim(), (modelDetail || '').trim(), categoryLabel.trim()]
    .filter(Boolean)
    .join(' ');
  const encoded = encodeURIComponent(rawQuery || 'vintage jacket');

  const isUK = currencyCode.toUpperCase() === 'GBP';
  const ebayDomain =
    isUK
      ? 'www.ebay.co.uk'
      : lang === 'it'
      ? 'www.ebay.it'
      : lang === 'es'
      ? 'www.ebay.es'
      : lang === 'fr'
      ? 'www.ebay.fr'
      : lang === 'de'
      ? 'www.ebay.de'
      : 'www.ebay.com';

  const vintedDomain =
    isUK
      ? 'www.vinted.co.uk'
      : lang === 'it'
      ? 'www.vinted.it'
      : lang === 'es'
      ? 'www.vinted.es'
      : lang === 'fr'
      ? 'www.vinted.fr'
      : lang === 'de'
      ? 'www.vinted.de'
      : 'www.vinted.com';

  return [
    {
      id: 'ebay_sold',
      label: 'eBay Sold',
      url: `https://${ebayDomain}/sch/i.html?_nkw=${encoded}&LH_Complete=1&LH_Sold=1`,
      color: '#E53238',
    },
    {
      id: 'vinted',
      label: 'Vinted',
      url: `https://${vintedDomain}/catalog?search_text=${encoded}`,
      color: '#09B1BA',
    },
    {
      id: 'depop',
      label: 'Depop',
      url: `https://www.depop.com/search/?q=${encoded}`,
      color: '#FF2300',
    },
    {
      id: 'google',
      label: 'Google',
      url: `https://www.google.com/search?tbm=shop&q=${encoded}`,
      color: '#4285F4',
    },
  ];
}

const CATEGORY_LABELS: Record<SupportedLanguage, Record<ItemCategoryId, string>> = {
  it: {
    jacket: 'Giacca',
    hoodie: 'Felpa',
    sneakers: 'Sneakers',
    jeans: 'Jeans',
    bag: 'Borsa',
    tshirt: 'T-Shirt',
    knitwear: 'Maglione',
    accessory: 'Accessorio',
    tech: 'Tech / Collezionismo',
    books: 'Libro / Media',
  },
  en: {
    jacket: 'Jacket',
    hoodie: 'Hoodie',
    sneakers: 'Sneakers',
    jeans: 'Jeans',
    bag: 'Bag',
    tshirt: 'T-Shirt',
    knitwear: 'Sweater',
    accessory: 'Accessory',
    tech: 'Tech / Collectible',
    books: 'Book / Media',
  },
  es: {
    jacket: 'Chaqueta',
    hoodie: 'Sudadera',
    sneakers: 'Zapatillas',
    jeans: 'Vaqueros',
    bag: 'Bolso',
    tshirt: 'Camiseta',
    knitwear: 'Jersey',
    accessory: 'Accesorio',
    tech: 'Tech / Colección',
    books: 'Libro / Media',
  },
  fr: {
    jacket: 'Veste',
    hoodie: 'Sweat',
    sneakers: 'Baskets',
    jeans: 'Jean',
    bag: 'Sac',
    tshirt: 'T-Shirt',
    knitwear: 'Pull',
    accessory: 'Accessoire',
    tech: 'Tech / Collection',
    books: 'Livre / Média',
  },
  de: {
    jacket: 'Jacke',
    hoodie: 'Hoodie',
    sneakers: 'Sneaker',
    jeans: 'Jeans',
    bag: 'Tasche',
    tshirt: 'T-Shirt',
    knitwear: 'Pullover',
    accessory: 'Accessoire',
    tech: 'Tech / Sammlerstück',
    books: 'Buch / Medien',
  },
};

const CONDITION_LABELS: Record<SupportedLanguage, Record<ItemConditionId, string>> = {
  it: {
    nwt: 'Nuovo con cartellino',
    like_new: 'Come nuovo',
    good: 'Ottime condizioni',
    vintage: 'Vintage autentico',
  },
  en: {
    nwt: 'Brand new with tags (NWT)',
    like_new: 'Like new condition',
    good: 'Great pre-owned condition',
    vintage: 'Authentic vintage condition',
  },
  es: {
    nwt: 'Nuevo con etiqueta',
    like_new: 'Como nuevo',
    good: 'Muy buen estado',
    vintage: 'Vintage auténtico',
  },
  fr: {
    nwt: 'Neuf avec étiquette',
    like_new: 'Comme neuf',
    good: 'Très bon état',
    vintage: 'Vintage authentique',
  },
  de: {
    nwt: 'Neu mit Etikett',
    like_new: 'Wie neu',
    good: 'Sehr guter Zustand',
    vintage: 'Authentisch Vintage',
  },
};

/**
 * Generates 3 ready-to-paste SEO listing styles localized in IT/EN/ES/FR/DE.
 */
export function generateSmartListings(
  input: DealScanInput,
  evaluation: DealEvaluation,
  lang: SupportedLanguage
): GeneratedListingVariant[] {
  const brand = input.brandQuery.trim() || evaluation.matchedBrandName || 'Vintage';
  const model = (input.modelDetail || '').trim();
  const cat = CATEGORY_LABELS[lang][input.category];
  const cond = CONDITION_LABELS[lang][input.condition];
  const size = (input.size || '').trim();
  const color = (input.color || '').trim();

  const profile = findBrandProfile(brand) || BRAND_DATABASE[0];
  const baseTags = [
    brand.toLowerCase().replace(/[^a-z0-9]/g, ''),
    cat.toLowerCase().replace(/[^a-z0-9]/g, ''),
    ...(profile ? profile.tags : []),
    input.condition === 'vintage' ? 'vintage' : 'secondhand',
    'resell',
  ];
  const uniqueTags = Array.from(new Set(baseTags.filter(Boolean))).slice(0, 8);
  const hashtags = uniqueTags.map((t) => `#${t}`).join(' ');

  const coreTitle = [brand, model, cat, color, size ? `${size}` : ''].filter(Boolean).join(' ');
  const seoTitle = `${[brand, model, cat, color, size, input.condition === 'vintage' ? 'Vintage' : 'Original']
    .filter(Boolean)
    .join(' ')}`.slice(0, 80);

  if (lang === 'it') {
    return [
      {
        id: 'vinted',
        title: coreTitle,
        description:
          `${brand}${model ? ` ${model}` : ''} — ${cat} in ${cond.toLowerCase()}.\n\n` +
          `• Brand: ${brand}\n` +
          (size ? `• Taglia: ${size}\n` : '') +
          (color ? `• Colore: ${color}\n` : '') +
          `• Condizioni: ${cond}\n\n` +
          `📦 Spedizione rapida entro 24/48h con imballo curato.\n💬 Scrivimi pure per misure esatte o offerte in bundle!`,
        hashtags,
      },
      {
        id: 'ebay',
        title: seoTitle,
        description:
          `PRODOTTO ORIGINALE: ${brand}${model ? ` ${model}` : ''} (${cat})\n` +
          `Condizioni: ${cond}${size ? ` | Taglia: ${size}` : ''}${color ? ` | Colore: ${color}` : ''}.\n\n` +
          `Articolo controllato e pronto per la spedizione tracciata. Foto reali dell'articolo che riceverai. ` +
          `Contattami per qualsiasi domanda prima dell'acquisto.`,
        hashtags,
      },
      {
        id: 'hype',
        title: `✨ ${brand}${model ? ` ${model}` : ''} ${cat} ${input.condition === 'vintage' ? 'Vintage' : 'Archive'}`,
        description:
          `Pezzo super ricercato firmato ${brand}${model ? ` (${model})` : ''} — difficile da trovare in queste condizioni (${cond.toLowerCase()})!\n` +
          `${size ? `Taglia ${size}. ` : ''}${color ? `Colorazione ${color} facilissima da abbinare.\n` : '\n'}` +
          `Perfetto per completare un fit pulito. Spedisco in giornata/24h ⚡`,
        hashtags,
      },
    ];
  }

  if (lang === 'es') {
    return [
      {
        id: 'vinted',
        title: coreTitle,
        description:
          `${brand}${model ? ` ${model}` : ''} — ${cat} en estado: ${cond.toLowerCase()}.\n\n` +
          `• Marca: ${brand}\n` +
          (size ? `• Talla: ${size}\n` : '') +
          (color ? `• Color: ${color}\n` : '') +
          `• Estado: ${cond}\n\n` +
          `📦 Envío rápido en 24/48h bien empaquetado.\n💬 ¡Escríbeme para medidas exactas o descuentos por lote!`,
        hashtags,
      },
      {
        id: 'ebay',
        title: seoTitle,
        description:
          `ARTÍCULO ORIGINAL: ${brand}${model ? ` ${model}` : ''} (${cat})\n` +
          `Estado: ${cond}${size ? ` | Talla: ${size}` : ''}${color ? ` | Color: ${color}` : ''}.\n\n` +
          `Revisado y listo para envío con seguimiento. Fotos reales del producto exacto que recibirás.`,
        hashtags,
      },
      {
        id: 'hype',
        title: `✨ ${brand}${model ? ` ${model}` : ''} ${cat} ${input.condition === 'vintage' ? 'Vintage' : 'Archive'}`,
        description:
          `Pieza muy buscada de ${brand}${model ? ` (${model})` : ''} en estado ${cond.toLowerCase()}.\n` +
          `${size ? `Talla ${size}. ` : ''}Envío rápido en 24h ⚡ ¡No lo dejes escapar!`,
        hashtags,
      },
    ];
  }

  if (lang === 'fr') {
    return [
      {
        id: 'vinted',
        title: coreTitle,
        description:
          `${brand}${model ? ` ${model}` : ''} — ${cat} (${cond.toLowerCase()}).\n\n` +
          `• Marque : ${brand}\n` +
          (size ? `• Taille : ${size}\n` : '') +
          (color ? `• Couleur : ${color}\n` : '') +
          `• État : ${cond}\n\n` +
          `📦 Envoi rapide et soigné sous 24/48h.\n💬 N'hésitez pas pour les mesures ou un lot !`,
        hashtags,
      },
      {
        id: 'ebay',
        title: seoTitle,
        description:
          `ARTICLE AUTHENTIQUE : ${brand}${model ? ` ${model}` : ''} (${cat})\n` +
          `État : ${cond}${size ? ` | Taille : ${size}` : ''}${color ? ` | Couleur : ${color}` : ''}.\n\n` +
          `Vérifié et prêt pour un envoi suivi rapide. Photos réelles de l'article.`,
        hashtags,
      },
      {
        id: 'hype',
        title: `✨ ${brand}${model ? ` ${model}` : ''} ${cat} ${input.condition === 'vintage' ? 'Vintage' : 'Archive'}`,
        description:
          `Pièce très recherchée signée ${brand}${model ? ` (${model})` : ''} — ${cond.toLowerCase()} !\n` +
          `${size ? `Taille ${size}. ` : ''}Expédition express sous 24h ⚡`,
        hashtags,
      },
    ];
  }

  if (lang === 'de') {
    return [
      {
        id: 'vinted',
        title: coreTitle,
        description:
          `${brand}${model ? ` ${model}` : ''} — ${cat} (${cond}).\n\n` +
          `• Marke: ${brand}\n` +
          (size ? `• Größe: ${size}\n` : '') +
          (color ? `• Farbe: ${color}\n` : '') +
          `• Zustand: ${cond}\n\n` +
          `📦 Schneller, sicherer Versand innerhalb von 24/48h.\n💬 Bei Fragen zu Maßen oder Paketpreisen einfach schreiben!`,
        hashtags,
      },
      {
        id: 'ebay',
        title: seoTitle,
        description:
          `ORIGINALARTIKEL: ${brand}${model ? ` ${model}` : ''} (${cat})\n` +
          `Zustand: ${cond}${size ? ` | Größe: ${size}` : ''}${color ? ` | Farbe: ${color}` : ''}.\n\n` +
          `Geprüft und versandbereit mit Sendungsverfolgung. Originalfotos des Artikels.`,
        hashtags,
      },
      {
        id: 'hype',
        title: `✨ ${brand}${model ? ` ${model}` : ''} ${cat} ${input.condition === 'vintage' ? 'Vintage' : 'Archive'}`,
        description:
          `Gefragtes Piece von ${brand}${model ? ` (${model})` : ''} in ${cond.toLowerCase()}!\n` +
          `${size ? `Größe ${size}. ` : ''}Blitzversand innerhalb 24h ⚡`,
        hashtags,
      },
    ];
  }

  return [
    {
      id: 'vinted',
      title: coreTitle,
      description:
        `${brand}${model ? ` ${model}` : ''} — ${cat} in ${cond.toLowerCase()}.\n\n` +
        `• Brand: ${brand}\n` +
        (size ? `• Size: ${size}\n` : '') +
        (color ? `• Color: ${color}\n` : '') +
        `• Condition: ${cond}\n\n` +
        `📦 Fast 24/48h shipping with careful packaging.\n💬 Message me for exact measurements or bundle deals!`,
      hashtags,
    },
    {
      id: 'ebay',
      title: seoTitle,
      description:
        `AUTHENTIC ITEM: ${brand}${model ? ` ${model}` : ''} (${cat})\n` +
        `Condition: ${cond}${size ? ` | Size: ${size}` : ''}${color ? ` | Color: ${color}` : ''}.\n\n` +
        `Inspected and ready for tracked shipping. Real photos of the exact item you will receive. Feel free to ask any questions before purchasing.`,
      hashtags,
    },
    {
      id: 'hype',
      title: `✨ ${brand}${model ? ` ${model}` : ''} ${cat} ${input.condition === 'vintage' ? 'Vintage' : 'Archive'}`,
      description:
        `Highly sought-after ${brand}${model ? ` ${model}` : ''} piece in ${cond.toLowerCase()}!\n` +
        `${size ? `Size ${size}. ` : ''}${color ? `Clean ${color} colorway.\n` : '\n'}` +
        `Ships fast within 24h ⚡ Grab it before it's gone!`,
      hashtags,
    },
  ];
}

export function getTargetPriceForProfit(platformId: PlatformId, purchaseCost: number, desiredProfit: number): number {
  return calculateRequiredSellingPrice({
    platformId,
    desiredNetProfit: desiredProfit,
    purchaseCost,
    sellerShippingCost: 0,
    packagingCost: 0.5,
  });
}
