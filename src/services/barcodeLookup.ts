import { ItemCategoryId } from '../data/brandDatabase';

export interface BarcodeLookupResult {
  found: boolean;
  barcode: string;
  isIsbn: boolean;
  title: string;
  brand: string;
  modelDetail: string;
  publisher?: string;
  subTypeLabel?: string;
  category: ItemCategoryId;
  imageUrl?: string;
  estimatedPrice?: number;
  priceIsVerified?: boolean;
  source:
    | 'opac_sbn'
    | 'open_library'
    | 'google_books'
    | 'dnb_sru'
    | 'bnf_sru'
    | 'upcitemdb'
    | 'open_facts'
    | 'fallback';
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

/**
 * Converts library "Surname, Name" format (e.g. "Toriyama, Akira") to natural
 * "Akira Toriyama" so SEO listings and eBay/Vinted searches match real listings.
 */
function normalizeAuthorName(raw: string): string {
  const cleaned = raw.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const commaParts = cleaned.split(',').map((s) => s.trim()).filter(Boolean);
  if (commaParts.length === 2 && commaParts[1].length > 0 && commaParts[0].length > 0) {
    return `${commaParts[1]} ${commaParts[0]}`;
  }
  return cleaned;
}

/**
 * Smart second-hand resale price classifier for books & media based on
 * publisher, subject keywords, and edition type (Manga vs University vs Art vs Fiction).
 */
function estimateBookResalePrice(
  title: string,
  publisher: string,
  extraMeta = ''
): { price: number; subTypeLabel: string } {
  const combined = `${title} ${publisher} ${extraMeta}`.toLowerCase();

  // 1. Manga / Comics
  const isMangaOrComic =
    /star comics|planet manga|panini comics|panini|j-pop|jpop|goen|flashbook|rw lion|bonelli|bao publishing|kodansha|shueisha|viz media|glénat|glenat|kana|carlsen manga|tokyopop|norma editorial|ivrea|manga|fumett|dragon ball|one piece|naruto|jujutsu|chainsaw man|berserk|attack on titan|demon slayer|bleach|my hero academia/.test(
      combined
    );

  if (isMangaOrComic) {
    const isSpecialEdition =
      /deluxe|collector|omnibus|cofanetto|box set|variant|perfect edition|absolute|ultimate|kanzenban|integral/.test(
        combined
      );
    return isSpecialEdition
      ? { price: 20, subTypeLabel: 'Manga / Comic Deluxe' }
      : { price: 5, subTypeLabel: 'Manga / Fumetto' };
  }

  // 2. General Trade / Fiction Publishers (checked BEFORE subject keywords so
  // humorous/pop-science books like "Fisica per gatti" by Mondadori never trigger Textbook pricing!)
  const isGeneralTradePublisher =
    /mondadori|einaudi|feltrinelli|rizzoli|adelphi|bompiani|sellerio|garzanti|longanesi|newton compton|salani|piemme|sperling|laterza|guanda|marsilio|nottetempo|iperborea|fazi|penguin|harpercollins|random house|bloomsbury|gallimard|flammarion|suhrkamp|planeta|anagrama/.test(
      publisher.toLowerCase()
    );

  const isHardcover = /hardcover|copertina rigida|rilegato|prima edizione|first edition/.test(combined);

  // 3. University / Academic / Scientific / Legal / Medical Textbooks
  const isAcademicPublisher =
    /edises|zanichelli|mcgraw|pearson|hoepli|utet|giappichelli|giuffr[eè]|il mulino|piccin|cea\b|springer|wiley|o'reilly|elsevier|oxford university|cambridge university|masson|minerva medica|clued|francoangeli|carocci/.test(
      publisher.toLowerCase()
    );

  const isAcademicTitle =
    /analisi matematica|elettromagnetismo|anatomia umana|fisiologia|chimica organica|diritto privato|diritto costituzionale|diritto penale|ingegneria|economia politica|biologia molecolare|manuale di diritto|vol\.\s*[1234]|volume\s*[1234]/.test(
      combined
    );

