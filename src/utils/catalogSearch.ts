import { Garment, Shop } from '../types';

const REGIONAL_CANONICAL_MAP: Array<[RegExp, string]> = [
  [/चांदनी\s*चौक|चाँदनी\s*चौक|চাঁদনি\s*চক|চাঁদনী\s*চক|చాందినీ\s*చౌక్|చాంద్ని\s*చౌక్|சாந்தினி\s*சௌக்|चांदणी\s*चौक|ચાંદની\s*ચોક|ಚಾಂದಿನಿ\s*ಚೌಕ್|ചാന്ദ്നി\s*ചൗക്ക്/gi, 'chandni chowk'],
  [/लाजपत\s*नगर|লাজপত\s*নগর|లాజపత్\s*నగర్|லஜ்பத்\s*நகர்|લાજપત\s*નગર|ಲಾಜಪತ್\s*ನಗರ್|ലജ്പത്\s*നഗർ/gi, 'lajpat nagar'],
  [/करोल\s*बाग|করোল\s*বাগ|కరోల్\s*బాగ్|கரோல்\s*பாக்|કરોલ\s*બાગ|ಕರೋಲ್\s*ಬಾಗ್|കരോൾ\s*ബാഗ്/gi, 'karol bagh'],
  [/साउथ\s*एक्स(?:टेंशन)?|সাউথ\s*এক্স(?:টেনশন)?|సౌత్\s*ఎక్స్/gi, 'south extension'],
  [/बनारसी|বেনারসি|బనారసి|பனாரசி|બનારસી|ಬನಾರಸಿ|ബനാറസി/gi, 'banarasi'],
  [/कांजीवरम|কাঞ্জিভরম|కంజీవరం|காஞ்சிபுரம்|કંજીવરમ/gi, 'kanchipuram'],
  [/सिल्क|रेशम|সিল্ক|রেশম|సిల్క్|పట్టు|பட்டு|சில்க்|સિલ્ક|ರೇಷ್ಮೆ|പട്ട്|സിൽക്ക്/gi, 'silk'],
  [/साड़ियाँ|साड़ी|साड्या|साडी|শাড়ি|সাড়ি|చీరలు|చీర|புடவை|சேலை|સાડીઓ|સાડી|ಸೀರೆಗಳು|ಸೀರೆ|സാരി/gi, 'saree'],
  [/कुर्तियाँ|कुर्ती|कुर्ता|कुर्ते|কুর্তি|কুর্তা|পাঞ্জাবি|కుర్తీ|కుర్తా|குர்தா|કુર્તી|કુર્તા|ಕುರ್ತಾ|കുർത്ത/gi, 'kurta'],
  [/अनारकली|আনারকলি|అనార్కలి|அனார்கலி|અનારકલી|ಅನಾರ್ಕಲಿ|അനാർക്കലി/gi, 'anarkali'],
  [/शेरवानी|শেরওয়ানি|షేర్వానీ|ஷெர்வானி|શેરવાની|ಶೇರ್ವಾನಿ|ഷെർവാണി/gi, 'sherwani'],
  [/लिनन|লিনেন|లినెన్|லினன்|લિનન|ಲಿನನ್|ലിനൻ/gi, 'linen'],
  [/शर्ट|শার্ট|షర్ట్|சட்டை|શર્ટ|ಶರ್ಟ್|ഷർട്ട്/gi, 'shirt'],
  [/ड्रेसेज़|ड्रेस|ড্রেস|ফ্রক|డ్రెస్సులు|డ్రెస్|டிரஸ்|ડ્રેસ|ಡ್ರೆಸ್|ഡ്രസ്സ്/gi, 'dress'],
];

const INDIC_BLOCKS: Array<[number, number]> = [
  [0x0900, 0x097f], // Devanagari (hi, mr)
  [0x0980, 0x09ff], // Bengali (bn)
  [0x0a80, 0x0aff], // Gujarati (gu)
  [0x0b80, 0x0bff], // Tamil (ta)
  [0x0c00, 0x0c7f], // Telugu (te)
  [0x0c80, 0x0cff], // Kannada (kn)
  [0x0d00, 0x0d7f], // Malayalam (ml)
];

const INDIC_VOWELS: Record<number, string> = {
  0x05: 'a',
  0x06: 'a',
  0x07: 'i',
  0x08: 'i',
  0x09: 'u',
  0x0a: 'u',
  0x0b: 'ri',
  0x0d: 'e',
  0x0e: 'e',
  0x0f: 'e',
  0x10: 'ai',
  0x11: 'o',
  0x12: 'o',
  0x13: 'o',
  0x14: 'au',
};

