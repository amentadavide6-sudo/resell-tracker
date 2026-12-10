import { ItemCategoryId } from '../data/brandDatabase';

export interface BarcodeLookupResult {
  found: boolean;
  barcode: string;
  isIsbn: boolean;
  title: string;
  brand: string;
  modelDetail: string;
  category: ItemCategoryId;
  imageUrl?: string;
  estimatedPrice?: number;
  source: 'google_books' | 'open_library' | 'upcitemdb' | 'open_products' | 'fallback';
}

function cleanDigits(raw: string): string {
  return raw.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function isIsbnCode(code: string): boolean {
  const digits = cleanDigits(code);
  if (digits.length === 13 && (digits.startsWith('978') || digits.startsWith('979'))) {
    return true;
  }
  if (digits.length === 10) {
    return true;
  }
  return false;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function inferCategoryFromText(text: string): ItemCategoryId {
  const lower = text.toLowerCase();
  if (/book|libro|manga|comic|novel|edition|isbn|hardcover|paperback|cd|vinyl|dvd|blu-ray/.test(lower)) {
    return 'books';
  }
  if (/shoe|sneaker|boot|jordan|dunk|air max|running|trainer|scarpa/.test(lower)) {
    return 'sneakers';
  }
  if (/jacket|coat|puffer|parka|giacca|veste|chaqueta/.test(lower)) {
    return 'jacket';
  }
  if (/hoodie|sweatshirt|felpa|sudadera/.test(lower)) {
    return 'hoodie';
  }
  if (/jean|denim|trouser|pant|pantalon/.test(lower)) {
    return 'jeans';
  }
  if (/bag|backpack|tote|purse|borsa|sac|bolso/.test(lower)) {
    return 'bag';
  }
  if (/shirt|tee|polo|camiseta|maglietta/.test(lower)) {
    return 'tshirt';
  }
  if (/sweater|knit|jumper|cardigan|maglione|pull/.test(lower)) {
    return 'knitwear';
  }
  if (/lego|nintendo|playstation|xbox|pokemon|apple|sony|console|game|camera|headphone|funko|watch/.test(lower)) {
    return 'tech';
  }
  return 'accessory';
}

async function lookupGoogleBooks(isbn: string): Promise<BarcodeLookupResult | null> {
  const data = await fetchJsonWithTimeout(
    `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}`
  );
  const item = data?.items?.[0];
  const info = item?.volumeInfo;
  if (!info?.title) return null;

  const author = Array.isArray(info.authors) && info.authors.length > 0 ? info.authors[0] : info.publisher || 'Book';
  const title = info.title as string;
  const thumb = info.imageLinks?.thumbnail?.replace('http://', 'https://');
  const retail = item?.saleInfo?.retailPrice?.amount;
  const estimatedPrice =
    typeof retail === 'number' && retail > 0 ? Math.max(5, Math.round(retail * 0.55)) : undefined;

  return {
    found: true,
    barcode: isbn,
    isIsbn: true,
    title,
    brand: author,
    modelDetail: title,
    category: 'books',
    imageUrl: thumb,
    estimatedPrice,
    source: 'google_books',
  };
}

async function lookupOpenLibrary(isbn: string): Promise<BarcodeLookupResult | null> {
  const data = await fetchJsonWithTimeout(
    `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&format=json&jscmd=data`
  );
  const book = data?.[`ISBN:${isbn}`];
  if (!book?.title) return null;

  const author = book.authors?.[0]?.name || book.publishers?.[0]?.name || 'Book';
  const thumb = book.cover?.medium || book.cover?.small;

  return {
    found: true,
    barcode: isbn,
    isIsbn: true,
    title: book.title,
    brand: author,
    modelDetail: book.title,
    category: 'books',
    imageUrl: thumb,
    source: 'open_library',
  };
}

async function lookupUpcItemDb(upc: string): Promise<BarcodeLookupResult | null> {
  const data = await fetchJsonWithTimeout(
    `https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(upc)}`
  );
  const item = data?.items?.[0];
  if (!item?.title) return null;

  const brand = (item.brand || '').trim() || item.title.split(' ')[0] || 'Product';
  const title = item.title as string;
  const modelDetail = title.toLowerCase().startsWith(brand.toLowerCase())
    ? title.slice(brand.length).trim()
    : title;

  let estimatedPrice: number | undefined;
  const low = typeof item.lowest_recorded_price === 'number' ? item.lowest_recorded_price : 0;
  const high = typeof item.highest_recorded_price === 'number' ? item.highest_recorded_price : 0;
  if (low > 0 && high >= low) {
    // Second-hand resale estimate ~65% of mid retail
    estimatedPrice = Math.max(6, Math.round(((low + high) / 2) * 0.65));
  } else if (low > 0) {
    estimatedPrice = Math.max(6, Math.round(low * 0.7));
  }

  return {
    found: true,
    barcode: upc,
    isIsbn: false,
    title,
    brand,
    modelDetail: modelDetail || title,
    category: inferCategoryFromText(`${title} ${item.category || ''}`),
    imageUrl: Array.isArray(item.images) && item.images[0] ? item.images[0] : undefined,
    estimatedPrice,
    source: 'upcitemdb',
  };
}

async function lookupOpenProducts(ean: string): Promise<BarcodeLookupResult | null> {
  const data = await fetchJsonWithTimeout(
    `https://world.openproductsfacts.org/api/v0/product/${encodeURIComponent(ean)}.json`
  );
  const product = data?.product;
  if (!product?.product_name) return null;

  const brand = (product.brands || '').split(',')[0].trim() || 'Product';
  const title = product.product_name as string;

  return {
    found: true,
    barcode: ean,
    isIsbn: false,
    title,
    brand,
    modelDetail: title,
    category: inferCategoryFromText(`${title} ${product.categories || ''}`),
    imageUrl: product.image_front_small_url || product.image_url,
    source: 'open_products',
  };
}

/**
 * Looks up any ISBN (books) or EAN/UPC barcode using 100% free public APIs
 * (no API key or external account required). Falls back cleanly to the raw
 * barcode so 1-tap eBay Sold / Google Comps always works.
 */
export async function lookupBarcode(rawCode: string): Promise<BarcodeLookupResult> {
  const code = cleanDigits(rawCode);
  const isbn = isIsbnCode(code);

  if (isbn) {
    const google = await lookupGoogleBooks(code);
    if (google) return google;

    const ol = await lookupOpenLibrary(code);
    if (ol) return ol;
  } else {
    const upc = await lookupUpcItemDb(code);
    if (upc) return upc;

    const opf = await lookupOpenProducts(code);
    if (opf) return opf;
  }

  return {
    found: false,
    barcode: code || rawCode,
    isIsbn: isbn,
    title: code || rawCode,
    brand: isbn ? 'ISBN' : 'EAN',
    modelDetail: code || rawCode,
    category: isbn ? 'books' : 'tech',
    source: 'fallback',
  };
}
