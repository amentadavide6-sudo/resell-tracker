export type ItemCategoryId =
  | 'jacket'
  | 'hoodie'
  | 'sneakers'
  | 'jeans'
  | 'bag'
  | 'tshirt'
  | 'knitwear'
  | 'accessory'
  | 'tech'
  | 'books';

export type ItemConditionId = 'nwt' | 'like_new' | 'good' | 'vintage';

export type SellSpeed = 'fast' | 'medium' | 'slow';

export type BrandTier =
  | 'luxury'
  | 'hype'
  | 'outdoor'
  | 'workwear'
  | 'streetwear'
  | 'classic'
  | 'sport'
  | 'fast_premium'
  | 'tech';

export interface BrandProfile {
  name: string;
  tier: BrandTier;
  /** Price multiplier relative to category base resale value */
  multiplier: number;
  sellSpeed: SellSpeed;
  tags: string[];
  /** Optional category-specific multiplier tweaks for realistic pricing */
  categoryBoost?: Partial<Record<ItemCategoryId, number>>;
}

export interface KeywordBooster {
  keywords: string[];
  multiplier: number;
  label: string;
  speedUpgrade?: SellSpeed;
}

/**
 * Baseline average second-hand resale values in EUR for a mid-tier classic brand
 * in "good" condition. Multiplied by brand multiplier, category boost, keyword boost,
 * condition factor, and localized currency FX rate.
 */
export const CATEGORY_BASE_EUR: Record<ItemCategoryId, number> = {
  jacket: 44,
  hoodie: 27,
  sneakers: 46,
  jeans: 26,
  bag: 38,
  tshirt: 15,
  knitwear: 25,
  accessory: 18,
  tech: 58,
  books: 14,
};

export const CONDITION_MULTIPLIER: Record<ItemConditionId, number> = {
  nwt: 1.38,
  like_new: 1.16,
  good: 1.0,
  vintage: 1.08,
};

/**
 * Iconic model / material keywords that significantly increase resale value
 * when present in brandQuery or modelDetail.
 */
export const KEYWORD_BOOSTERS: KeywordBooster[] = [
  { keywords: ['detroit', 'active jacket', 'chore', 'santa fe', 'michigan'], multiplier: 1.45, label: 'Workwear Icon', speedUpgrade: 'fast' },
  { keywords: ['nuptse', '700', 'mountain jacket', 'baltro', 'himalayan'], multiplier: 1.65, label: 'Gorpcore Icon', speedUpgrade: 'fast' },
  { keywords: ['gore-tex', 'goretex', 'beta lt', 'alpha sv', 'zeta'], multiplier: 1.5, label: 'Gore-Tex Tech', speedUpgrade: 'fast' },
  { keywords: ['xt-6', 'xt6', '990', '991', '992', '993', 'gel-kayano', 'kayano', 'dunk', 'jordan 1', 'jordan 4', 'air max 95', 'air max 97', 'yeezy', 'samba', 'gazelle'], multiplier: 1.35, label: 'Hyped Model', speedUpgrade: 'fast' },
  { keywords: ['box logo', 'bogo', 'reverse weave', 'ghost piece', 'shadow project'], multiplier: 1.55, label: 'Collector Piece', speedUpgrade: 'fast' },
  { keywords: ['selvedge', '501', 'big e', 'redline', 'made in usa', 'made in italy', 'made in japan', 'made in england'], multiplier: 1.38, label: 'Heritage / Made In', speedUpgrade: 'fast' },
  { keywords: ['cashmere', 'cachemire', 'kaschmir', 'merino', 'mohair', 'alpaca'], multiplier: 1.35, label: 'Premium Fabric' },
  { keywords: ['leather', 'pelle', 'cuir', 'leder', 'cuero', 'suede', 'camoscio', 'shearling', 'montone'], multiplier: 1.4, label: 'Real Leather / Suede' },
  { keywords: ['waxed', 'bedale', 'beaufort', 'border', 'spey'], multiplier: 1.35, label: 'Waxed Heritage', speedUpgrade: 'fast' },
  { keywords: ['deadstock', 'ds', 'sealed', 'sigillato', 'misb', '1st edition', 'holo', 'psa'], multiplier: 1.5, label: 'Collector / Sealed', speedUpgrade: 'fast' },
  { keywords: ['pro max', 'ultra', 'oled', 'limited', 'collab', 'x '], multiplier: 1.35, label: 'Special Edition', speedUpgrade: 'fast' },
  { keywords: ['90s', '80s', 'y2k', 'archive', 'archivio', 'single stitch'], multiplier: 1.22, label: 'Archive / Vintage' },
];