const INDIC_CONSONANTS: Record<number, string> = {
  0x15: 'k',
  0x16: 'kh',
  0x17: 'g',
  0x18: 'gh',
  0x19: 'n',
  0x1a: 'ch',
  0x1b: 'chh',
  0x1c: 'j',
  0x1d: 'jh',
  0x1e: 'n',
  0x1f: 't',
  0x20: 'th',
  0x21: 'd',
  0x22: 'dh',
  0x23: 'n',
  0x24: 't',
  0x25: 'th',
  0x26: 'd',
  0x27: 'dh',
  0x28: 'n',
  0x29: 'n',
  0x2a: 'p',
  0x2b: 'ph',
  0x2c: 'b',
  0x2d: 'bh',
  0x2e: 'm',
  0x2f: 'y',
  0x30: 'r',
  0x31: 'r',
  0x32: 'l',
  0x33: 'l',
  0x34: 'l',
  0x35: 'v',
  0x36: 'sh',
  0x37: 'sh',
  0x38: 's',
  0x39: 'h',
  0x58: 'k',
  0x59: 'kh',
  0x5a: 'g',
  0x5b: 'z',
  0x5c: 'r',
  0x5d: 'rh',
  0x5e: 'f',
  0x5f: 'y',
};

const INDIC_MATRAS: Record<number, string> = {
  0x3e: 'a',
  0x3f: 'i',
  0x40: 'i',
  0x41: 'u',
  0x42: 'u',
  0x43: 'ri',
  0x45: 'e',
  0x46: 'e',
  0x47: 'e',
  0x48: 'ai',
  0x49: 'o',
  0x4a: 'o',
  0x4b: 'o',
  0x4c: 'au',
};

const MALAYALAM_CHILLU: Record<number, string> = {
  0x7a: 'n',
  0x7b: 'n',
  0x7c: 'r',
  0x7d: 'l',
  0x7e: 'l',
  0x7f: 'k',
};

function findIndicBlockStart(cp: number): number | null {
  for (const [start, end] of INDIC_BLOCKS) {
    if (cp >= start && cp <= end) return start;
  }
  return null;
}

/**
 * Phonetic multi-script Indic (Devanagari, Bengali, Gujarati, Tamil, Telugu, Kannada, Malayalam)
 * to Roman ASCII transliterator so spoken English/Hinglish transcribed into any Indian script
 * parses identically to English/Hinglish voice commands.
 */
export function transliterateIndicToRoman(raw: string): string {
  let out = '';
  let lastConsonantLen = 0;
  let pendingSchwa = false;

  const flushSchwa = (keep: boolean) => {
    if (pendingSchwa && keep) {
      out += 'a';
    }
    pendingSchwa = false;
  };

  for (const ch of raw) {
    const cp = ch.codePointAt(0) ?? 0;
    const blockStart = findIndicBlockStart(cp);
    if (blockStart === null) {
      flushSchwa(false);
      lastConsonantLen = 0;
      out += ch;
      continue;
    }

    const offset = cp - blockStart;
    if (offset >= 0x66 && offset <= 0x6f) {
      flushSchwa(false);
      lastConsonantLen = 0;
      out += String(offset - 0x66);
      continue;
    }

    if (blockStart === 0x0d00 && MALAYALAM_CHILLU[offset]) {
      flushSchwa(true);
      lastConsonantLen = 0;
      out += MALAYALAM_CHILLU[offset];
      continue;
    }

    if (INDIC_VOWELS[offset]) {
      flushSchwa(true);
      lastConsonantLen = 0;
      out += INDIC_VOWELS[offset];
      continue;
    }

    if (INDIC_CONSONANTS[offset]) {
      flushSchwa(true);
      const cons = INDIC_CONSONANTS[offset];
      out += cons;
      lastConsonantLen = cons.length;
      pendingSchwa = true;
      continue;
    }

    if (offset === 0x3c && lastConsonantLen > 0) {
      const stem = out.slice(-lastConsonantLen);
      const nuktaMap: Record<string, string> = { ph: 'f', j: 'z', d: 'r', dh: 'rh' };
      if (nuktaMap[stem]) {
        out = out.slice(0, -lastConsonantLen) + nuktaMap[stem];
        lastConsonantLen = nuktaMap[stem].length;
      }
      continue;
    }

    if (INDIC_MATRAS[offset]) {
      pendingSchwa = false;
      lastConsonantLen = 0;
      out += INDIC_MATRAS[offset];
      continue;
    }

    if (offset === 0x4d) {
      pendingSchwa = false;
      lastConsonantLen = 0;
      continue;
    }

    if (offset === 0x01 || offset === 0x02) {
      flushSchwa(true);
      lastConsonantLen = 0;
      out += 'n';
      continue;
    }

    if (offset === 0x03) {
      flushSchwa(true);
      lastConsonantLen = 0;
      out += 'h';
    }
  }

  flushSchwa(false);
  return out;
}

