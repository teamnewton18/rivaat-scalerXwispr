import { Garment, Shop, UserRole } from '../types';
import {
  canonicalizeMultilingualText,
  garmentMatchesSearch,
  normalizeSearchTokens,
  shopMatchesSearch,
  transliterateToSearchableRoman,
} from './catalogSearch';
import { getLocalizedSpokenReply, getVoiceLanguageMeta, VoiceLang } from './voiceTranslations';

export type VoiceAction =
  | { type: 'THEME_DARK'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'THEME_LIGHT'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'TOGGLE_THEME'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'OPEN_LOGIN'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'LOGOUT'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'CLOSE_OVERLAY'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'PRINT_BILL'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'VIEW_INVOICE'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'OPEN_BAG'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'OPEN_TRIAL_ROOM'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | {
      type: 'SWITCH_CUSTOMER_TAB';
      tab: 'shop' | 'dukaans';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | {
      type: 'SEARCH_SHOPS';
      query: string;
      area?: string;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | { type: 'SET_AREA'; area: string; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | {
      type: 'SET_CATEGORY';
      category: string;
      query?: string;
      area?: string;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | { type: 'RESET_FILTERS'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | {
      type: 'OPEN_WHATSAPP_SHARE';
      garment?: Garment;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | { type: 'ADD_TO_BAG'; garment?: Garment; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'INSPECT_GARMENT'; garment: Garment; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | { type: 'OPEN_SHOP'; shop: Shop; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | {
      type: 'SEARCH_QUERY';
      query: string;
      area?: string;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | {
      type: 'SWITCH_SHOP_TAB';
      tab: 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | { type: 'SHOP_QUICK_UPLOAD'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | {
      type: 'SHOP_SORT';
      sortBy: 'revenue' | 'units' | 'price';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | {
      type: 'SET_DELIVERY_STEP';
      step: 'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | { type: 'ADVANCE_DELIVERY_STEP'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang }
  | {
      type: 'SET_PAYMENT_MODE';
      mode: 'cash' | 'pos_machine' | 'upi' | 'card_web';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | {
      type: 'TOGGLE_THERMAL_RECEIPT';
      visible: boolean;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
    }
  | { type: 'UNRECOGNIZED'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang };

export interface VoiceParseContext {
  currentDashboard: UserRole;
  garments: Garment[];
  shops: Shop[];
  areas: string[];
  selectedGarmentForDetails: Garment | null;
  lang?: VoiceLang;
}

interface ParsedHelpers {
  lang: VoiceLang;
  norm: string;
  romanNorm: string;
  rawTranscript: string;
  effectiveSearchText: string;
  hasCmd: (pattern: RegExp) => boolean;
  ctx: VoiceParseContext;
}

const STOP_WORDS = new Set([
  'show',
  'me',
  'open',
  'find',
  'search',
  'for',
  'please',
  'can',
  'you',
  'i',
  'want',
  'dikhao',
  'kholo',
  'batao',
  'dhundo',
  'laao',
  'dekhao',
  'chupinchu',
  'kaattu',
  'cheyi',
  'add',
  'to',
  'bag',
  'cart',
  'my',
  'the',
  'a',
  'an',
  'in',
  'at',
  'from',
  'near',
  'mein',
  'daalo',
  'karo',
  'kro',
  'kar',
  'kardo',
  'ko',
  'ka',
  'ki',
  'ke',
  'se',
  'par',
  'pe',
  'this',
  'outfit',
  'item',
  'cloth',
  'clothes',
  'whatsapp',
  'on',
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
]);

const ROLE_DISPLAY: Record<UserRole, { name: string; examples: string }> = {
  customer: {
    name: 'Customer',
    examples: '"Show sarees", "Open bag", or "Show stores in Chandni Chowk"',
  },
  shopkeeper: {
    name: 'Shopkeeper',
    examples: '"Show my sales", "Show catalog", "Open upload", or "Print bill"',
  },
  delivery: {
    name: 'Delivery Partner',
    examples: '"Step 3 bill", "Payment UPI", "Show receipt", or "Print bill"',
  },
};

const INDIC_SCRIPT_RE = /[\u0900-\u0D7F]/;
const ROMAN_REGIONAL_WORD_RE =
  /\b(dikhao|kholo|khol|karo|kardo|daalo|mein|nikalo|hatao|bhejo|badlo|batao|dhundo|laao|dekhao|batayein|dukaan|dukaans|dukaanein|dokan|samaan|rasid|kimat|bika|nakad|chupinchu|kaattu|cheyi|band|mera|meri|sab|saaf|aage|badho)\b/i;

/**
 * If the user gave plain English speech/text (no Indic script and no Roman regional words),
 * respond in English even if the selector is currently set to another Indian language.
 */
function resolveReplyLang(rawTranscript: string, selectedLang: VoiceLang): VoiceLang {
  if (selectedLang === 'en-IN') return 'en-IN';
  if (INDIC_SCRIPT_RE.test(rawTranscript)) return selectedLang;
  if (ROMAN_REGIONAL_WORD_RE.test(rawTranscript)) return selectedLang;
  return 'en-IN';
}

function normalize(text: string): string {
  return canonicalizeMultilingualText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findBestGarment(normText: string, romanText: string, garments: Garment[]): Garment | undefined {
  const combined = `${normalize(normText)} ${romanText}`.trim();
  const words = Array.from(
    new Set(combined.split(/\s+/).filter((w) => w.length >= 3 && !STOP_WORDS.has(w)))
  );
  if (words.length === 0) return undefined;

  let best: Garment | undefined;
  let bestScore = 0;

  for (const g of garments) {
    const haystack = `${g.title} ${g.fabric} ${g.category} ${g.shopName} ${g.shopArea}`.toLowerCase();
    let score = 0;
    for (const word of words) {
      if (g.title.toLowerCase().includes(word)) score += 3;
      else if (haystack.includes(word)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = g;
    }
  }

  return bestScore >= 2 ? best : undefined;
}

function findMatchingArea(norm: string, romanNorm: string, areas: string[]): string | undefined {
  const aliases: Array<[string, string]> = [
    ['lajpat', 'Lajpat Nagar'],
    ['chandni', 'Chandni Chowk'],
    ['south ex', 'South Extension'],
    ['karol', 'Karol Bagh'],
    ['greater kailash', 'Greater Kailash'],
    ['ग्रेटर कैलाश', 'Greater Kailash'],
    ['গ্রেটার কৈলাস', 'Greater Kailash'],
    ['గ్రేటర్ కైలాష్', 'Greater Kailash'],
    ['gk', 'Greater Kailash'],
    ['connaught', 'Connaught Place'],
    ['cp ', 'Connaught Place'],
    ['hauz khas', 'Hauz Khas'],
    ['saket', 'Saket'],
    ['rohini', 'Rohini'],
    ['pitampura', 'Pitampura'],
    ['rajouri', 'Rajouri Garden'],
    ['vasant kunj', 'Vasant Kunj'],
    ['dwarka', 'Dwarka'],
    ['noida', 'Noida Sector 18'],
    ['gurugram', 'Gurugram DLF'],
    ['gurgaon', 'Gurugram DLF'],
  ];

  for (const candidate of [norm, romanNorm]) {
    if (!candidate) continue;
    for (const area of areas) {
      if (candidate.includes(area.toLowerCase())) return area;
    }
    for (const [alias, canonical] of aliases) {
      if (`${candidate} `.includes(alias) && areas.includes(canonical)) return canonical;
    }
  }
  return undefined;
}

function areaToClipKey(area: string, lang: VoiceLang): string {
  if (lang !== 'en-IN') return 'area_updated';
  const lower = area.toLowerCase();
  if (lower.includes('chandni')) return 'area_chandni_chowk';
  if (lower.includes('lajpat')) return 'area_lajpat_nagar';
  if (lower.includes('south ex')) return 'area_south_ex';
  if (lower.includes('karol')) return 'area_karol_bagh';
  if (lower.includes('greater kailash')) return 'area_greater_kailash';
  return 'area_updated';
}

function findMatchingShop(norm: string, romanNorm: string, shops: Shop[]): Shop | undefined {
  for (const candidate of [norm, romanNorm]) {
    if (!candidate) continue;
    for (const shop of shops) {
      const firstTwoWords = shop.name.toLowerCase().split(' ').slice(0, 2).join(' ');
      if (candidate.includes(shop.name.toLowerCase()) || candidate.includes(firstTwoWords)) {
        return shop;
      }
    }
  }
  return undefined;
}

function buildCategoryRefineQuery(
  romanNorm: string,
  genericCategoryTokens: string[],
  matchedArea?: string
): string | undefined {
  const genericSet = new Set([...genericCategoryTokens, ...STOP_WORDS]);
  const tokens = normalizeSearchTokens(romanNorm).filter((t) => !genericSet.has(t));
  if (tokens.length > 0) return tokens.join(' ');
  return matchedArea;
}

function buildReply(lang: VoiceLang, voiceClip: string, fallbackEnglishSpoken: string): string {
  return getLocalizedSpokenReply(lang, voiceClip, fallbackEnglishSpoken);
}

function roleRestricted(activeRole: UserRole, attemptedRole: string, lang: VoiceLang): VoiceAction {
  const activeMeta = ROLE_DISPLAY[activeRole];
  return {
    type: 'UNRECOGNIZED',
    summary: `Blocked: ${attemptedRole} voice commands cannot run in ${activeMeta.name} mode. Try ${activeMeta.examples}.`,
    spokenText: buildReply(
      lang,
      'unrecognized',
      `${attemptedRole} commands are disabled in ${activeMeta.name} mode. Please try a ${activeMeta.name} voice command.`
    ),
    voiceClip: 'unrecognized',
    replyLang: lang,
  };
}

/** UI theme, auth, modal close, and active-portal bill/invoice actions */
function matchGlobalCommand({ hasCmd, lang }: ParsedHelpers): VoiceAction | null {
  if (hasCmd(/(dark mode|dark theme|night mode|andhera|kala mode|डार्क|ডার্ক|డార్క్|டார்க்|ડાર્ક|ಡಾರ್ಕ್|ഡാർക്ക്)/)) {
    return {
      type: 'THEME_DARK',
      summary: 'Switched to Dark Mode.',
      spokenText: buildReply(lang, 'theme_dark', 'Dark mode enabled.'),
      voiceClip: 'theme_dark',
    };
  }
  if (hasCmd(/(light mode|light theme|day mode|ujala|subah mode|लाइट|లైట్|லைட்|लाईट|લાઈટ|ಲೈಟ್|ലൈറ്റ്)/)) {
    return {
      type: 'THEME_LIGHT',
      summary: 'Switched to Light Mode.',
      spokenText: buildReply(lang, 'theme_light', 'Light mode enabled.'),
      voiceClip: 'theme_light',
    };
  }
  if (hasCmd(/(toggle theme|switch theme|change theme|theme badlo)/)) {
    return {
      type: 'TOGGLE_THEME',
      summary: 'Switched display theme.',
      spokenText: buildReply(lang, 'theme_toggle', 'Display theme switched.'),
      voiceClip: 'theme_toggle',
    };
  }
  if (hasCmd(/(log out|logout|sign out|bahar niklo|লগ আউট|లాగ్ అవుట్)/)) {
    return {
      type: 'LOGOUT',
      summary: 'Logged out to portal switcher.',
      spokenText: buildReply(lang, 'logout', 'Signed out back to the portal switcher.'),
      voiceClip: 'logout',
    };
  }
  if (hasCmd(/(log in|login|sign in|switch portal|portal badlo|লগ ইন|లాగిన్)/)) {
    return {
      type: 'OPEN_LOGIN',
      summary: 'Opened portal & sign-in dialog.',
      spokenText: buildReply(lang, 'open_login', 'Opening the portal switch and sign-in screen.'),
      voiceClip: 'open_login',
    };
  }
  if (
    hasCmd(/^(close|cancel|back|band karo|hatao|band)$/) ||
    hasCmd(/(close modal|close bag|close cart|band kardo|बंद करो|বন্ধ করো|మూసివేయి|மூடு|बंद करा|બંધ કરો|ಮುಚ್ಚಿ|അടയ്ക്കൂ)/)
  ) {
    return {
      type: 'CLOSE_OVERLAY',
      summary: 'Closed active view.',
      spokenText: buildReply(lang, 'close_overlay', 'Closed the active view.'),
      voiceClip: 'close_overlay',
    };
  }
  if (
    hasCmd(
      /(print (?:my |the )?(?:bill|receipt|invoice)|bill print|rasid print|bill nikalo|प्रिंट|बिल प्रिंट|বিল প্রিন্ট|প্রিন্ট|బిల్ ప్రింట్|ప్రింట్ చేయి|பில் பிரிண்ட்|બિલ પ્રિન્ટ|ಬಿಲ್ ಪ್ರಿಂಟ್|ബിൽ പ്രിന്റ്)/
    )
  ) {
    return {
      type: 'PRINT_BILL',
      summary: 'Opening printable invoice.',
      spokenText: buildReply(lang, 'print_bill', 'Your invoice is ready. Opening print view now.'),
      voiceClip: 'print_bill',
    };
  }
  if (hasCmd(/((?:view|show|open|check) (?:my |the )?(?:invoice|bill)|invoice dikhao|bill dikhao|ইনভয়েস|బిల్ చూపించు)/)) {
    return {
      type: 'VIEW_INVOICE',
      summary: 'Opening digital invoice.',
      spokenText: buildReply(lang, 'view_invoice', 'Opening your digital invoice.'),
      voiceClip: 'view_invoice',
    };
  }
  return null;
}

/** Delivery Partner (Rider) exclusive commands */
function matchDeliveryCommand({ hasCmd, lang }: ParsedHelpers): VoiceAction | null {
  if (hasCmd(/(step 1|pickup|pick up|collect|স্টেপ ১|స్టెప్ 1|स्टेप 1)/)) {
    return {
      type: 'SET_DELIVERY_STEP',
      step: 'pickup',
      summary: 'Opened Step 1: Multi-Shop Pickup.',
      spokenText: buildReply(lang, 'delivery_step1', 'Opened Step 1, multi-shop pickup itinerary.'),
      voiceClip: 'delivery_step1',
    };
  }
  if (hasCmd(/(step 2|transit|ride to customer|on the way|স্টেপ ২|స్టెప్ 2|स्टेप 2)/)) {
    return {
      type: 'SET_DELIVERY_STEP',
      step: 'transit',
      summary: 'Opened Step 2: Ride to Customer.',
      spokenText: buildReply(lang, 'delivery_step2', 'Opened Step 2, customer delivery route.'),
      voiceClip: 'delivery_step2',
    };
  }
  if (hasCmd(/(step [3३३]|doorstep|spot bill|mark arrived|arrived|স্টেপ [৩3]|స్టెప్ 3|स्टेप 3|ஸ்டெப் 3|पायरी 3|સ્ટેપ 3|ಹಂತ 3|ഘട്ടം 3)/)) {
    return {
      type: 'SET_DELIVERY_STEP',
      step: 'doorstep_decision',
      summary: 'Opened Step 3: Doorstep Trial & Spot Bill.',
      spokenText: buildReply(lang, 'delivery_step3', 'Opened Step 3, doorstep trial and spot bill terminal.'),
      voiceClip: 'delivery_step3',
    };
  }
  if (hasCmd(/(step 4|return to shop|return route|shop return|স্টেপ ৪|స్టెప్ 4|स्टेप 4)/)) {
    return {
      type: 'SET_DELIVERY_STEP',
      step: 'return_to_shop',
      summary: 'Opened Step 4: Return to Shops.',
      spokenText: buildReply(lang, 'delivery_step4', 'Opened Step 4, return-to-shop route and payout summary.'),
      voiceClip: 'delivery_step4',
    };
  }
  if (hasCmd(/(next step|aage badho|continue|confirm step|পরবর্তী|తదుపరి)/)) {
    return {
      type: 'ADVANCE_DELIVERY_STEP',
      summary: 'Moved to next delivery step.',
      spokenText: buildReply(lang, 'delivery_next', 'Moved to the next delivery step.'),
      voiceClip: 'delivery_next',
    };
  }
  if (hasCmd(/(cash payment|pay (?:with |by )?cash|payment cash|^cash$|nakad|নগদ|నగదు|नकद|रॉख|રોકડ|ನಗದು|ക്യാഷ്)/)) {
    return {
      type: 'SET_PAYMENT_MODE',
      mode: 'cash',
      summary: 'Selected Cash payment mode.',
      spokenText: buildReply(lang, 'delivery_cash', 'Cash payment mode selected.'),
      voiceClip: 'delivery_cash',
    };
  }
  if (hasCmd(/(pos|card machine|swipe|card payment)/) && !hasCmd(/backup/)) {
    return {
      type: 'SET_PAYMENT_MODE',
      mode: 'pos_machine',
      summary: 'Selected Portable POS Card Machine.',
      spokenText: buildReply(lang, 'delivery_pos', 'Portable card machine POS selected.'),
      voiceClip: 'delivery_pos',
    };
  }
  if (hasCmd(/(upi|qr|gpay|phonepe|paytm|यूपीआई|ইউপিআই|యూపీఐ|யுபிஐ|યુપીઆઈ|ಯುಪಿಐ|യുപിഐ)/)) {
    return {
      type: 'SET_PAYMENT_MODE',
      mode: 'upi',
      summary: 'Selected UPI QR payment mode.',
      spokenText: buildReply(lang, 'delivery_upi', 'UPI QR payment mode selected.'),
      voiceClip: 'delivery_upi',
    };
  }
  if (hasCmd(/(backup|website card)/)) {
    return {
      type: 'SET_PAYMENT_MODE',
      mode: 'card_web',
      summary: 'Selected Website Card Backup.',
      spokenText: buildReply(lang, 'delivery_card_web', 'Website card backup mode selected.'),
      voiceClip: 'delivery_card_web',
    };
  }
  if (hasCmd(/(hide (?:the )?receipt|receipt chhupao)/)) {
    return {
      type: 'TOGGLE_THERMAL_RECEIPT',
      visible: false,
      summary: 'Hid thermal receipt preview.',
      spokenText: buildReply(lang, 'delivery_receipt_hide', 'Thermal receipt preview hidden.'),
      voiceClip: 'delivery_receipt_hide',
    };
  }
  if (hasCmd(/((?:show|view|open) (?:the |my )?receipt|thermal receipt|receipt dikhao|রসিদ|रसीद|రసీదు)/)) {
    return {
      type: 'TOGGLE_THERMAL_RECEIPT',
      visible: true,
      summary: 'Showing multi-shop thermal receipt.',
      spokenText: buildReply(lang, 'delivery_receipt_show', 'Showing the multi-shop thermal receipt.'),
      voiceClip: 'delivery_receipt_show',
    };
  }
  return null;
}

/** Shopkeeper exclusive commands */
function matchShopkeeperCommand({ hasCmd, lang }: ParsedHelpers): VoiceAction | null {
  if (hasCmd(/(sort.*price|price.*sort|kimat)/)) {
    return {
      type: 'SHOP_SORT',
      sortBy: 'price',
      summary: 'Sorted ledger by price.',
      spokenText: buildReply(lang, 'shop_sort', 'Sorted your sales ledger.'),
      voiceClip: 'shop_sort',
    };
  }
  if (hasCmd(/(sort.*unit|sort.*sold|sort.*bika|units sold)/)) {
    return {
      type: 'SHOP_SORT',
      sortBy: 'units',
      summary: 'Sorted ledger by units sold.',
      spokenText: buildReply(lang, 'shop_sort', 'Sorted your sales ledger.'),
      voiceClip: 'shop_sort',
    };
  }
  if (hasCmd(/(sort.*revenue|sort.*sales|^revenue$)/)) {
    return {
      type: 'SHOP_SORT',
      sortBy: 'revenue',
      summary: 'Sorted ledger by revenue.',
      spokenText: buildReply(lang, 'shop_sort', 'Sorted your sales ledger.'),
      voiceClip: 'shop_sort',
    };
  }
  if (hasCmd(/(quick upload|quick demo upload|demo upload|demo cloth|jaldi upload)/)) {
    return {
      type: 'SHOP_QUICK_UPLOAD',
      summary: 'Added demo outfit to your storefront catalog.',
      spokenText: buildReply(lang, 'shop_quick_upload', 'Added a new demo outfit live to your storefront catalog.'),
      voiceClip: 'shop_quick_upload',
    };
  }
  if (hasCmd(/(upload|add cloth|add outfit|add garment|new piece|naya kapda|add product|अपलोड|আপলোড|అప్ లోడ్|அப்லோட்|અપલોડ|ಅಪ್ ಲೋಡ್|അപ് ലോഡ്)/)) {
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'upload',
      summary: 'Opened Upload & Live Sync tab.',
      spokenText: buildReply(lang, 'shop_upload', 'Opened the form to upload a new outfit.'),
      voiceClip: 'shop_upload',
    };
  }
  if (hasCmd(/(\b(?:catalog|inventory|products|stock)\b|samaan dikhao|कैटलॉग|ক্যাটালগ|క్యాటలాగ్|கேட்டலாக்|कॅटलॉग|કેટલોગ|ಕ್ಯಾಟಲಾಗ್|കാറ്റലോഗ്)/)) {
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'inventory',
      summary: 'Opened Shop Catalog.',
      spokenText: buildReply(lang, 'shop_catalog', 'Opened your shop’s live storefront catalog.'),
      voiceClip: 'shop_catalog',
    };
  }
  if (hasCmd(/((?:trial|active|pending|show|open|view|my)\s+orders\b|^orders$|order list|ऑर्डर लिस्ट|অর্ডার|ఆర్డర్లు)/)) {
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'orders',
      summary: 'Opened Active Trial Orders.',
      spokenText: buildReply(lang, 'shop_orders', 'Showing active doorstep home trial orders.'),
      voiceClip: 'shop_orders',
    };
  }
  if (hasCmd(/\b(growth|insights|economy|analytics)\b/)) {
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'benefits',
      summary: 'Opened Growth Insights.',
      spokenText: buildReply(lang, 'shop_benefits', 'Opened local boutique growth insights.'),
      voiceClip: 'shop_benefits',
    };
  }
  if (hasCmd(/(\b(?:sales|sale|ledger|payout|payouts|earnings?)\b|bika|कमाई|बिक्री|সেলস|বিক্রি|సేల్స్)/)) {
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'sales_tracker',
      summary: 'Opened Sales & Ledger tab.',
      spokenText: buildReply(lang, 'shop_sales', 'Opened your shop sales and payout ledger.'),
      voiceClip: 'shop_sales',
    };
  }
  return null;
}

/** Customer storefront exclusive commands */
function matchCustomerCommand({
  lang,
  norm,
  romanNorm,
  rawTranscript,
  effectiveSearchText,
  hasCmd,
  ctx,
}: ParsedHelpers): VoiceAction | null {
  if (
    hasCmd(
      /(add to bag|add to cart|add bag|add cart|bag mein daalo|cart mein daalo|isko add|add .* (?:to )?(?:my )?(?:bag|cart)|try at home)/
    )
  ) {
    const mentioned = findBestGarment(norm, romanNorm, ctx.garments);
    const target = mentioned || ctx.selectedGarmentForDetails;
    if (target) {
      return {
        type: 'ADD_TO_BAG',
        garment: target,
        summary: `Added ${target.title} to your Bag (₹0 advance).`,
        spokenText: buildReply(lang, 'bag_added', 'Added this outfit to your bag. Your doorstep home trial is completely free.'),
        voiceClip: 'bag_added',
      };
    }
  }

  if (
    !hasCmd(/\b(add|daalo|daal|jodo|try at home)\b/) &&
    !hasCmd(/karol/) &&
    hasCmd(
      /\b(open|show|view|check|go to|mera|meri|my)\b.*\b(bag|cart)\b|\b(bag|cart)\b.*\b(open|show|view|kholo|khol|dekhao|dikhao|chupinchu|kaattu|udghada|thurakku|tereyiri)\b|^(bag|cart|my bag|my cart|bag kholo|cart kholo)$|(open bag|show bag|view bag|mera bag|bag kholo|check bag|बैग|कार्ट|ব্যাগ|কার্ট|బ్యాగ్|కార్ట్|பேக்|கார்ட்|बॅग|બેગ|ಬ್ಯಾಗ್|ബാഗ്|കാർട്ട്)/
    )
  ) {
    return {
      type: 'OPEN_BAG',
      summary: 'Opened your Home Trial Bag.',
      spokenText: buildReply(lang, 'open_bag', 'Opened your Home Trial Bag. You can book a free home trial here with zero advance payment.'),
      voiceClip: 'open_bag',
    };
  }

  if (hasCmd(/(trial room|home trial room|settle trial)/)) {
    return {
      type: 'OPEN_TRIAL_ROOM',
      summary: 'Opened Doorstep Trial Room.',
      spokenText: buildReply(lang, 'open_trial_room', 'Opened your Doorstep Trial Room.'),
      voiceClip: 'open_trial_room',
    };
  }

  if (hasCmd(/(whatsapp|ask family|ask parents|family ko bhejo|mummy|papa|share outfit|হোয়াটসঅ্যাপ|వాట్సాప్|व्हाट्सएप)/)) {
    const mentioned = findBestGarment(norm, romanNorm, ctx.garments);
    const target = ctx.selectedGarmentForDetails || mentioned || ctx.garments[0];
    return {
      type: 'OPEN_WHATSAPP_SHARE',
      garment: target,
      summary: target ? `Opened WhatsApp Family Share for ${target.title}.` : 'Opened WhatsApp Family Share.',
      spokenText: buildReply(lang, 'whatsapp_share', 'Opened WhatsApp Family Share so you can check this outfit with your family.'),
      voiceClip: 'whatsapp_share',
    };
  }

  const matchedArea = findMatchingArea(norm, romanNorm, ctx.areas);

  const matchedShop = findMatchingShop(norm, romanNorm, ctx.shops);
  if (matchedShop) {
    return {
      type: 'OPEN_SHOP',
      shop: matchedShop,
      summary: `Opened ${matchedShop.name} storefront.`,
      spokenText: buildReply(lang, 'open_shop', 'Opened boutique storefront.'),
      voiceClip: 'open_shop',
    };
  }

  const rawLower = rawTranscript.toLowerCase();
  const asksAboutStores =
    hasCmd(/\b(store|stores|shop|shops|dukaan|dukaans|dukaanein|boutique|boutiques|dokan)\b/) ||
    /(दुकान|दुकानें|দোকান|షాపులు|షాపు|దుకాణాలు|கடைகள்|दुकाने|દુકાનો|ಅಂಗಡಿಗಳು|കടകൾ)/.test(rawLower);

  if (asksAboutStores) {
    const storeQueryTokens = normalizeSearchTokens(effectiveSearchText);
    const query = matchedArea || storeQueryTokens.join(' ');
    if (query) {
      const voiceClip = matchedArea ? 'shops_in_area' : 'shops_search';
      return {
        type: 'SEARCH_SHOPS',
        query,
        area: matchedArea,
        summary: matchedArea
          ? `Showing local stores in ${matchedArea}.`
          : `Showing local stores matching "${query}".`,
        spokenText: buildReply(
          lang,
          voiceClip,
          matchedArea
            ? `Showing verified local boutiques in ${matchedArea}.`
            : 'Showing local boutiques matching your search.'
        ),
        voiceClip,
      };
    }
    return {
      type: 'SWITCH_CUSTOMER_TAB',
      tab: 'dukaans',
      summary: 'Showing Iconic Local Boutiques.',
      spokenText: buildReply(lang, 'dukaans_tab', 'Showing iconic neighborhood boutiques near you.'),
      voiceClip: 'dukaans_tab',
    };
  }

  const isDeliveryLocationIntent =
    matchedArea &&
    (hasCmd(/(deliver|delivery|location|area|pin|pincode|set area|change area)/) ||
      normalizeSearchTokens(matchedArea).join(' ') === normalizeSearchTokens(effectiveSearchText).join(' '));
  if (isDeliveryLocationIntent && matchedArea) {
    const voiceClip = areaToClipKey(matchedArea, lang);
    return {
      type: 'SET_AREA',
      area: matchedArea,
      summary: `Delivery area set to ${matchedArea}.`,
      spokenText: buildReply(
        lang,
        voiceClip,
        `Delivery area set to ${matchedArea}. Showing nearby boutiques and same-day trial availability.`
      ),
      voiceClip,
    };
  }

  if (hasCmd(/(reset filter|clear filter|clear search|all collections|show all|sab dikhao|saaf karo)/)) {
    return {
      type: 'RESET_FILTERS',
      summary: 'Showing all outfits across local shops.',
      spokenText: buildReply(lang, 'reset_filters', 'All filters cleared. Showing the full catalog.'),
      voiceClip: 'reset_filters',
    };
  }

  if (hasCmd(/(saree|sarees|banarasi|kanchipuram|katan|zari)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(effectiveSearchText, ['saree', 'sarees'], matchedArea);
    return {
      type: 'SET_CATEGORY',
      category: 'Sarees',
      query: refineQuery,
      area: matchedArea,
      summary: refineQuery ? `Filtered: Banarasi & Silk Sarees (${refineQuery}).` : 'Filtered: Banarasi & Silk Sarees.',
      spokenText: buildReply(lang, 'cat_sarees', 'Here are our handcrafted Banarasi and pure silk sarees.'),
      voiceClip: 'cat_sarees',
    };
  }
  if (hasCmd(/(kurta|kurtas|kurti|kurtis|anarkali|anarkalis|ethnic)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(
      effectiveSearchText,
      ['kurta', 'kurtas', 'kurti', 'kurtis', 'anarkali', 'anarkalis', 'ethnic'],
      matchedArea
    );
    return {
      type: 'SET_CATEGORY',
      category: 'Kurtas & Ethnic',
      query: refineQuery,
      area: matchedArea,
      summary: refineQuery ? `Filtered: Anarkalis & Kurtas (${refineQuery}).` : 'Filtered: Anarkalis & Kurtas.',
      spokenText: buildReply(lang, 'cat_kurtas', 'Showing Anarkalis and handloom kurtas.'),
      voiceClip: 'cat_kurtas',
    };
  }
  if (hasCmd(/(sherwani|blazer|blazers|suit|suits|nehru jacket|menswear)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(
      effectiveSearchText,
      ['sherwani', 'blazer', 'blazers', 'suit', 'suits', 'menswear'],
      matchedArea
    );
    return {
      type: 'SET_CATEGORY',
      category: 'Suits & Blazers',
      query: refineQuery,
      area: matchedArea,
      summary: refineQuery ? `Filtered: Men’s Sherwani & Suits (${refineQuery}).` : 'Filtered: Men’s Sherwani & Suits.',
      spokenText: buildReply(lang, 'cat_suits', 'Showing men’s sherwanis and tailored blazers.'),
      voiceClip: 'cat_suits',
    };
  }
  if (hasCmd(/(shirt|shirts|linen|casual|casuals)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(effectiveSearchText, ['shirt', 'shirts', 'casual', 'casuals'], matchedArea);
    return {
      type: 'SET_CATEGORY',
      category: 'Shirts & Casuals',
      query: refineQuery,
      area: matchedArea,
      summary: refineQuery ? `Filtered: Pure Linen & Casuals (${refineQuery}).` : 'Filtered: Pure Linen & Casuals.',
      spokenText: buildReply(lang, 'cat_shirts', 'Showing pure linen and casual shirts.'),
      voiceClip: 'cat_shirts',
    };
  }
  if (hasCmd(/(dress|dresses|maxi|gown)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(effectiveSearchText, ['dress', 'dresses'], matchedArea);
    return {
      type: 'SET_CATEGORY',
      category: 'Dresses',
      query: refineQuery,
      area: matchedArea,
      summary: refineQuery ? `Filtered: Hand-Block Dresses (${refineQuery}).` : 'Filtered: Hand-Block Dresses.',
      spokenText: buildReply(lang, 'cat_dresses', 'Showing hand-block cotton dresses.'),
      voiceClip: 'cat_dresses',
    };
  }

  if (hasCmd(/(designer outfits|explore outfits|main catalog)/)) {
    return {
      type: 'SWITCH_CUSTOMER_TAB',
      tab: 'shop',
      summary: 'Showing Designer Outfits.',
      spokenText: buildReply(lang, 'explore_tab', 'Showing the Designer Outfits storefront.'),
      voiceClip: 'explore_tab',
    };
  }

  const matchedGarment = findBestGarment(norm, romanNorm, ctx.garments);
  if (matchedGarment && hasCmd(/^(open|inspect|detail|show|dikhao|kholo)/)) {
    return {
      type: 'INSPECT_GARMENT',
      garment: matchedGarment,
      summary: `Opening ${matchedGarment.title}.`,
      spokenText: buildReply(lang, 'inspect_garment', 'Opening outfit details and high-resolution photos.'),
      voiceClip: 'inspect_garment',
    };
  }

  return null;
}

/**
 * Strictly role-isolated voice command parser with automatic English/regional voice matching.
 */
export function parseVoiceCommand(rawTranscript: string, ctx: VoiceParseContext): VoiceAction {
  const selectedLang: VoiceLang = ctx.lang || 'en-IN';
  const replyLang = resolveReplyLang(rawTranscript, selectedLang);
  const norm = normalize(rawTranscript);
  const romanNorm = transliterateToSearchableRoman(rawTranscript);
  const hasCmd = (pattern: RegExp): boolean => pattern.test(norm) || pattern.test(romanNorm);
  const effectiveSearchText = romanNorm || norm;

  const finalize = (action: VoiceAction): VoiceAction => ({ ...action, replyLang });

  if (!norm && !romanNorm) {
    return finalize({
      type: 'UNRECOGNIZED',
      summary: `No command detected. Try ${ROLE_DISPLAY[ctx.currentDashboard].examples}.`,
      spokenText: buildReply(replyLang, 'unrecognized', 'Sorry, I did not catch that.'),
      voiceClip: 'unrecognized',
    });
  }

  const helpers: ParsedHelpers = {
    lang: replyLang,
    norm,
    romanNorm,
    rawTranscript,
    effectiveSearchText,
    hasCmd,
    ctx,
  };

  // 1. Safe Global UI, Auth, and Active-Portal Invoice controls
  const globalAction = matchGlobalCommand(helpers);
  if (globalAction) return finalize(globalAction);

  // 2. Role-partitioned matchers with strict cross-role blocking
  const customerAction = matchCustomerCommand(helpers);
  const shopkeeperAction = matchShopkeeperCommand(helpers);
  const deliveryAction = matchDeliveryCommand(helpers);

  if (ctx.currentDashboard === 'customer') {
    if (customerAction) return finalize(customerAction);
    if (deliveryAction) return finalize(roleRestricted('customer', 'Delivery Partner', replyLang));
    if (shopkeeperAction) return finalize(roleRestricted('customer', 'Shopkeeper', replyLang));
  } else if (ctx.currentDashboard === 'shopkeeper') {
    if (shopkeeperAction) return finalize(shopkeeperAction);
    if (customerAction) return finalize(roleRestricted('shopkeeper', 'Customer', replyLang));
    if (deliveryAction) return finalize(roleRestricted('shopkeeper', 'Delivery Partner', replyLang));
  } else if (ctx.currentDashboard === 'delivery') {
    if (deliveryAction) return finalize(deliveryAction);
    if (customerAction) return finalize(roleRestricted('delivery', 'Customer', replyLang));
    if (shopkeeperAction) return finalize(roleRestricted('delivery', 'Shopkeeper', replyLang));
  }

  // 3. Storefront / Inventory Search Fallback (never exposed in Delivery Partner mode)
  if (ctx.currentDashboard === 'customer') {
    const queryTokens = normalizeSearchTokens(effectiveSearchText);
    const matchedArea = findMatchingArea(norm, romanNorm, ctx.areas);
    if (queryTokens.length >= 1) {
      const queryStr =
        matchedArea && !queryTokens.includes(matchedArea.toLowerCase()) ? matchedArea : queryTokens.join(' ');
      const hasCatalogHit =
        ctx.garments.some((g) => garmentMatchesSearch(g, queryStr)) ||
        ctx.shops.some((s) => shopMatchesSearch(s, queryStr));
      if (hasCatalogHit) {
        return finalize({
          type: 'SEARCH_QUERY',
          query: queryStr,
          area: matchedArea,
          summary: `Searching outfits & shops for "${queryStr}".`,
          spokenText: buildReply(replyLang, 'search_results', 'Here are the matching outfits and local boutiques.'),
          voiceClip: 'search_results',
        });
      }
    }
  } else if (ctx.currentDashboard === 'shopkeeper') {
    const queryTokens = normalizeSearchTokens(effectiveSearchText);
    if (queryTokens.length >= 1) {
      const queryStr = queryTokens.join(' ');
      const hasCatalogHit = ctx.garments.some((g) => garmentMatchesSearch(g, queryStr));
      if (hasCatalogHit) {
        return finalize({
          type: 'SEARCH_QUERY',
          query: queryStr,
          summary: `Filtering shop inventory for "${queryStr}".`,
          spokenText: buildReply(replyLang, 'search_results', 'Here are the matching outfits and local boutiques.'),
          voiceClip: 'search_results',
        });
      }
    }
  }

  const activeMeta = ROLE_DISPLAY[ctx.currentDashboard];
  return finalize({
    type: 'UNRECOGNIZED',
    summary: `Didn't catch "${rawTranscript}" in ${activeMeta.name} mode. Try ${activeMeta.examples}.`,
    spokenText: buildReply(
      replyLang,
      'unrecognized',
      `Sorry, I did not catch that in ${activeMeta.name} mode. Try ${activeMeta.examples}.`
    ),
    voiceClip: 'unrecognized',
  });
}

export function getSampleCommandsForRole(role: UserRole, lang: VoiceLang = 'en-IN'): string[] {
  return getVoiceLanguageMeta(lang).sampleChips[role] || getVoiceLanguageMeta('en-IN').sampleChips[role];
}