/**
 * Curated database of 80+ high-volume reselling brands across EU, UK and US markets.
 */
export const BRAND_DATABASE: BrandProfile[] = [
  // Luxury & Designer
  { name: 'Prada', tier: 'luxury', multiplier: 5.2, sellSpeed: 'fast', tags: ['prada', 'luxury', 'designer', 'archival'], categoryBoost: { bag: 1.45, jacket: 1.25 } },
  { name: 'Gucci', tier: 'luxury', multiplier: 5.0, sellSpeed: 'fast', tags: ['gucci', 'luxury', 'designer', 'italian'], categoryBoost: { bag: 1.45, accessory: 1.3 } },
  { name: 'Louis Vuitton', tier: 'luxury', multiplier: 5.8, sellSpeed: 'fast', tags: ['louisvuitton', 'lv', 'luxury', 'monogram'], categoryBoost: { bag: 1.55, accessory: 1.35 } },
  { name: 'Burberry', tier: 'luxury', multiplier: 3.7, sellSpeed: 'fast', tags: ['burberry', 'vintage', 'check', 'luxury'], categoryBoost: { jacket: 1.35, accessory: 1.2 } },
  { name: 'Moncler', tier: 'luxury', multiplier: 5.6, sellSpeed: 'fast', tags: ['moncler', 'puffer', 'luxury', 'winter'], categoryBoost: { jacket: 1.45 } },
  { name: 'Stone Island', tier: 'hype', multiplier: 3.8, sellSpeed: 'fast', tags: ['stoneisland', 'stoney', 'streetwear', 'casual'], categoryBoost: { jacket: 1.25, knitwear: 1.15 } },
  { name: 'C.P. Company', tier: 'hype', multiplier: 3.1, sellSpeed: 'fast', tags: ['cpcompany', 'goggle', 'techwear', 'casual'], categoryBoost: { jacket: 1.25 } },
  { name: 'Balenciaga', tier: 'luxury', multiplier: 5.2, sellSpeed: 'medium', tags: ['balenciaga', 'designer', 'streetwear'], categoryBoost: { sneakers: 1.35, bag: 1.35 } },
  { name: 'Off-White', tier: 'hype', multiplier: 3.3, sellSpeed: 'medium', tags: ['offwhite', 'streetwear', 'hype'], categoryBoost: { sneakers: 1.3 } },
  { name: 'Vivienne Westwood', tier: 'luxury', multiplier: 3.2, sellSpeed: 'fast', tags: ['viviennewestwood', 'orb', 'y2k', 'punk'], categoryBoost: { accessory: 1.4, bag: 1.3 } },
  { name: 'Acne Studios', tier: 'luxury', multiplier: 3.0, sellSpeed: 'medium', tags: ['acnestudios', 'scandi', 'minimal', 'designer'], categoryBoost: { accessory: 1.35, knitwear: 1.2 } },
  { name: 'Ami Paris', tier: 'luxury', multiplier: 2.8, sellSpeed: 'fast', tags: ['amiparis', 'ami', 'designer', 'paris'] },
  { name: 'Maison Margiela', tier: 'luxury', multiplier: 4.4, sellSpeed: 'medium', tags: ['margiela', 'mm6', 'avantgarde', 'designer'], categoryBoost: { sneakers: 1.3 } },
  { name: 'Versace', tier: 'luxury', multiplier: 3.1, sellSpeed: 'medium', tags: ['versace', 'medusa', 'vintage', 'italian'] },
  { name: 'Fendi', tier: 'luxury', multiplier: 4.5, sellSpeed: 'medium', tags: ['fendi', 'zucca', 'luxury', 'vintage'], categoryBoost: { bag: 1.45 } },
  { name: 'Coach', tier: 'classic', multiplier: 2.3, sellSpeed: 'fast', tags: ['coach', 'leather', 'y2k', 'vintagebag'], categoryBoost: { bag: 1.45 } },
  { name: 'Longchamp', tier: 'classic', multiplier: 1.8, sellSpeed: 'fast', tags: ['longchamp', 'lepliage', 'bag', 'paris'], categoryBoost: { bag: 1.35 } },
  { name: 'Michael Kors', tier: 'classic', multiplier: 1.45, sellSpeed: 'medium', tags: ['michaelkors', 'mk', 'bag', 'classic'] },

  // Outdoor & Gorpcore
  { name: "Arc'teryx", tier: 'outdoor', multiplier: 4.2, sellSpeed: 'fast', tags: ['arcteryx', 'gorpcore', 'goretex', 'outdoor'], categoryBoost: { jacket: 1.35 } },
  { name: 'The North Face', tier: 'outdoor', multiplier: 2.1, sellSpeed: 'fast', tags: ['thenorthface', 'tnf', 'nuptse', 'gorpcore'], categoryBoost: { jacket: 1.25 } },
  { name: 'Patagonia', tier: 'outdoor', multiplier: 2.2, sellSpeed: 'fast', tags: ['patagonia', 'fleece', 'outdoor', 'vintage'], categoryBoost: { jacket: 1.2, hoodie: 1.2 } },
  { name: 'Salomon', tier: 'outdoor', multiplier: 2.1, sellSpeed: 'fast', tags: ['salomon', 'xt6', 'gorpcore', 'trail'], categoryBoost: { sneakers: 1.25 } },
  { name: 'Columbia', tier: 'outdoor', multiplier: 1.35, sellSpeed: 'medium', tags: ['columbia', 'outdoor', 'vintage', 'fleece'] },
  { name: 'Barbour', tier: 'outdoor', multiplier: 2.6, sellSpeed: 'fast', tags: ['barbour', 'waxed', 'heritage', 'vintage'], categoryBoost: { jacket: 1.35 } },
  { name: 'Napapijri', tier: 'outdoor', multiplier: 1.45, sellSpeed: 'medium', tags: ['napapijri', 'skidoo', 'outdoor', 'anorak'] },
  { name: 'K-Way', tier: 'outdoor', multiplier: 1.4, sellSpeed: 'fast', tags: ['kway', 'windbreaker', 'rainjacket'] },

  // Workwear & Vintage Goldmines
  { name: 'Carhartt', tier: 'workwear', multiplier: 2.35, sellSpeed: 'fast', tags: ['carhartt', 'workwear', 'detroit', 'vintage'], categoryBoost: { jacket: 1.35, jeans: 1.25 } },
  { name: 'Carhartt WIP', tier: 'workwear', multiplier: 2.2, sellSpeed: 'fast', tags: ['carharttwip', 'streetwear', 'workwear'], categoryBoost: { jacket: 1.25 } },
  { name: 'Dickies', tier: 'workwear', multiplier: 1.3, sellSpeed: 'fast', tags: ['dickies', '874', 'workwear', 'skate'], categoryBoost: { jeans: 1.2 } },
  { name: "Levi's", tier: 'workwear', multiplier: 1.45, sellSpeed: 'fast', tags: ['levis', '501', 'denim', 'vintage'], categoryBoost: { jeans: 1.35, jacket: 1.25 } },
  { name: 'Wrangler', tier: 'workwear', multiplier: 1.25, sellSpeed: 'medium', tags: ['wrangler', 'denim', 'western', 'vintage'] },
  { name: 'Harley-Davidson', tier: 'workwear', multiplier: 2.1, sellSpeed: 'fast', tags: ['harleydavidson', 'biker', 'vintage', 'y2k'], categoryBoost: { tshirt: 1.5, jacket: 1.45 } },
  { name: 'Belstaff', tier: 'workwear', multiplier: 3.1, sellSpeed: 'medium', tags: ['belstaff', 'leather', 'moto', 'heritage'], categoryBoost: { jacket: 1.4 } },
  { name: 'Schott', tier: 'workwear', multiplier: 2.9, sellSpeed: 'medium', tags: ['schott', 'perfecto', 'leather', 'vintage'], categoryBoost: { jacket: 1.45 } },

  // Streetwear & Hype
  { name: 'Supreme', tier: 'hype', multiplier: 2.8, sellSpeed: 'fast', tags: ['supreme', 'boxlogo', 'streetwear', 'hype'], categoryBoost: { hoodie: 1.35, tshirt: 1.4 } },
  { name: 'Stüssy', tier: 'streetwear', multiplier: 2.2, sellSpeed: 'fast', tags: ['stussy', 'streetwear', 'vintage', 'skate'], categoryBoost: { hoodie: 1.25, tshirt: 1.3 } },
  { name: 'Palace', tier: 'streetwear', multiplier: 2.1, sellSpeed: 'fast', tags: ['palace', 'skate', 'streetwear', 'london'] },
  { name: 'BAPE', tier: 'hype', multiplier: 2.9, sellSpeed: 'fast', tags: ['bape', 'abathingape', 'streetwear', 'camo'], categoryBoost: { hoodie: 1.35 } },
  { name: 'Corteiz', tier: 'hype', multiplier: 2.4, sellSpeed: 'fast', tags: ['corteiz', 'crtz', 'streetwear', 'uk'] },
  { name: 'Represent', tier: 'streetwear', multiplier: 2.1, sellSpeed: 'fast', tags: ['represent', 'streetwear', 'luxury', 'uk'] },
  { name: 'Essentials', tier: 'streetwear', multiplier: 1.9, sellSpeed: 'fast', tags: ['essentials', 'fearofgod', 'fog', 'streetwear'] },
  { name: 'Trapstar', tier: 'streetwear', multiplier: 2.0, sellSpeed: 'fast', tags: ['trapstar', 'streetwear', 'uk'] },
  { name: 'Kith', tier: 'streetwear', multiplier: 2.4, sellSpeed: 'fast', tags: ['kith', 'streetwear', 'nyc'] },
  { name: 'Aime Leon Dore', tier: 'hype', multiplier: 3.0, sellSpeed: 'fast', tags: ['aimeleondore', 'ald', 'streetwear', 'nyc'] },
  { name: 'Diesel', tier: 'streetwear', multiplier: 1.85, sellSpeed: 'fast', tags: ['diesel', 'y2k', 'denim', 'archive'], categoryBoost: { bag: 1.35, jeans: 1.25 } },
  { name: 'True Religion', tier: 'streetwear', multiplier: 1.75, sellSpeed: 'fast', tags: ['truereligion', 'y2k', 'denim'], categoryBoost: { jeans: 1.35 } },
  { name: 'Evisu', tier: 'streetwear', multiplier: 2.3, sellSpeed: 'medium', tags: ['evisu', 'selvedge', 'y2k', 'japanese'], categoryBoost: { jeans: 1.4 } },
  { name: 'Ed Hardy', tier: 'streetwear', multiplier: 1.7, sellSpeed: 'fast', tags: ['edhardy', 'y2k', 'vintage', 'tattoo'] },

  // Classic Preppy & Heritage
  { name: 'Ralph Lauren', tier: 'classic', multiplier: 1.75, sellSpeed: 'fast', tags: ['ralphlauren', 'polo', 'oldmoney', 'vintage'], categoryBoost: { knitwear: 1.3, jacket: 1.2 } },
  { name: 'Lacoste', tier: 'classic', multiplier: 1.55, sellSpeed: 'fast', tags: ['lacoste', 'vintage', 'oldmoney', 'preppy'] },
  { name: 'Tommy Hilfiger', tier: 'classic', multiplier: 1.35, sellSpeed: 'fast', tags: ['tommyhilfiger', 'vintage90s', 'preppy'] },
  { name: 'Fred Perry', tier: 'classic', multiplier: 1.5, sellSpeed: 'fast', tags: ['fredperry', 'mod', 'vintage', 'polo'] },
  { name: 'Hugo Boss', tier: 'classic', multiplier: 1.55, sellSpeed: 'medium', tags: ['hugoboss', 'boss', 'smart', 'classic'] },
  { name: 'Calvin Klein', tier: 'classic', multiplier: 1.25, sellSpeed: 'medium', tags: ['calvinklein', 'ck', 'minimal', '90s'] },
  { name: 'Guess', tier: 'classic', multiplier: 1.25, sellSpeed: 'medium', tags: ['guess', 'y2k', 'denim', 'vintage'] },
  { name: 'Timberland', tier: 'classic', multiplier: 1.65, sellSpeed: 'fast', tags: ['timberland', 'boots', 'workwear', 'classic'], categoryBoost: { sneakers: 1.3 } },
  { name: 'Dr. Martens', tier: 'classic', multiplier: 2.0, sellSpeed: 'fast', tags: ['drmartens', 'docs', 'leather', 'boots'], categoryBoost: { sneakers: 1.35 } },
  { name: 'Birkenstock', tier: 'classic', multiplier: 1.6, sellSpeed: 'fast', tags: ['birkenstock', 'boston', 'arizona', 'suede'] },
  { name: 'UGG', tier: 'classic', multiplier: 1.85, sellSpeed: 'fast', tags: ['ugg', 'tazz', 'cozy', 'winter'] },

  // Sneakers & Sportswear
  { name: 'Nike', tier: 'sport', multiplier: 1.65, sellSpeed: 'fast', tags: ['nike', 'vintage', 'streetwear', 'swoosh'], categoryBoost: { sneakers: 1.25 } },
  { name: 'Jordan', tier: 'hype', multiplier: 2.35, sellSpeed: 'fast', tags: ['jordan', 'airjordan', 'sneakers', 'retro'], categoryBoost: { sneakers: 1.35 } },
  { name: 'Adidas', tier: 'sport', multiplier: 1.45, sellSpeed: 'fast', tags: ['adidas', 'originals', 'samba', 'vintage'] },
  { name: 'New Balance', tier: 'sport', multiplier: 1.85, sellSpeed: 'fast', tags: ['newbalance', 'nb', 'dadshoes', '990'], categoryBoost: { sneakers: 1.25 } },
  { name: 'ASICS', tier: 'sport', multiplier: 1.75, sellSpeed: 'fast', tags: ['asics', 'gelkayano', 'running', 'gorpcore'], categoryBoost: { sneakers: 1.2 } },
  { name: 'Vans', tier: 'sport', multiplier: 1.15, sellSpeed: 'medium', tags: ['vans', 'skate', 'oldskool'] },
  { name: 'Converse', tier: 'sport', multiplier: 1.2, sellSpeed: 'fast', tags: ['converse', 'chucktaylor', 'allstar'] },
  { name: 'Puma', tier: 'sport', multiplier: 1.15, sellSpeed: 'medium', tags: ['puma', 'sportswear', 'retro'] },
  { name: 'Champion', tier: 'sport', multiplier: 1.25, sellSpeed: 'medium', tags: ['champion', 'reverseweave', 'vintage'] },
  { name: 'Lululemon', tier: 'sport', multiplier: 2.0, sellSpeed: 'fast', tags: ['lululemon', 'athleisure', 'activewear'] },

  // High-Street / Fast Fashion Premium
  { name: 'COS', tier: 'fast_premium', multiplier: 1.45, sellSpeed: 'fast', tags: ['cos', 'minimal', 'scandi', 'clean'] },
  { name: 'Massimo Dutti', tier: 'fast_premium', multiplier: 1.45, sellSpeed: 'fast', tags: ['massimodutti', 'oldmoney', 'chic', 'wool'] },
  { name: 'Zara', tier: 'fast_premium', multiplier: 0.9, sellSpeed: 'fast', tags: ['zara', 'trendy', 'minimal'] },
  { name: 'Uniqlo', tier: 'fast_premium', multiplier: 0.95, sellSpeed: 'fast', tags: ['uniqlo', 'minimal', 'basics'] },
  { name: 'Mango', tier: 'fast_premium', multiplier: 0.85, sellSpeed: 'medium', tags: ['mango', 'chic', 'minimal'] },
  { name: 'Aritzia', tier: 'fast_premium', multiplier: 1.75, sellSpeed: 'fast', tags: ['aritzia', 'tna', 'superpuff'] },
  { name: 'Brandy Melville', tier: 'fast_premium', multiplier: 1.1, sellSpeed: 'fast', tags: ['brandymelville', 'y2k', 'coquette'] },

  // Tech & Collectibles
  { name: 'Apple', tier: 'tech', multiplier: 3.4, sellSpeed: 'fast', tags: ['apple', 'tech', 'original'], categoryBoost: { tech: 1.4 } },
  { name: 'Nintendo', tier: 'tech', multiplier: 2.2, sellSpeed: 'fast', tags: ['nintendo', 'retrogaming', 'collectible'], categoryBoost: { tech: 1.2 } },
  { name: 'Sony', tier: 'tech', multiplier: 2.1, sellSpeed: 'fast', tags: ['sony', 'playstation', 'vintage', 'audio'] },
  { name: 'LEGO', tier: 'tech', multiplier: 2.0, sellSpeed: 'fast', tags: ['lego', 'collectible', 'sealed', 'set'] },
  { name: 'Pokémon', tier: 'tech', multiplier: 2.3, sellSpeed: 'fast', tags: ['pokemon', 'tcg', 'collectible', 'vintage'] },
];