const VOICE_LOANWORD_ALIASES: Record<string, string> = {
  opan: 'open',
  opana: 'open',
  oppan: 'open',
  opn: 'open',
  wopan: 'open',
  klos: 'close',
  kloz: 'close',
  kloj: 'close',
  klosa: 'close',
  sho: 'show',
  shau: 'show',
  shou: 'show',
  viyu: 'view',
  vyu: 'view',
  vew: 'view',
  mai: 'my',
  may: 'my',
  maay: 'my',
  maai: 'my',
  maia: 'my',
  kart: 'cart',
  kaart: 'cart',
  karta: 'cart',
  kartt: 'cart',
  karat: 'cart',
  baig: 'bag',
  beg: 'bag',
  beeg: 'bag',
  byag: 'bag',
  bagg: 'bag',
  baag: 'bag',
  pek: 'bag',
  aid: 'add',
  ed: 'add',
  aad: 'add',
  tu: 'to',
  stor: 'store',
  stora: 'store',
  staur: 'store',
  stors: 'stores',
  staurs: 'stores',
  shap: 'shop',
  shaps: 'shops',
  traiyal: 'trial',
  triyal: 'trial',
  trayal: 'trial',
  trayl: 'trial',
  rum: 'room',
  ruum: 'room',
  parint: 'print',
  prent: 'print',
  preent: 'print',
  bil: 'bill',
  beel: 'bill',
  pil: 'bill',
  invois: 'invoice',
  invoys: 'invoice',
  inavois: 'invoice',
  envois: 'invoice',
  daark: 'dark',
  lait: 'light',
  layt: 'light',
  mod: 'mode',
  modh: 'mode',
  thim: 'theme',
  theem: 'theme',
  logina: 'login',
  lagin: 'login',
  logaut: 'logout',
  lagaut: 'logout',
  vhatsap: 'whatsapp',
  vhatsep: 'whatsapp',
  vhotsaip: 'whatsapp',
  watsap: 'whatsapp',
  vaatsap: 'whatsapp',
  faamili: 'family',
  femili: 'family',
  feemili: 'family',
  pairents: 'parents',
  perents: 'parents',
  sher: 'share',
  sheyar: 'share',
  raset: 'reset',
  riset: 'reset',
  klayar: 'clear',
  kliyar: 'clear',
  filtar: 'filter',
  filtars: 'filters',
  sari: 'saree',
  saari: 'saree',
  sadi: 'saree',
  saadi: 'saree',
  sariya: 'saree',
  shari: 'saree',
  sarij: 'sarees',
  saarij: 'sarees',
  kurti: 'kurta',
  sart: 'shirt',
  shart: 'shirt',
  sharts: 'shirts',
  dres: 'dress',
  dreses: 'dresses',
  linan: 'linen',
  seelk: 'silk',
  silak: 'silk',
  banaarasi: 'banarasi',
  banarsi: 'banarasi',
  benarasi: 'banarasi',
  kanchivaram: 'kanchipuram',
  kanjivaram: 'kanchipuram',
  chandani: 'chandni',
  chaandni: 'chandni',
  chauk: 'chowk',
  chok: 'chowk',
  lajapat: 'lajpat',
  laajpat: 'lajpat',
  karol: 'karol',
  bagh: 'bagh',
  sauth: 'south',
  ekstenshan: 'extension',
  ekstensan: 'extension',
  dilivar: 'deliver',
  delivar: 'deliver',
  dilevar: 'deliver',
  dilivari: 'delivery',
  istep: 'step',
  istepa: 'step',
  yupiai: 'upi',
  yupiaayi: 'upi',
  kaish: 'cash',
  kesh: 'cash',
  kash: 'cash',
  kard: 'card',
  kaard: 'card',
  risit: 'receipt',
  risiid: 'receipt',
  riseept: 'receipt',
  rasid: 'receipt',
  katalag: 'catalog',
  kaitalog: 'catalog',
  kaitelog: 'catalog',
  kyatalog: 'catalog',
  kyatalag: 'catalog',
  aplod: 'upload',
  apalod: 'upload',
  uplod: 'upload',
  ordar: 'orders',
  ordars: 'orders',
  aardar: 'orders',
  sel: 'sales',
  sels: 'sales',
  sail: 'sales',
  dokan: 'dukaan',
  dukan: 'dukaan',
  dukaanen: 'dukaans',
  khol: 'kholo',
  dikhao: 'dikhao',
  dekhao: 'dikhao',
  mina: 'meena',
  vastr: 'vastra',
  royel: 'royal',
  roiyal: 'royal',
  heritej: 'heritage',
  plij: 'please',
  pliz: 'please',
};