  if (isAcademicPublisher || (!isGeneralTradePublisher && isAcademicTitle)) {
    return { price: 34, subTypeLabel: 'Testo Universitario' };
  }

  // 4. Artbooks / Photography / Architecture / Design
  const isArtBook =
    /taschen|phaidon|skira|electa|thames & hudson|artbook|art book|photobook|architecture|architettura|monografia illustrata/.test(
      combined
    );

  if (isArtBook) {
    return { price: 22, subTypeLabel: 'Artbook / Design' };
  }

  // 5. Hardcover / Collector Fiction
  if (isHardcover) {
    return { price: 13, subTypeLabel: 'Edizione Rilegata' };
  }

  // 6. Standard Fiction / Non-Fiction Paperback
  return { price: 9, subTypeLabel: 'Libro / Narrativa' };
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 5500
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return res;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 5500
): Promise<any | null> {
  const res = await fetchWithTimeout(
    url,
    {
      ...options,
      headers: { Accept: 'application/json', ...(options.headers || {}) },
    },
    timeoutMs
  );
  if (!res) return null;
  try {
    return await res.json();
  } catch {
    return null;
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

/**
 * Italian National Library Service (ICCU OPAC SBN) — 22M+ Italian & international books,
 * 100% free, no API key, no rate limits.
 */
async function lookupOpacSbn(isbn: string): Promise<BarcodeLookupResult | null> {
  const data = await fetchJsonWithTimeout(
    `https://opac.sbn.it/o/opac-api/titles-search-post?core=sbn&item:7:ISBN=${encodeURIComponent(isbn)}&page-size=2`,
    { method: 'POST' }
  );
  const first = data?.data?.results?.[0];
  if (!first?.title) return null;

  const rawText = String(first.title.text || '').replace(/<[^>]*>/g, '').trim();
  const rawInfo = String(first.title.info || '').trim();
  const infos: string[] = Array.isArray(first.infos) ? first.infos : [];

  const seriesLine = infos.find((line) => /^fa parte di:/i.test(line));
  const seriesName = seriesLine ? seriesLine.replace(/^fa parte di:\s*/i, '').trim() : '';

  // Usually infos[0] is "City : Publisher, ©Year"
  const pubLine = infos[0] || '';
  const publisher = pubLine.includes(':')
    ? pubLine.split(':').slice(1).join(':').replace(/©/g, '').trim()
    : pubLine.trim();

  let author = 'Book';
  let bookTitle = rawText;

  if (rawInfo) {
    author = normalizeAuthorName(rawText) || 'Book';
    const cleanTitle = rawInfo.split(' / ')[0].trim();
    bookTitle =
      seriesName && !cleanTitle.toLowerCase().includes(seriesName.toLowerCase())
        ? `${seriesName} — ${cleanTitle}`
        : cleanTitle;
  } else {
    const parts = rawText.split(' / ');
    bookTitle = parts[0].trim();
    if (parts[1]) {
      author = normalizeAuthorName(parts[1].split(';')[0]);
    }
  }

  if (!bookTitle) return null;

  const est = estimateBookResalePrice(bookTitle, publisher, infos.join(' '));

  return {
    found: true,
    barcode: isbn,
    isIsbn: true,
    title: bookTitle,
    brand: author,
    modelDetail: bookTitle,
    publisher: publisher || undefined,
    subTypeLabel: est.subTypeLabel,
    category: 'books',
    estimatedPrice: est.price,
    source: 'opac_sbn',
  };
}

/**
 * Open Library (both /api/books and /search.json) — great for English & international books.
 */
async function lookupOpenLibrary(isbn: string): Promise<BarcodeLookupResult | null> {
  const data = await fetchJsonWithTimeout(
    `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&format=json&jscmd=data`
  );
  const book = data?.[`ISBN:${isbn}`];
  if (book?.title) {
    const author = normalizeAuthorName(book.authors?.[0]?.name || book.publishers?.[0]?.name || 'Book');
    const publisher = book.publishers?.[0]?.name || '';
    const thumb = book.cover?.medium || book.cover?.small;
    const est = estimateBookResalePrice(book.title, publisher);
    return {
      found: true,
      barcode: isbn,
      isIsbn: true,
      title: book.title,
      brand: author,
      modelDetail: book.title,
      publisher: publisher || undefined,
      subTypeLabel: est.subTypeLabel,
      category: 'books',
      imageUrl: thumb,
      estimatedPrice: est.price,
      source: 'open_library',
    };
  }

  const search = await fetchJsonWithTimeout(
    `https://openlibrary.org/search.json?isbn=${encodeURIComponent(isbn)}&limit=1`
  );
  const doc = search?.docs?.[0];
  if (doc?.title) {
    const author = normalizeAuthorName(
      Array.isArray(doc.author_name) && doc.author_name[0] ? doc.author_name[0] : 'Book'
    );
    const publisher = Array.isArray(doc.publisher) && doc.publisher[0] ? doc.publisher[0] : '';
    const coverId = doc.cover_i;
    const est = estimateBookResalePrice(doc.title, publisher);
    return {
      found: true,
      barcode: isbn,
      isIsbn: true,
      title: doc.title,
      brand: author,
      modelDetail: doc.title,
      publisher: publisher || undefined,
      subTypeLabel: est.subTypeLabel,
      category: 'books',
      imageUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : undefined,
      estimatedPrice: est.price,
      source: 'open_library',
    };
  }

  return null;
}

function extractXmlTag(xml: string, tag: string): string | null {
  const re = new RegExp(`<[^>]*${tag}[^>]*>([^<]+)<\\/[^>]*${tag}>`, 'i');
  const m = xml.match(re);
  return m && m[1] ? m[1].trim() : null;
}

async function lookupDnbSru(isbn: string): Promise<BarcodeLookupResult | null> {
  const res = await fetchWithTimeout(
    `https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&query=isbn%3D${encodeURIComponent(isbn)}&recordSchema=oai_dc&maximumRecords=1`
  );
  if (!res) return null;
  const xml = await res.text();
  const title = extractXmlTag(xml, 'title');
  if (!title) return null;
  const cleanTitle = title.split(' / ')[0].trim();
  const author = normalizeAuthorName(extractXmlTag(xml, 'creator') || 'Book');
  const publisher = extractXmlTag(xml, 'publisher') || '';
  const est = estimateBookResalePrice(cleanTitle, publisher);
  return {
    found: true,
    barcode: isbn,
    isIsbn: true,
    title: cleanTitle,
    brand: author,
    modelDetail: cleanTitle,
    publisher: publisher || undefined,
    subTypeLabel: est.subTypeLabel,
    category: 'books',
    estimatedPrice: est.price,
    source: 'dnb_sru',
  };
}

async function lookupBnfSru(isbn: string): Promise<BarcodeLookupResult | null> {
  const res = await fetchWithTimeout(
    `https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&query=bib.isbn%20all%20%22${encodeURIComponent(isbn)}%22&recordSchema=dublincore&maximumRecords=1`
  );
  if (!res) return null;
  const xml = await res.text();
  const title = extractXmlTag(xml, 'title');
  if (!title) return null;
  const cleanTitle = title.split(' / ')[0].trim();
  const author = normalizeAuthorName(extractXmlTag(xml, 'creator') || 'Book');
  const publisher = extractXmlTag(xml, 'publisher') || '';
  const est = estimateBookResalePrice(cleanTitle, publisher);
  return {
    found: true,
    barcode: isbn,
    isIsbn: true,
    title: cleanTitle,
    brand: author,
    modelDetail: cleanTitle,
    publisher: publisher || undefined,
    subTypeLabel: est.subTypeLabel,
    category: 'books',
    estimatedPrice: est.price,
    source: 'bnf_sru',
  };
}

async function lookupGoogleBooks(isbn: string): Promise<BarcodeLookupResult | null> {
  const data = await fetchJsonWithTimeout(
    `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}`
  );
  const item = data?.items?.[0];
  const info = item?.volumeInfo;
  if (!info?.title) return null;

  const author = normalizeAuthorName(
    Array.isArray(info.authors) && info.authors.length > 0 ? info.authors[0] : info.publisher || 'Book'
  );
  const publisher = info.publisher || '';
  const title = info.title as string;
  const thumb = info.imageLinks?.thumbnail?.replace('http://', 'https://');
  const retail = item?.saleInfo?.retailPrice?.amount;
  const est = estimateBookResalePrice(title, publisher);
  const hasRealRetail = typeof retail === 'number' && retail > 0;
  const estimatedPrice = hasRealRetail ? Math.max(4, Math.round(retail * 0.55)) : est.price;

  return {
    found: true,
    barcode: isbn,
    isIsbn: true,
    title,
    brand: author,
    modelDetail: title,
    publisher: publisher || undefined,
    subTypeLabel: est.subTypeLabel,
    category: 'books',
    imageUrl: thumb,
    estimatedPrice,
    priceIsVerified: hasRealRetail,
    source: 'google_books',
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
    estimatedPrice = Math.max(5, Math.round(((low + high) / 2) * 0.65));
  } else if (low > 0) {
    estimatedPrice = Math.max(5, Math.round(low * 0.7));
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
    priceIsVerified: Boolean(estimatedPrice),
    source: 'upcitemdb',
  };
}

async function lookupOpenFacts(ean: string): Promise<BarcodeLookupResult | null> {
  const hosts = [
    'https://world.openproductsfacts.org/api/v0/product',
    'https://world.openbeautyfacts.org/api/v0/product',
    'https://world.openfoodfacts.org/api/v2/product',
  ];

  const results = await Promise.all(
    hosts.map((base) => fetchJsonWithTimeout(`${base}/${encodeURIComponent(ean)}.json`))
  );

  for (const data of results) {
    const product = data?.product;
    const name = product?.product_name || product?.product_name_it || product?.product_name_en;
    if (name) {
      const brand = (product.brands || '').split(',')[0].trim() || 'Product';
      return {
        found: true,
        barcode: ean,
        isIsbn: false,
        title: String(name).trim(),
        brand,
        modelDetail: String(name).trim(),
        category: inferCategoryFromText(`${name} ${product.categories || ''}`),
        imageUrl: product.image_front_small_url || product.image_url,
        source: 'open_facts',
      };
    }
  }
  return null;
}

/**
 * Looks up any ISBN (books across IT/EN/DE/FR/ES) or EAN/UPC barcode using
 * 100% free public APIs in parallel (no API key or external account required).
 */
export async function lookupBarcode(rawCode: string): Promise<BarcodeLookupResult> {
  const code = cleanDigits(rawCode);
  const isbn = isIsbnCode(code);

  if (isbn) {
    const checks: Promise<BarcodeLookupResult | null>[] = [
      lookupOpacSbn(code),
      lookupOpenLibrary(code),
      lookupGoogleBooks(code),
    ];
    if (code.startsWith('9783')) checks.push(lookupDnbSru(code));
    if (code.startsWith('9782')) checks.push(lookupBnfSru(code));

    const results = await Promise.all(checks);
    const hits = results.filter((r): r is BarcodeLookupResult => Boolean(r && r.found));
    if (hits.length > 0) {
      // Merge best cover image onto the richest hit if available
      const primary = hits.find((h) => h.imageUrl) || hits[0];
      return primary;
    }
  } else {
    const [upc, openFacts] = await Promise.all([
      lookupUpcItemDb(code),
      lookupOpenFacts(code),
    ]);
    if (upc) return upc;
    if (openFacts) return openFacts;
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