export function findBrandProfile(query: string): BrandProfile | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;

  // Exact match first
  const exact = BRAND_DATABASE.find((b) => b.name.toLowerCase() === normalized);
  if (exact) return exact;

  // Prefer longest matching brand name contained in query (so "Carhartt WIP" beats "Carhartt")
  const contained = BRAND_DATABASE
    .filter((b) => normalized.includes(b.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0];
  if (contained) return contained;

  // Starts-with fallback
  const startsWith = BRAND_DATABASE.find((b) => b.name.toLowerCase().startsWith(normalized));
  return startsWith || null;
}

export function findKeywordBooster(brandQuery: string, modelDetail?: string): KeywordBooster | null {
  const combined = `${brandQuery} ${modelDetail || ''}`.toLowerCase();
  if (!combined.trim()) return null;

  let best: KeywordBooster | null = null;
  for (const booster of KEYWORD_BOOSTERS) {
    if (booster.keywords.some((kw) => combined.includes(kw))) {
      if (!best || booster.multiplier > best.multiplier) {
        best = booster;
      }
    }
  }
  return best;
}

export function suggestBrands(query: string, limit = 6): BrandProfile[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return BRAND_DATABASE.filter((b) =>
      ['Carhartt', 'Ralph Lauren', 'Nike', 'The North Face', 'Stone Island', 'Zara'].includes(b.name)
    );
  }
  return BRAND_DATABASE.filter(
    (b) =>
      b.name.toLowerCase().includes(normalized) ||
      b.tags.some((t) => t.includes(normalized))
  ).slice(0, limit);
}