/**
 * Converts any multilingual transcript (including English spoken while in hi-IN/bn-IN/te-IN/etc.)
 * into clean ASCII command/search text by combining native canonical mapping, Indic phonetic
 * transliteration, and voice loanword normalization.
 */
export function transliterateToSearchableRoman(raw: string): string {
  const preMapped = canonicalizeMultilingualText(raw);
  const romanRaw = transliterateIndicToRoman(preMapped)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!romanRaw) return '';

  return romanRaw
    .split(' ')
    .map((word) => {
      if (VOICE_LOANWORD_ALIASES[word]) return VOICE_LOANWORD_ALIASES[word];
      const collapsed = word.replace(/([bcdfghjklmnpqrstvwxyz])\1+/g, '$1');
      return VOICE_LOANWORD_ALIASES[collapsed] || word;
    })
    .join(' ');
}

const QUERY_NOISE_WORDS = new Set([
  'show',
  'me',
  'find',
  'search',
  'get',
  'give',
  'for',
  'please',
  'in',
  'at',
  'from',
  'near',
  'nearby',
  'around',
  'on',
  'of',
  'the',
  'a',
  'an',
  'some',
  'all',
  'dikhao',
  'kholo',
  'batao',
  'dhundo',
  'chahiye',
  'dekhao',
  'chupinchu',
  'kaattu',
  'cheyi',
  'ke',
  'ki',
  'ka',
  'mein',
  'er',
  'se',
  'lo',
  'nu',
  'wale',
  'wali',
  'outfit',
  'outfits',
  'cloth',
  'clothes',
  'kapde',
  'store',
  'stores',
  'shop',
  'shops',
  'dukaan',
  'dukaans',
  'dukaanein',
  'boutique',
  'boutiques',
  'dokan',
  'দোকান',
  'দোকানগুলো',
  'চকের',
  'দেখাও',
  'খোলো',
  'షాపులు',
  'షాపు',
  'దుకాణాలు',
  'చూపించు',
  'दुकानें',
  'दिखाओ',
  'खोलो',
  'कपड़े',
  'கடைகள்',
  'காட்டு',
  'दुकाने',
  'दाखवा',
  'દુકાનો',
  'બતાવો',
  'ಅಂಗಡಿಗಳು',
  'ತೋರಿಸು',
  'കടകൾ',
  'കാണിക്കൂ',
]);

export function canonicalizeMultilingualText(raw: string): string {
  let out = raw;
  for (const [pattern, replacement] of REGIONAL_CANONICAL_MAP) {
    out = out.replace(pattern, ` ${replacement} `);
  }
  return out;
}

export function normalizeSearchTokens(rawQuery: string): string[] {
  const canonical = canonicalizeMultilingualText(rawQuery);
  const words = canonical
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !QUERY_NOISE_WORDS.has(w));

  return Array.from(new Set(words));
}

function tokenMatchesHaystack(token: string, haystack: string): boolean {
  if (haystack.includes(token)) return true;
  if (token.endsWith('es') && token.length > 4 && haystack.includes(token.slice(0, -2))) {
    return true;
  }
  if (token.endsWith('s') && token.length > 3 && haystack.includes(token.slice(0, -1))) {
    return true;
  }
  return false;
}

export function garmentMatchesSearch(garment: Garment, rawQuery: string): boolean {
  const tokens = normalizeSearchTokens(rawQuery);
  if (tokens.length === 0) return true;

  const haystack = [
    garment.title,
    garment.fabric,
    garment.category,
    garment.shopName,
    garment.shopArea,
    garment.description,
    garment.fabricDetails?.weave || '',
    garment.fabricDetails?.feel || '',
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((tok) => tokenMatchesHaystack(tok, haystack));
}

export function shopMatchesSearch(shop: Shop, rawQuery: string): boolean {
  const tokens = normalizeSearchTokens(rawQuery);
  if (tokens.length === 0) return true;

  const haystack = [
    shop.name,
    shop.ownerName,
    shop.marketArea,
    shop.address,
    shop.category.join(' '),
    shop.description || '',
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((tok) => tokenMatchesHaystack(tok, haystack));
}
