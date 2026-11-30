import { Garment, Shop, TrialItem, TrialOrder, UserRole } from '../types';
import { matchAiChatbotQuery } from './aiChatResponder';
import {
  canonicalizeMultilingualText,
  extractMaxBudget,
  garmentMatchesSearch,
  normalizeIndicDigits,
  normalizeSearchTokens,
  shopMatchesSearch,
  transliterateToSearchableRoman,
} from './catalogSearch';
import {
  findAreaSmart,
  findGarmentSmart,
  findShopSmart,
  inferSemanticCategory,
  stripConversationalFiller,
} from './intentAnalyzer';
import { getLocalizedSpokenReply, getVoiceLanguageMeta, VoiceLang } from './voiceTranslations';

export type VoiceAction =
  | { type: 'THEME_DARK'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'THEME_LIGHT'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'TOGGLE_THEME'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'OPEN_LOGIN'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'LOGOUT'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'CHANGE_LANGUAGE'; targetLang: VoiceLang; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'VOICE_HELP'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'CLOSE_OVERLAY'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'PRINT_BILL'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'VIEW_INVOICE'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'OPEN_BAG'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'OPEN_TRIAL_ROOM'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | {
      type: 'SWITCH_CUSTOMER_TAB';
      tab: 'shop' | 'dukaans';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'SEARCH_SHOPS';
      query: string;
      area?: string;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | { type: 'SET_AREA'; area: string; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | {
      type: 'SET_CATEGORY';
      category: string;
      query?: string;
      area?: string;
      maxPrice?: number;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'SET_PRICE_FILTER';
      maxPrice: number;
      category?: string;
      query?: string;
      area?: string;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'SET_CUSTOMER_SORT';
      sortBy: 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'discount';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'TOGGLE_WISHLIST_VIEW';
      showSavedOnly: boolean;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'SAVE_GARMENT';
      garment: Garment;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'SELECT_VARIANT';
      garment?: Garment;
      size?: string;
      colorName?: string;
      colorHex?: string;
      addToBag?: boolean;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'REMOVE_FROM_BAG';
      garment?: Garment;
      clearAll?: boolean;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | { type: 'BOOK_HOME_TRIAL'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'PLACE_FINAL_ORDER'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'RESET_FILTERS'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | {
      type: 'OPEN_WHATSAPP_SHARE';
      garment?: Garment;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | { type: 'ADD_TO_BAG'; garment?: Garment; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'INSPECT_GARMENT'; garment: Garment; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | { type: 'OPEN_SHOP'; shop: Shop; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | {
      type: 'SEARCH_QUERY';
      query: string;
      area?: string;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'SWITCH_SHOP_TAB';
      tab: 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | { type: 'SHOP_QUICK_UPLOAD'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | {
      type: 'VOICE_FILL_UPLOAD';
      title: string;
      category: Garment['category'];
      price?: number;
      fabric?: string;
      colors?: string;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | { type: 'SHOP_PUBLISH_UPLOAD'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | {
      type: 'SHOP_SORT';
      sortBy: 'revenue' | 'units' | 'price';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'SET_DELIVERY_STEP';
      step: 'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | { type: 'ADVANCE_DELIVERY_STEP'; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean }
  | {
      type: 'DELIVERY_SET_ITEM_DECISION';
      decision: 'keep' | 'return';
      garment?: Garment;
      applyAll?: boolean;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'DELIVERY_CONFIRM_PAYMENT';
      received: boolean;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'SET_PAYMENT_MODE';
      mode: 'cash' | 'pos_machine' | 'upi' | 'card_web';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'TOGGLE_THERMAL_RECEIPT';
      visible: boolean;
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
    }
  | {
      type: 'CHAT_REPLY';
      summary: string;
      spokenText: string;
      voiceClip: string;
      replyLang?: VoiceLang;
      preferDynamicTts?: boolean;
      filterCategory?: string;
      filterQuery?: string;
      filterArea?: string;
      filterMaxPrice?: number;
    }
  | { type: 'UNRECOGNIZED'; blockedByRole?: boolean; summary: string; spokenText: string; voiceClip: string; replyLang?: VoiceLang; preferDynamicTts?: boolean };

export interface VoiceParseContext {
  currentDashboard: UserRole;
  garments: Garment[];
  shops: Shop[];
  areas: string[];
  selectedGarmentForDetails: Garment | null;
  trialItems?: TrialItem[];
  activeOrder?: TrialOrder | null;
  currentShop?: Shop;
  lang?: VoiceLang;
  isTrialRoomOpen?: boolean;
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
  'basket',
  'tote',
  'look',
  'closer',
  'details',
  'detail',
  'zoom',
  'put',
  'keep',
  'grab',
  'take',
  'buy',
  'purchase',
  'shopping',
  'help',
  'plz',
  'pls',
  'czn',
  'could',
  'would',
  'will',
  'need',
  'looking',
  'searching',
  'wear',
  'wearing',
  'try',
  'trial',
  'home',
  'something',
  'anything',
  'get',
  'give',
  'like',
  'want',
  'wanna',
  'recommend',
  'suggest',
  'outfit',
  'outfits',
  'garment',
  'garments',
  'piece',
  'pieces',
  'collection',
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
  /\b(dikhao|kholo|khol|karo|kardo|daalo|mein|nikalo|hatao|bhejo|badlo|batao|dhundo|laao|dekhao|batayein|dukaan|dukaans|dukaanein|dokan|samaan|rasid|kimat|bika|nakad|chupinchu|kaattu|cheyi|band|mera|meri|sab|saaf|aage|badho|sasta|mahanga|mehenga|andar|rupaye|rupaiye|bhasha|chuno|rakho|wapas|mil|gaya|pehle|kam|khali)\b/i;

/** Always honor the user's explicitly selected Voice Language for both text and audio output. */
function resolveReplyLang(_rawTranscript: string, selectedLang: VoiceLang): VoiceLang {
  return selectedLang;
}

function extractOrdinalIndex(rawText: string, romanNorm: string): number | null {
  const combined = `${rawText.toLowerCase()} ${romanNorm.toLowerCase()}`;
  const table: Array<[RegExp, number]> = [
    [
      /\b(?:first|1st|pahla|pahli|pehle|item\s*1|number\s*1|piece\s*1|pratham|pahila|pahili|modati|muthal|modal|modala|adyathe)\b|पहला|पहली|प्रथम|पहिला|पहिली|প্রথম|১ম|మొదటి|ఒకటవ|முதல்|ஒன்றாவது|પહેલું|પહેલી|પ્રથમ|ಮೊದಲ|೧ನೇ|ആദ്യത്തെ|ഒന്നാമത്തെ/,
      0,
    ],
    [
      /\b(?:second|2nd|doosra|doosri|dusra|dusri|item\s*2|number\s*2|piece\s*2|dwitiya|rendava|rendo|irandavathu|beejun|eradane|randamathe)\b|दूसरा|दूसरी|दुसरा|दुसरी|দ্বিতীয়|২য়|రెండవ|రెండో|இரண்டாவது|બીજું|બીજી|ಎರಡನೇ|೨ನೇ|രണ്ടാമത്തെ/,
      1,
    ],
    [
      /\b(?:third|3rd|teesra|teesri|tisra|item\s*3|number\s*3|piece\s*3|tritiya|moodava|moondravathu|trijun|moorane|moonamathe)\b|तीसरा|तीसरी|तिसरा|तिसरी|তৃতীয়|৩য়|మూడవ|మూడో|மூன்றாவது|ત્રીજું|ત્રીજી|ಮೂರನೇ|೩ನೇ|മൂന്നാമത്തെ/,
      2,
    ],
    [
      /\b(?:fourth|4th|chautha|chauthi|item\s*4|number\s*4|piece\s*4|chaturtha|nalugava|nankavathu|chothun|nalkane|nalamathe)\b|चौथा|चौथी|চতুর্থ|৪র্থ|నాలుగవ|నాలుగో|நான்காவது|ચોથું|ચોથી|ನಾಲ್ಕನೇ|ನಾಲಕ್ಕನೇ|നാലാമത്തെ/,
      3,
    ],
    [
      /\b(?:fifth|5th|panchva|item\s*5|number\s*5|piece\s*5|pancham|aidava|aindavathu|panchmun|aidane|anchamathe)\b|पांचवा|पाँचवा|पाचवा|পঞ্চম|৫ম|ఐదవ|ఐదో|ஐந்தாவது|પાંચમું|પાંચમી|ಐದನೇ|അഞ്ചാമത്തെ/,
      4,
    ],
  ];
  for (const [pat, idx] of table) {
    if (pat.test(combined)) return idx;
  }
  return null;
}

function normalize(text: string): string {
  return canonicalizeMultilingualText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findBestGarment(normText: string, romanText: string, garments: Garment[]): Garment | undefined {
  return findGarmentSmart(normText, romanText, garments, STOP_WORDS);
}

function findMatchingArea(norm: string, romanNorm: string, areas: string[], rawTranscript = ''): string | undefined {
  return findAreaSmart(rawTranscript || norm, norm, romanNorm, areas);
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
  return findShopSmart(norm, romanNorm, shops);
}

function buildCategoryRefineQuery(
  romanNorm: string,
  genericCategoryTokens: string[],
  matchedArea: string | undefined,
  garments: Garment[],
  category: Garment['category']
): string | undefined {
  const areaTokens = matchedArea ? matchedArea.toLowerCase().split(/\s+/) : [];
  const genericSet = new Set([...genericCategoryTokens, ...STOP_WORDS, ...areaTokens]);
  const inCategory = garments.filter((g) => g.category === category);
  const tokens = normalizeSearchTokens(romanNorm).filter(
    (t) =>
      !genericSet.has(t) &&
      !/^\d+$/.test(t) &&
      inCategory.some((g) => garmentMatchesSearch(g, t))
  );
  if (tokens.length > 0) return tokens.join(' ');
  return matchedArea;
}

function buildReply(lang: VoiceLang, voiceClip: string, fallbackEnglishSpoken: string): string {
  return getLocalizedSpokenReply(lang, voiceClip, fallbackEnglishSpoken);
}

function roleRestricted(activeRole: UserRole, attemptedRole: string, lang: VoiceLang): VoiceAction {
  const activeMeta = ROLE_DISPLAY[activeRole];
  const localizedSummary =
    lang === 'hi-IN'
      ? `अमान्य कमांड: ${attemptedRole} के कमांड वर्तमान मोड में नहीं चल सकते। साड़ी दिखाओ, बैग खोलो या बिल प्रिंट करो बोलें।`
      : lang === 'hinglish'
      ? `Blocked: ${attemptedRole} commands is mode mein nahi chal sakte.`
      : lang !== 'en-IN'
      ? buildReply(
          lang,
          'role_blocked',
          `Blocked: ${attemptedRole} voice commands cannot run in ${activeMeta.name} mode.`
        )
      : `Blocked: ${attemptedRole} voice commands cannot run in ${activeMeta.name} mode. Try ${activeMeta.examples}.`;
  return {
    type: 'UNRECOGNIZED',
    blockedByRole: true,
    summary: localizedSummary,
    spokenText:
      lang !== 'en-IN'
        ? localizedSummary
        : buildReply(
            lang,
            'unrecognized',
            `${attemptedRole} commands are disabled in ${activeMeta.name} mode. Please try a ${activeMeta.name} voice command.`
          ),
    voiceClip: 'unrecognized',
    replyLang: lang,
  };
}

const COLOR_VOCAB: Array<{ pattern: RegExp; name: string; hex: string }> = [
  { pattern: /\b(maroon|burgundy|wine)\b|मैरून/, name: 'Maroon', hex: '#800020' },
  { pattern: /\b(crimson|laal|red)\b|लाल/, name: 'Red', hex: '#DC2626' },
  { pattern: /\b(emerald|green|hara)\b|हरा/, name: 'Emerald', hex: '#047857' },
  { pattern: /\b(gold|golden|mustard|yellow|peela|zari)\b|सुनहरा|पीला/, name: 'Gold', hex: '#D97706' },
  { pattern: /\b(navy|blue|royal blue|neela)\b|नीला/, name: 'Navy', hex: '#1E3A8A' },
  { pattern: /\b(ivory|white|cream|off white|safed)\b|सफ़ेद|सफेद/, name: 'Ivory', hex: '#F8FAFC' },
  { pattern: /\b(black|kala|charcoal)\b|काला/, name: 'Black', hex: '#111827' },
];

const SIZE_ALIASES: Array<[RegExp, string]> = [
  [/\bfree\s*size\b/, 'Free Size'],
  [/\b(?:extra\s*large|xxl)\b/, 'XXL'],
  [/\b(?:xl|extra large)\b/, 'XL'],
  [/\b(?:large|size\s*l)\b/, 'L'],
  [/\b(?:medium|size\s*m)\b/, 'M'],
  [/\b(?:small|size\s*s)\b/, 'S'],
  [/\bsize\s*(38|40|42|44)\b/, '$1'],
];

function extractColorAndSize(
  norm: string,
  romanNorm: string,
  garment?: Garment
): { size?: string; colorName?: string; colorHex?: string } {
  const combined = `${norm} ${romanNorm}`.toLowerCase();
  let colorName: string | undefined;
  let colorHex: string | undefined;

  for (const c of COLOR_VOCAB) {
    if (c.pattern.test(combined)) {
      colorName = c.name;
      colorHex = c.hex;
      break;
    }
  }

  let size: string | undefined;
  for (const [pat, mapped] of SIZE_ALIASES) {
    const m = combined.match(pat);
    if (m) {
      size = mapped === '$1' ? m[1] : mapped;
      break;
    }
  }

  if (size && garment?.sizes?.length) {
    const exact = garment.sizes.find((s) => s.toLowerCase() === size!.toLowerCase());
    if (exact) size = exact;
  }

  if (colorHex && garment?.colors?.length) {
    const exact = garment.colors.find((c) => c.toLowerCase() === colorHex!.toLowerCase());
    if (exact) colorHex = exact;
  }

  return { size, colorName, colorHex };
}

function detectLanguageTarget(norm: string, romanNorm: string): VoiceLang | null {
  const combined = `${norm} ${romanNorm}`.toLowerCase();
  const hasSwitchContext =
    /\b(switch|change|set|use|speak|talk|reply|respond|translate|convert|prefer|interface|ui|app|language|bhasha|mode|mein|bolo|baat)\b/.test(
      combined
    ) ||
    /^(english|hinglish|hindi|bengali|telugu|tamil|marathi|gujarati|kannada|malayalam)$/.test(combined.trim());
  if (!hasSwitchContext) return null;

  if (/\bhinglish\b/.test(combined)) return 'hinglish';
  if (/\bhindi\b/.test(combined)) return 'hi-IN';
  if (/\bbengali\b/.test(combined)) return 'bn-IN';
  if (/\btelugu\b/.test(combined)) return 'te-IN';
  if (/\btamil\b/.test(combined)) return 'ta-IN';
  if (/\bmarathi\b/.test(combined)) return 'mr-IN';
  if (/\bgujarati\b/.test(combined)) return 'gu-IN';
  if (/\bkannada\b/.test(combined)) return 'kn-IN';
  if (/\bmalayalam\b/.test(combined)) return 'ml-IN';
  if (/\benglish\b/.test(combined)) return 'en-IN';
  return null;
}

function parseShopkeeperUploadDictation(
  rawTranscript: string,
  norm: string,
  romanNorm: string
): {
  title: string;
  category: Garment['category'];
  price?: number;
  fabric?: string;
  colors?: string;
} | null {
  const combined = `${norm} ${romanNorm}`.toLowerCase();
  const asciiNumStr = normalizeIndicDigits(`${rawTranscript} ${romanNorm}`).replace(/,/g, '');
  const priceMatch = asciiNumStr.match(/\b(\d{3,6})\b/);
  const price = priceMatch ? Math.min(500000, Math.max(100, Number(priceMatch[1]))) : undefined;

  let category: Garment['category'] = 'Sarees';
  if (/\b(kurta|kurti|anarkali)\b/.test(combined)) category = 'Kurtas & Ethnic';
  else if (/\b(sherwani|blazer|suit|nehru|jacket)\b/.test(combined)) category = 'Suits & Blazers';
  else if (/\b(shirt|casual)\b/.test(combined)) category = 'Shirts & Casuals';
  else if (/\b(dress|gown|maxi)\b/.test(combined)) category = 'Dresses';
  else if (/\b(kids|child|baby|lehenga choli kids)\b/.test(combined)) category = 'Kids Wear';

  let fabric = 'Pure Handloom Silk';
  if (/\b(banarasi|katan|zari)\b/.test(combined)) fabric = 'Pure Katan Silk';
  else if (/\b(tussar|kantha)\b/.test(combined)) fabric = 'Wild Tussar Ghicha Silk';
  else if (/\b(chikankari|lucknowi|georgette)\b/.test(combined)) fabric = 'Hand-Embroidered Cotton';
  else if (/\b(linen)\b/.test(combined)) fabric = '100% Pure Linen';
  else if (/\b(velvet)\b/.test(combined)) fabric = 'Micro Velvet Silk Blend';
  else if (/\b(cotton|malmal|block)\b/.test(combined)) fabric = 'Hand-Block Cotton';
  else if (/\b(silk|resham|kanchipuram)\b/.test(combined)) fabric = 'Pure Handloom Silk';

  const { colorHex } = extractColorAndSize(norm, romanNorm);

  const boilerplate = new Set([
    'upload',
    'add',
    'new',
    'piece',
    'cloth',
    'clothes',
    'outfit',
    'garment',
    'product',
    'item',
    'dictate',
    'naya',
    'kapda',
    'karo',
    'kardo',
    'for',
    'at',
    'of',
    'in',
    'the',
    'a',
    'an',
    'with',
    'price',
    'rupees',
    'rupaye',
    'rupaiye',
    'rs',
    'inr',
    'to',
    'catalog',
    'store',
    'form',
    'open',
    'tab',
    'please',
  ]);

  const rawWords = normalizeIndicDigits(canonicalizeMultilingualText(rawTranscript))
    .replace(/₹/g, ' ')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w && !boilerplate.has(w.toLowerCase()) && !/^\d+$/.test(w));

  if (rawWords.length < 2 && !price) {
    return null;
  }

  const title =
    rawWords.length > 0
      ? rawWords.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      : `Boutique ${category} Piece`;

  return {
    title,
    category,
    price,
    fabric,
    colors: colorHex ? `${colorHex}, #D97706` : undefined,
  };
}

/** UI theme, auth, modal close, language switch, help, and active-portal bill/invoice actions */
function matchGlobalCommand({ hasCmd, lang, norm, romanNorm, ctx }: ParsedHelpers): VoiceAction | null {
  const targetLang = detectLanguageTarget(norm, romanNorm);
  if (targetLang) {
    const meta = getVoiceLanguageMeta(targetLang);
    return {
      type: 'CHANGE_LANGUAGE',
      targetLang,
      summary: `Switched language to ${meta.englishName} (${meta.nativeName}).`,
      spokenText: buildReply(targetLang, 'lang_switched', `Switched voice and app language to ${meta.englishName}.`),
      voiceClip: 'lang_switched',
      replyLang: targetLang,
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/\b(what can i say|voice commands|command list|voice examples|what can you understand|kya bol sakta|madad)\b|^help$/)) {
    const activeMeta = ROLE_DISPLAY[ctx.currentDashboard];
    return {
      type: 'VOICE_HELP',
      summary: `${activeMeta.name} voice examples: ${activeMeta.examples}`,
      spokenText: buildReply(lang, 'voice_help', `In ${activeMeta.name} mode you can say ${activeMeta.examples}.`),
      voiceClip: 'voice_help',
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/(dark mode|dark theme|night mode|night theme|turn on dark|\b(?:make|switch|turn|set|change)\b.*?\b(?:screen|theme|mode|app|display|ui)\b.*?\b(?:dark|night)\b|\b(?:theme|mode)\b.*\b(?:dark|night)\b|too bright|dim ui|andhera|kala mode|डार्क|ডার্ক|డార్క్|டார்க்|ડાર્ક|ಡಾರ್ಕ್|ഡാർക്ക്)/)) {
    return {
      type: 'THEME_DARK',
      summary: 'Switched to Dark Mode.',
      spokenText: buildReply(lang, 'theme_dark', 'Dark mode enabled.'),
      voiceClip: 'theme_dark',
    };
  }
  if (hasCmd(/(light mode|light theme|day mode|daytime theme|turn on light|\b(?:make|switch|turn|set|change)\b.*?\b(?:screen|theme|mode|app|display|ui)\b.*?\b(?:light|day|bright)\b|\b(?:theme|mode)\b.*\b(?:light|day|bright)\b|bright mode|ujala|subah mode|लाइट|లైట్|லைட்|लाईट|લાઈટ|ಲೈಟ್|ലൈറ്റ്)/)) {
    return {
      type: 'THEME_LIGHT',
      summary: 'Switched to Light Mode.',
      spokenText: buildReply(lang, 'theme_light', 'Light mode enabled.'),
      voiceClip: 'theme_light',
    };
  }
  if (hasCmd(/(toggle theme|switch theme|change theme|swap theme|theme badlo)/)) {
    return {
      type: 'TOGGLE_THEME',
      summary: 'Switched display theme.',
      spokenText: buildReply(lang, 'theme_toggle', 'Display theme switched.'),
      voiceClip: 'theme_toggle',
    };
  }
  if (hasCmd(/(log out|logout|sign out|leave account|exit account|bahar niklo|लॉग आउट|लॉगआउट|লগ আউট|లాగ్ అవుట్|லாக் அவுட்|લોગ આઉટ|ಲಾಗ್ ಔಟ್|ലോഗ് ഔട്ട്)/)) {
    return {
      type: 'LOGOUT',
      summary: 'Logged out to portal switcher.',
      spokenText: buildReply(lang, 'logout', 'Signed out back to the portal switcher.'),
      voiceClip: 'logout',
    };
  }
  if (hasCmd(/(log in|login|sign in|switch portal|switch account|change role|portal badlo|लॉग इन|लॉगिन|লগ ইন|లాగిన్|லாக் இன்|લોગ ઇન|ಲಾಗ್ ಇನ್|ലോഗിൻ)/)) {
    return {
      type: 'OPEN_LOGIN',
      summary: 'Opened portal & sign-in dialog.',
      spokenText: buildReply(lang, 'open_login', 'Opening the portal switch and sign-in screen.'),
      voiceClip: 'open_login',
    };
  }
  if (
    hasCmd(/^(close|cancel|back|dismiss|exit|never mind|go back|band karo|hatao|band)$/) ||
    hasCmd(/(close (?:modal|popup|drawer|this|it|bag|cart)|shut (?:this|popup|modal)|dismiss (?:this|popup|modal)|band kardo|बंद करो|বন্ধ করো|మూసివేయి|மூடு|बंद करा|બંધ કરો|ಮುಚ್ಚಿ|അടയ്ക്കൂ)/)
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
      /(print (?:out )?(?:my |the )?(?:bill|receipt|invoice)|printout.*(?:bill|invoice)|\bprint\b.*\b(?:bill|invoice|receipt)\b|\b(?:bill|invoice|receipt)\b.*\bprint\b|bill print|rasid print|bill nikalo|प्रिंट|बिल प्रिंट|বিল প্রিন্ট|প্রিন্ট|బిల్ ప్రింట్|ప్రింట్ చేయి|பில் பிரிண்ட்|બિલ પ્રિન્ટ|ಬಿಲ್ ಪ್ರಿಂಟ್|ബിൽ പ്രിന്റ്)/
    )
  ) {
    return {
      type: 'PRINT_BILL',
      summary: 'Opening printable invoice.',
      spokenText: buildReply(lang, 'print_bill', 'Your invoice is ready. Opening print view now.'),
      voiceClip: 'print_bill',
    };
  }
  if (hasCmd(/((?:view|show|open|check|see|inspect) (?:my |the )?(?:invoice|bill|digital bill)|\b(?:invoice|bill)\b.*\b(?:view|show|open|check|see)\b|invoice dikhao|bill dikhao|ইনভয়েস|బిల్ చూపించు)/)) {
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
function matchDeliveryCommand({ hasCmd, lang, rawTranscript, norm, romanNorm, ctx }: ParsedHelpers): VoiceAction | null {
  if (hasCmd(/(step 1|pickup itinerary|shop pickups|pickups tab|collect from shops|স্টেপ ১|స్టెప్ 1|स्टेप 1|पहला कदम|पिकअप)|\bpick up\b|\bpickup\b/)) {
    return {
      type: 'SET_DELIVERY_STEP',
      step: 'pickup',
      summary: 'Opened Step 1: Multi-Shop Pickup.',
      spokenText: buildReply(lang, 'delivery_step1', 'Opened Step 1, multi-shop pickup itinerary.'),
      voiceClip: 'delivery_step1',
    };
  }
  if (hasCmd(/(step 2|transit|ride to customer|en route|on the way|route to customer|স্টেপ ২|స్టెప్ 2|स्टेप 2|दूसरा कदम|रास्ता)/)) {
    return {
      type: 'SET_DELIVERY_STEP',
      step: 'transit',
      summary: 'Opened Step 2: Ride to Customer.',
      spokenText: buildReply(lang, 'delivery_step2', 'Opened Step 2, customer delivery route.'),
      voiceClip: 'delivery_step2',
    };
  }
  if (hasCmd(/(step [3३३]|doorstep decision|doorstep trial|spot bill|mark arrived|arrived|customer is trying|স্টেপ [৩3]|స్టెప్ 3|स्टेप 3|तीसरा कदम|ஸ்டெப் 3|पायरी 3|સ્ટેપ 3|ಹಂತ 3|ഘട്ടം 3)/)) {
    return {
      type: 'SET_DELIVERY_STEP',
      step: 'doorstep_decision',
      summary: 'Opened Step 3: Doorstep Trial & Spot Bill.',
      spokenText: buildReply(lang, 'delivery_step3', 'Opened Step 3, doorstep trial and spot bill terminal.'),
      voiceClip: 'delivery_step3',
    };
  }
  if (hasCmd(/(step 4|return to shop|return to boutiques|return route|shop return|return trip|স্টেপ ৪|స్టెప్ 4|स्टेप 4|चौथा कदम|दुकान वापसी)/)) {
    return {
      type: 'SET_DELIVERY_STEP',
      step: 'return_to_shop',
      summary: 'Opened Step 4: Return to Shops.',
      spokenText: buildReply(lang, 'delivery_step4', 'Opened Step 4, return-to-shop route and payout summary.'),
      voiceClip: 'delivery_step4',
    };
  }
  if (hasCmd(/(next step|move forward|move on|proceed next|aage badho|confirm step|finish collection|complete return|अगला कदम|आगे बढ़ो|পরবর্তী|తదుపరి)/)) {
    return {
      type: 'ADVANCE_DELIVERY_STEP',
      summary: 'Moved to next delivery step.',
      spokenText: buildReply(lang, 'delivery_next', 'Moved to the next delivery step.'),
      voiceClip: 'delivery_next',
    };
  }
  if (hasCmd(/\b(keep all|mark all kept|customer kept everything|buyer bought everything|bought all|sab keep|sabhi rakho|sab rakh|all kept)\b|सब रखो|सभी रखो/)) {
    return {
      type: 'DELIVERY_SET_ITEM_DECISION',
      decision: 'keep',
      applyAll: true,
      summary: 'Marked all trial items as Kept.',
      spokenText: buildReply(lang, 'delivery_item_kept', 'Marked all picked items as kept by customer.'),
      voiceClip: 'delivery_item_kept',
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/\b(return all|mark all return|rejected all|nobody kept|nothing kept|sab return|sab wapas)\b|सब वापस|सभी वापस/)) {
    return {
      type: 'DELIVERY_SET_ITEM_DECISION',
      decision: 'return',
      applyAll: true,
      summary: 'Marked all trial items for Return.',
      spokenText: buildReply(lang, 'delivery_item_returned', 'Marked all picked items for store return.'),
      voiceClip: 'delivery_item_returned',
      preferDynamicTts: true,
    };
  }
  if (
    hasCmd(
      /\b(mark|customer)\b.*\b(kept|keep|return|returning)\b|\b(keep|return)\b.*\b(saree|kurta|jacket|shirt|dress|item|piece|first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th)\b|\b(saree|kurta|jacket|shirt|dress|item|piece|first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th)\b.*\b(keep|kept|return|returning)\b|रखो|वापस|রাখো|ফেরত|ఉంచు|రిటర్న్|வை|திரும்ப|ठेवा|परत|રાખો|પરત|ಇರಿಸಿ|ಹಿಂತಿರುಗಿಸಿ|സൂക്ഷിക്കുക|തിരികെ/
    )
  ) {
    const isReturn = hasCmd(/\b(return|returning|wapas)\b|वापस|ফেরত|రిటర్న్|திரும்ப|परत|પરત|ಹಿಂತಿರುಗಿಸಿ|തിരികെ/);
    const decision: 'keep' | 'return' = isReturn ? 'return' : 'keep';
    const ord = extractOrdinalIndex(rawTranscript, romanNorm);
    const target = findBestGarment(norm, romanNorm, ctx.garments) || (ord !== null ? ctx.garments[ord] : undefined);
    if (target) {
      return {
        type: 'DELIVERY_SET_ITEM_DECISION',
        decision,
        garment: target,
        summary: `Marked ${target.title} as ${isReturn ? 'Returned' : 'Kept'}.`,
        spokenText: buildReply(
          lang,
          isReturn ? 'delivery_item_returned' : 'delivery_item_kept',
          lang === 'hi-IN'
            ? `${target.title} को ${isReturn ? 'वापसी' : 'रखा गया'} के रूप में चिह्नित किया गया।`
            : `Marked ${target.title} as ${isReturn ? 'returned to boutique' : 'kept by customer'}.`
        ),
        voiceClip: isReturn ? 'delivery_item_returned' : 'delivery_item_kept',
        preferDynamicTts: true,
      };
    }
  }
  if (
    hasCmd(
      /\b(payment received|confirm payment|cash collected|collected payment|got the money|got cash|upi received|payment done|payment mil gaya|paise mil gaye|received payment)\b/
    )
  ) {
    return {
      type: 'DELIVERY_CONFIRM_PAYMENT',
      received: true,
      summary: 'Confirmed doorstep payment received.',
      spokenText: buildReply(lang, 'delivery_payment_done', 'Confirmed doorstep payment received.'),
      voiceClip: 'delivery_payment_done',
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/(cash payment|pay (?:with |by |via )?cash|payment cash|\bcash\b.*\b(?:select|choose|mode|payment)\b|^cash$|nakad|নগদ|నగదు|ரொக்கம்|नकद|रोख|રોકડ|ನಗದು|ക്യാഷ്)/)) {
    return {
      type: 'SET_PAYMENT_MODE',
      mode: 'cash',
      summary: 'Selected Cash payment mode.',
      spokenText: buildReply(lang, 'delivery_cash', 'Cash payment mode selected.'),
      voiceClip: 'delivery_cash',
    };
  }
  if (hasCmd(/(pos|card machine|swipe|card payment|debit card|credit card|पीओएस|பீஓஎஸ்|ಪಿಒಎಸ್|പിഒഎസ്)/) && !hasCmd(/backup/)) {
    return {
      type: 'SET_PAYMENT_MODE',
      mode: 'pos_machine',
      summary: 'Selected Portable POS Card Machine.',
      spokenText: buildReply(lang, 'delivery_pos', 'Portable card machine POS selected.'),
      voiceClip: 'delivery_pos',
    };
  }
  if (hasCmd(/(upi|scan qr|\bqr\b|gpay|google pay|phonepe|paytm|यूपीआई|ইউপিআই|యూపీఐ|யுபிஐ|યુપીઆઈ|ಯುಪಿಐ|യുപിഐ)/)) {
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
function matchShopkeeperCommand({ hasCmd, lang, rawTranscript, norm, romanNorm }: ParsedHelpers): VoiceAction | null {
  if (hasCmd(/\b(publish|submit|save|launch|push|make live)\b.*\b(upload|outfit|piece|garment|listing|form|product|it)\b|\b(upload|outfit|piece|garment|listing|form|product)\b.*\b(publish|submit|save|launch|live)\b|\bpublish\b|पब्लिश|लाइव करो|सबमिट करो/)) {
    return {
      type: 'SHOP_PUBLISH_UPLOAD',
      summary: 'Publishing new outfit to live storefront.',
      spokenText: buildReply(lang, 'shop_publish_upload', 'Publishing your outfit live to the storefront catalog.'),
      voiceClip: 'shop_publish_upload',
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/(quick upload|quick demo upload|demo upload|demo cloth|jaldi upload|जल्दी अपलोड|डेमो अपलोड)/)) {
    return {
      type: 'SHOP_QUICK_UPLOAD',
      summary: 'Added demo outfit to your storefront catalog.',
      spokenText: buildReply(lang, 'shop_quick_upload', 'Added a new demo outfit live to your storefront catalog.'),
      voiceClip: 'shop_quick_upload',
    };
  }
  if (hasCmd(/(upload|add cloth|add outfit|add garment|list (?:a )?new|post (?:a )?new|new piece|naya kapda|add product|dictate|अपलोड|আপলোড|అప్ లోడ్|அப்லோட்|અપલોડ|ಅಪ್ ಲೋಡ್|അപ് ലോഡ്)/)) {
    const dictated = parseShopkeeperUploadDictation(rawTranscript, norm, romanNorm);
    if (dictated) {
      const priceLabel = dictated.price ? ` at ₹${dictated.price.toLocaleString('en-IN')}` : '';
      return {
        type: 'VOICE_FILL_UPLOAD',
        ...dictated,
        summary: `Pre-filled upload: ${dictated.title} (${dictated.category}${priceLabel}).`,
        spokenText: buildReply(
          lang,
          'shop_fill_upload',
          `Pre-filled upload form with ${dictated.title} under ${dictated.category}${priceLabel}. Say publish upload to list it live.`
        ),
        voiceClip: 'shop_fill_upload',
        preferDynamicTts: true,
      };
    }
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'upload',
      summary: 'Opened Upload & Live Sync tab.',
      spokenText: buildReply(lang, 'shop_upload', 'Opened the form to upload a new outfit.'),
      voiceClip: 'shop_upload',
    };
  }
  if (hasCmd(/(\b(?:catalog|inventory|products|stock|my listed|listed clothes)\b|samaan dikhao|कैटलॉग|ক্যাটালগ|క్యాటలాగ్|கேட்டலாக்|कॅटलॉग|કેટલોગ|ಕ್ಯಾಟಲಾಗ್|കാറ്റലോഗ്)/)) {
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'inventory',
      summary: 'Opened Shop Catalog.',
      spokenText: buildReply(lang, 'shop_catalog', 'Opened your shop’s live storefront catalog.'),
      voiceClip: 'shop_catalog',
    };
  }
  if (hasCmd(/(sort.*price|price.*sort|rank.*price|kimat)/)) {
    return {
      type: 'SHOP_SORT',
      sortBy: 'price',
      summary: 'Sorted ledger by price.',
      spokenText: buildReply(lang, 'shop_sort', 'Sorted your sales ledger.'),
      voiceClip: 'shop_sort',
    };
  }
  if (hasCmd(/(sort.*unit|sort.*sold|rank.*sold|rank.*unit|sort.*bika|units sold)/)) {
    return {
      type: 'SHOP_SORT',
      sortBy: 'units',
      summary: 'Sorted ledger by units sold.',
      spokenText: buildReply(lang, 'shop_sort', 'Sorted your sales ledger.'),
      voiceClip: 'shop_sort',
    };
  }
  if (hasCmd(/(sort.*revenue|sort.*sales|rank.*revenue|^revenue$)/)) {
    return {
      type: 'SHOP_SORT',
      sortBy: 'revenue',
      summary: 'Sorted ledger by revenue.',
      spokenText: buildReply(lang, 'shop_sort', 'Sorted your sales ledger.'),
      voiceClip: 'shop_sort',
    };
  }
  if (hasCmd(/((?:trial|active|pending|show|open|view|my|customer)\s+orders?\b|\borders?\b.*\b(?:show|open|view|dikhao|dekhao|chupinchu|kaattu|dakhva|batavo|torisu|kanikkuka)\b|\bpending trials?\b|\btrial requests?\b|^orders$|order list|ऑर्डर लिस्ट|অর্ডার|ఆర్డర్లు)/)) {
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'orders',
      summary: 'Opened Active Trial Orders.',
      spokenText: buildReply(lang, 'shop_orders', 'Showing active doorstep home trial orders.'),
      voiceClip: 'shop_orders',
    };
  }
  if (hasCmd(/\b(growth|insights|economy|analytics|store performance|shop performance)\b/)) {
    return {
      type: 'SWITCH_SHOP_TAB',
      tab: 'benefits',
      summary: 'Opened Growth Insights.',
      spokenText: buildReply(lang, 'shop_benefits', 'Opened local boutique growth insights.'),
      voiceClip: 'shop_benefits',
    };
  }
  if (hasCmd(/(\b(?:sales|sale|ledger|payout|payouts|earnings?|profit)\b|bika|कमाई|बिक्री|সেলস|বিক্রি|సేల్స్)/)) {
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
      /\b(upload|dictate|publish|quick upload|add cloth|add outfit|add garment|add product|list (?:a )?new|post (?:a )?new|naya kapda|step\s*[1-4]|next step|shop\s+pickups|pickups?\s+itinerary|pickups?\s+tab|doorstep decision|spot bill|return to boutiques|return to shops|keep all|return all|payment received|payment done|cash payment|pos|card machine|thermal receipt|sales|ledger|payout|payouts|earnings|revenue|growth|insights|analytics|catalog|inventory|active orders|pending trials)\b/
    )
  ) {
    return null;
  }

  const ordinalIdx = extractOrdinalIndex(rawTranscript, romanNorm);
  const ordinalGarment = ordinalIdx !== null ? ctx.garments[ordinalIdx] : undefined;

  const matchedArea = findMatchingArea(norm, romanNorm, ctx.areas, rawTranscript);
  const maxPrice = extractMaxBudget(rawTranscript, romanNorm);

  const variantInfo = extractColorAndSize(
    norm,
    romanNorm,
    ctx.selectedGarmentForDetails || findBestGarment(norm, romanNorm, ctx.garments) || ordinalGarment
  );
  const wantsAddToBag = hasCmd(
    /(\b(?:add|put|keep|grab|book)\b.*\b(?:bag|cart|basket|tote|home trial|trial)\b|\b(?:bag|cart|basket|tote|home trial|trial)\b.*\b(?:add|put|daalo|daal|jodo|rakho)\b|\b(?:first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|saree|kurta|shirt|dress|jacket|blazer|anarkali)\b.*\badd\b|add to bag|add to cart|add bag|add cart|bag mein daalo|cart mein daalo|isko add|try at home|\bgrab\b.*\b(?:saree|kurta|shirt|dress|jacket|blazer|anarkali)\b|बैग में डालो|कार्ट में डालो|बैग में जोड़ो|कार्ट में जोड़ो)/
  );
  const wantsVariantPick =
    Boolean(variantInfo.size || variantInfo.colorHex) &&
    (wantsAddToBag ||
      hasCmd(/\b(select|choose|pick|set|change|size|color|colour|chuno)\b|साइज़|रंग/) ||
      Boolean(ctx.selectedGarmentForDetails));

  if (wantsVariantPick) {
    const mentioned = findBestGarment(norm, romanNorm, ctx.garments);
    const target = mentioned || ordinalGarment || ctx.selectedGarmentForDetails;
    if (target || ctx.selectedGarmentForDetails) {
      const descParts = [variantInfo.size ? `Size ${variantInfo.size}` : '', variantInfo.colorName || '']
        .filter(Boolean)
        .join(' · ');
      return {
        type: 'SELECT_VARIANT',
        garment: target || undefined,
        size: variantInfo.size,
        colorName: variantInfo.colorName,
        colorHex: variantInfo.colorHex,
        addToBag: wantsAddToBag,
        summary: wantsAddToBag && target
          ? `Added ${target.title} (${descParts}) to your Bag.`
          : `Selected ${descParts}${target ? ` for ${target.title}` : ''}.`,
        spokenText: buildReply(
          lang,
          wantsAddToBag ? 'bag_added' : 'variant_selected',
          wantsAddToBag && target
            ? `Added ${target.title} in ${descParts} to your bag.`
            : `Selected ${descParts}.`
        ),
        voiceClip: wantsAddToBag ? 'bag_added' : 'variant_selected',
        preferDynamicTts: true,
      };
    }
  }

  if (wantsAddToBag) {
    const mentioned = findBestGarment(norm, romanNorm, ctx.garments);
    const target = mentioned || ordinalGarment || ctx.selectedGarmentForDetails;
    if (target) {
      return {
        type: 'ADD_TO_BAG',
        garment: target,
        summary: `Added ${target.title} to your Bag (₹0 advance).`,
        spokenText: buildReply(lang, 'bag_added', `Added ${target.title} to your bag. Home trial is completely free.`),
        voiceClip: 'bag_added',
        preferDynamicTts: true,
      };
    }
  }

  if (hasCmd(/\b(clear bag|empty bag|clear cart|empty cart|empty basket|empty everything|remove everything|start over with an empty|bag khali karo)\b/)) {
    return {
      type: 'REMOVE_FROM_BAG',
      clearAll: true,
      summary: 'Cleared all outfits from your Home Trial Bag.',
      spokenText: buildReply(lang, 'removed_from_bag', 'Cleared all items from your home trial bag.'),
      voiceClip: 'removed_from_bag',
      preferDynamicTts: true,
    };
  }

  if (
    hasCmd(/\b(remove|delete|drop|take out|take off|hatao)\b/) &&
    (hasCmd(/\b(bag|cart|basket|tote|trial|saree|kurta|shirt|dress|jacket|blazer|anarkali|this|item)\b/) ||
      Boolean(findBestGarment(norm, romanNorm, ctx.garments)))
  ) {
    const target = findBestGarment(norm, romanNorm, ctx.garments);
    return {
      type: 'REMOVE_FROM_BAG',
      garment: target,
      summary: target ? `Removed ${target.title} from Bag.` : 'Removed item from Bag.',
      spokenText: buildReply(
        lang,
        'removed_from_bag',
        target ? `Removed ${target.title} from your bag.` : 'Removed that item from your bag.'
      ),
      voiceClip: 'removed_from_bag',
      preferDynamicTts: true,
    };
  }

  if (hasCmd(/\b(place final order|confirm final order|complete doorstep settlement|complete trial order|finalize (?:my )?(?:order|trial)|confirm clothes|final order)\b/)) {
    return {
      type: 'PLACE_FINAL_ORDER',
      summary: 'Submitting final doorstep trial order.',
      spokenText: buildReply(lang, 'order_placed', 'Confirming your final doorstep trial order.'),
      voiceClip: 'order_placed',
      preferDynamicTts: true,
    };
  }

  if (hasCmd(/\b(book|confirm|submit|place|schedule|send|buk)\b.*\b(home trial|trial booking|trial bag|trial order|rider|try on|try-on)\b|\b(home trial|trial)\b.*\b(book|confirm|submit|place|schedule|karo|koro)\b|\btrial (?:book|buk) karo\b|होम\s*ट्रायल\s*बुक|ट्रायल\s*बुक/)) {
    return {
      type: 'BOOK_HOME_TRIAL',
      summary: 'Booking your ₹0 home trial order.',
      spokenText: buildReply(lang, 'booking_trial', 'Booking your zero advance home trial order now.'),
      voiceClip: 'booking_trial',
      preferDynamicTts: true,
    };
  }

  if (
    !hasCmd(/\b(add|put|keep|grab|daalo|daal|jodo|try at home|book)\b/) &&
    !hasCmd(/karol/) &&
    hasCmd(
      /\b(open|show|view|check|see|look at|go to|proceed to|mera|meri|my)\b.*\b(bag|cart|basket|tote|picked|selected|checkout)\b|\b(bag|cart|basket|tote)\b.*\b(open|show|view|check|kholo|khol|dekhao|dikhao|chupinchu|kaattu|udghada|thurakku|tereyiri|koro|korun|cheyi|kara)\b|^(bag|cart|basket|my bag|my cart|bag kholo|cart kholo)$|(open bag|show bag|view bag|mera bag|bag kholo|check bag|बैग|कार्ट|ব্যাগ|কার্ট|బ్యాగ్|కార్ట్|பேக்|கார்ட்|बॅग|બેગ|ಬ್ಯಾಗ್|ബാഗ്|കാർട്ട്)/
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

  if (hasCmd(/\b(exit|close|hide|all)\b.*\b(saved|wishlist|favorites|favourites)\b/)) {
    return {
      type: 'TOGGLE_WISHLIST_VIEW',
      showSavedOnly: false,
      summary: 'Showing all curated outfits (exited saved view).',
      spokenText: buildReply(lang, 'reset_filters', 'Showing all outfits again.'),
      voiceClip: 'reset_filters',
    };
  }

  if (
    hasCmd(/\b(show|open|view|my)\b.*\b(saved|wishlist|favorites|favourites|liked)\b|^(wishlist|saved|favorites)$/)
  ) {
    return {
      type: 'TOGGLE_WISHLIST_VIEW',
      showSavedOnly: true,
      summary: 'Showing your saved wishlist outfits.',
      spokenText: buildReply(lang, 'wishlist_toggled', 'Showing your saved wishlist outfits.'),
      voiceClip: 'wishlist_toggled',
    };
  }

  if (hasCmd(/\b(save|bookmark|wishlist|favorite|favourite|like|pasand)\b/)) {
    const mentioned = findBestGarment(norm, romanNorm, ctx.garments);
    const target = mentioned || ctx.selectedGarmentForDetails || ctx.garments[0];
    if (target) {
      return {
        type: 'SAVE_GARMENT',
        garment: target,
        summary: `Saved ${target.title} to your Wishlist.`,
        spokenText: buildReply(lang, 'garment_saved', `Saved ${target.title} to your wishlist.`),
        voiceClip: 'garment_saved',
        preferDynamicTts: true,
      };
    }
  }

  if (
    hasCmd(
      /(\bwhatsapp\b|\b(?:ask|send|share|show|forward|bhejo|dikhao)\b.*\b(?:family|parents|relatives|sister|brother|mummy|papa|bhai|behen)\b|\b(?:family|parents|relatives)\b.*\b(?:ask|share|send|bhejo)\b|share outfit|share photo|হোয়াটসঅ্যাপ|వాట్సాప్|व्हाट्सएप)/
    )
  ) {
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

  const matchedShop = findMatchingShop(norm, romanNorm, ctx.shops);
  if (matchedShop) {
    return {
      type: 'OPEN_SHOP',
      shop: matchedShop,
      summary: `Opened ${matchedShop.name} storefront.`,
      spokenText: buildReply(lang, 'open_shop', `Opened ${matchedShop.name} storefront in ${matchedShop.marketArea}.`),
      voiceClip: 'open_shop',
      preferDynamicTts: true,
    };
  }

  const rawLower = rawTranscript.toLowerCase();
  const asksAboutStores =
    hasCmd(/\b(store|stores|shop|shops|designer|designers|atelier|ateliers|dukaan|dukaans|dukaanein|boutique|boutiques|dokan)\b/) ||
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
        preferDynamicTts: true,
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
    (hasCmd(/(deliver|delivery|location|area|pin|pincode|live in|stay in|located|address|neighborhood|locality|set area|change area|switch zone)/) ||
      normalizeSearchTokens(matchedArea).join(' ') === normalizeSearchTokens(effectiveSearchText).join(' ') ||
      /\b\d{6}\b/.test(rawLower));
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
      preferDynamicTts: lang !== 'en-IN',
    };
  }

  if (hasCmd(/(reset filter|clear filter|clear search|clear budget|all collections|show all|show everything|start fresh|sab dikhao|saaf karo)/)) {
    return {
      type: 'RESET_FILTERS',
      summary: 'Showing all outfits across local shops.',
      spokenText: buildReply(lang, 'reset_filters', 'All filters cleared. Showing the full catalog.'),
      voiceClip: 'reset_filters',
    };
  }

  if (hasCmd(/\b(lowest price|low to high|cheapest|cheap first|affordable first|cheaper first|price ascending|sort.*price|price.*sort|sasta|kam kimat|price low)\b/)) {
    return {
      type: 'SET_CUSTOMER_SORT',
      sortBy: 'price_asc',
      summary: 'Sorted outfits: Price low to high.',
      spokenText: buildReply(lang, 'sort_applied', 'Sorted outfits from lowest price to highest.'),
      voiceClip: 'sort_applied',
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/\b(highest price|high to low|most expensive|expensive first|costliest first|price descending|mehenga|mahanga|price high)\b/)) {
    return {
      type: 'SET_CUSTOMER_SORT',
      sortBy: 'price_desc',
      summary: 'Sorted outfits: Price high to low.',
      spokenText: buildReply(lang, 'sort_applied', 'Sorted outfits from highest price first.'),
      voiceClip: 'sort_applied',
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/\b(top rated|best rated|highest rated|best reviews|top reviews|sort.*rating)\b/)) {
    return {
      type: 'SET_CUSTOMER_SORT',
      sortBy: 'rating',
      summary: 'Sorted outfits by top customer rating.',
      spokenText: buildReply(lang, 'sort_applied', 'Sorted outfits by highest customer rating.'),
      voiceClip: 'sort_applied',
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/\b(best discount|highest discount|most discount|biggest deals|biggest savings|max discount|sort.*discount)\b/)) {
    return {
      type: 'SET_CUSTOMER_SORT',
      sortBy: 'discount',
      summary: 'Sorted outfits by highest discount.',
      spokenText: buildReply(lang, 'sort_applied', 'Sorted outfits by biggest savings and discount.'),
      voiceClip: 'sort_applied',
      preferDynamicTts: true,
    };
  }
  if (hasCmd(/\b(recommended sort|featured sort|default sort)\b/)) {
    return {
      type: 'SET_CUSTOMER_SORT',
      sortBy: 'featured',
      summary: 'Reset outfit sort to Recommended.',
      spokenText: buildReply(lang, 'sort_applied', 'Sorted outfits by boutique recommendations.'),
      voiceClip: 'sort_applied',
    };
  }

  const matchedGarmentInspect = ordinalGarment || findBestGarment(norm, romanNorm, ctx.garments);
  const explicitInspectVerb =
    hasCmd(/\b(inspect|zoom in|zoom into|closer look|look closer|full details|details (?:of|for)|photos (?:of|for))\b/) ||
    /^(open|inspect|detail|details|view|kholo)\b/.test(norm) ||
    hasCmd(/\b(?:खोलो|फोटो|जानकारी)\b/);
  if (
    matchedGarmentInspect &&
    (ordinalGarment !== undefined || explicitInspectVerb) &&
    !hasCmd(/\b(sarees|kurtas|blazers|shirts|dresses)\b/)
  ) {
    return {
      type: 'INSPECT_GARMENT',
      garment: matchedGarmentInspect,
      summary: `Opening ${matchedGarmentInspect.title}.`,
      spokenText: buildReply(lang, 'inspect_garment', `Opening ${matchedGarmentInspect.title} details and photos.`),
      voiceClip: 'inspect_garment',
      preferDynamicTts: true,
    };
  }

  if (hasCmd(/(saree|sarees|banarasi|kanchipuram|katan|zari)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(
      effectiveSearchText,
      ['saree', 'sarees'],
      matchedArea,
      ctx.garments,
      'Sarees'
    );
    const budgetText = maxPrice ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : '';
    return {
      type: 'SET_CATEGORY',
      category: 'Sarees',
      query: refineQuery,
      area: matchedArea,
      maxPrice,
      summary: refineQuery
        ? `Filtered: Banarasi & Silk Sarees (${refineQuery}${budgetText}).`
        : `Filtered: Banarasi & Silk Sarees${budgetText}.`,
      spokenText: buildReply(
        lang,
        maxPrice ? 'budget_filtered' : 'cat_sarees',
        maxPrice
          ? `Showing Banarasi and pure silk sarees under ₹${maxPrice.toLocaleString('en-IN')}.`
          : 'Here are our handcrafted Banarasi and pure silk sarees.'
      ),
      voiceClip: maxPrice ? 'budget_filtered' : 'cat_sarees',
      preferDynamicTts: Boolean(maxPrice || refineQuery),
    };
  }
  if (hasCmd(/(kurta|kurtas|kurti|kurtis|anarkali|anarkalis|ethnic)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(
      effectiveSearchText,
      ['kurta', 'kurtas', 'kurti', 'kurtis', 'anarkali', 'anarkalis', 'ethnic'],
      matchedArea,
      ctx.garments,
      'Kurtas & Ethnic'
    );
    const budgetText = maxPrice ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : '';
    return {
      type: 'SET_CATEGORY',
      category: 'Kurtas & Ethnic',
      query: refineQuery,
      area: matchedArea,
      maxPrice,
      summary: refineQuery
        ? `Filtered: Anarkalis & Kurtas (${refineQuery}${budgetText}).`
        : `Filtered: Anarkalis & Kurtas${budgetText}.`,
      spokenText: buildReply(
        lang,
        maxPrice ? 'budget_filtered' : 'cat_kurtas',
        maxPrice
          ? `Showing Anarkalis and handloom kurtas under ₹${maxPrice.toLocaleString('en-IN')}.`
          : 'Showing Anarkalis and handloom kurtas.'
      ),
      voiceClip: maxPrice ? 'budget_filtered' : 'cat_kurtas',
      preferDynamicTts: Boolean(maxPrice || refineQuery),
    };
  }
  if (hasCmd(/(sherwani|blazer|blazers|suit|suits|nehru jacket|menswear)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(
      effectiveSearchText,
      ['sherwani', 'blazer', 'blazers', 'suit', 'suits', 'menswear'],
      matchedArea,
      ctx.garments,
      'Suits & Blazers'
    );
    const budgetText = maxPrice ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : '';
    return {
      type: 'SET_CATEGORY',
      category: 'Suits & Blazers',
      query: refineQuery,
      area: matchedArea,
      maxPrice,
      summary: refineQuery
        ? `Filtered: Men’s Sherwani & Suits (${refineQuery}${budgetText}).`
        : `Filtered: Men’s Sherwani & Suits${budgetText}.`,
      spokenText: buildReply(
        lang,
        maxPrice ? 'budget_filtered' : 'cat_suits',
        maxPrice
          ? `Showing men’s sherwanis and blazers under ₹${maxPrice.toLocaleString('en-IN')}.`
          : 'Showing men’s sherwanis and tailored blazers.'
      ),
      voiceClip: maxPrice ? 'budget_filtered' : 'cat_suits',
      preferDynamicTts: Boolean(maxPrice || refineQuery),
    };
  }
  if (hasCmd(/(shirt|shirts|linen|casual|casuals)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(
      effectiveSearchText,
      ['shirt', 'shirts', 'casual', 'casuals'],
      matchedArea,
      ctx.garments,
      'Shirts & Casuals'
    );
    const budgetText = maxPrice ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : '';
    return {
      type: 'SET_CATEGORY',
      category: 'Shirts & Casuals',
      query: refineQuery,
      area: matchedArea,
      maxPrice,
      summary: refineQuery
        ? `Filtered: Pure Linen & Casuals (${refineQuery}${budgetText}).`
        : `Filtered: Pure Linen & Casuals${budgetText}.`,
      spokenText: buildReply(
        lang,
        maxPrice ? 'budget_filtered' : 'cat_shirts',
        maxPrice
          ? `Showing pure linen shirts under ₹${maxPrice.toLocaleString('en-IN')}.`
          : 'Showing pure linen and casual shirts.'
      ),
      voiceClip: maxPrice ? 'budget_filtered' : 'cat_shirts',
      preferDynamicTts: Boolean(maxPrice || refineQuery),
    };
  }
  if (hasCmd(/(dress|dresses|maxi|gown)/) && !hasCmd(/^(open|inspect|view)\s+/)) {
    const refineQuery = buildCategoryRefineQuery(
      effectiveSearchText,
      ['dress', 'dresses'],
      matchedArea,
      ctx.garments,
      'Dresses'
    );
    const budgetText = maxPrice ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : '';
    return {
      type: 'SET_CATEGORY',
      category: 'Dresses',
      query: refineQuery,
      area: matchedArea,
      maxPrice,
      summary: refineQuery
        ? `Filtered: Hand-Block Dresses (${refineQuery}${budgetText}).`
        : `Filtered: Hand-Block Dresses${budgetText}.`,
      spokenText: buildReply(
        lang,
        maxPrice ? 'budget_filtered' : 'cat_dresses',
        maxPrice
          ? `Showing hand-block cotton dresses under ₹${maxPrice.toLocaleString('en-IN')}.`
          : 'Showing hand-block cotton dresses.'
      ),
      voiceClip: maxPrice ? 'budget_filtered' : 'cat_dresses',
      preferDynamicTts: Boolean(maxPrice || refineQuery),
    };
  }

  if (maxPrice) {
    const budgetTokens = normalizeSearchTokens(effectiveSearchText).filter((t) => !/^\d+$/.test(t));
    const queryStr = budgetTokens.join(' ') || undefined;
    return {
      type: 'SET_PRICE_FILTER',
      maxPrice,
      query: queryStr,
      area: matchedArea,
      summary: queryStr
        ? `Filtered "${queryStr}" under ₹${maxPrice.toLocaleString('en-IN')}.`
        : `Showing outfits under ₹${maxPrice.toLocaleString('en-IN')}.`,
      spokenText: buildReply(
        lang,
        'budget_filtered',
        `Showing outfits under ₹${maxPrice.toLocaleString('en-IN')}.`
      ),
      voiceClip: 'budget_filtered',
      preferDynamicTts: true,
    };
  }

  if (hasCmd(/(designer outfits|explore outfits|main catalog|browse outfits|browse clothes|shop clothes)/)) {
    return {
      type: 'SWITCH_CUSTOMER_TAB',
      tab: 'shop',
      summary: 'Showing Designer Outfits.',
      spokenText: buildReply(lang, 'explore_tab', 'Showing the Designer Outfits storefront.'),
      voiceClip: 'explore_tab',
    };
  }

  // Fallback semantic category match for rephrased fashion queries (e.g. "bridal drape", "office formal wear")
  const inferredCat = inferSemanticCategory(`${norm} ${romanNorm}`);
  if (inferredCat) {
    const budgetText = maxPrice ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : '';
    const clipMap: Record<string, string> = {
      Sarees: 'cat_sarees',
      'Kurtas & Ethnic': 'cat_kurtas',
      'Suits & Blazers': 'cat_suits',
      'Shirts & Casuals': 'cat_shirts',
      Dresses: 'cat_dresses',
    };
    const clip = maxPrice ? 'budget_filtered' : clipMap[inferredCat] || 'search_results';
    return {
      type: 'SET_CATEGORY',
      category: inferredCat,
      area: matchedArea,
      maxPrice,
      summary: `Filtered: ${inferredCat}${budgetText}.`,
      spokenText: buildReply(
        lang,
        clip,
        `Showing ${inferredCat.toLowerCase()}${budgetText}.`
      ),
      voiceClip: clip,
      preferDynamicTts: Boolean(maxPrice),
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
  const preStripped = stripConversationalFiller(rawTranscript);
  const norm = normalize(preStripped || rawTranscript);
  const romanNorm = transliterateToSearchableRoman(preStripped || rawTranscript);
  const hasCmd = (pattern: RegExp): boolean => pattern.test(norm) || pattern.test(romanNorm);
  const effectiveSearchText = romanNorm || norm;

  const finalize = (action: VoiceAction): VoiceAction => ({
    ...action,
    replyLang: action.replyLang || replyLang,
  });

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

  // 1.5. Conversational AI Assistant & Grounded Q&A (Greetings, Policy FAQs, Product Advice, Bag/Sales Q&A)
  const chatReply = matchAiChatbotQuery(rawTranscript, norm, romanNorm, {
    currentDashboard: ctx.currentDashboard,
    garments: ctx.garments,
    shops: ctx.shops,
    areas: ctx.areas,
    selectedGarmentForDetails: ctx.selectedGarmentForDetails,
    trialItems: ctx.trialItems,
    activeOrder: ctx.activeOrder,
    currentShop: ctx.currentShop,
    lang: replyLang,
  });
  if (chatReply) {
    return finalize({
      type: 'CHAT_REPLY',
      ...chatReply,
    });
  }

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
  const unrecognizedSummary =
    replyLang === 'en-IN'
      ? `Didn't catch "${rawTranscript}" in ${activeMeta.name} mode. Try ${activeMeta.examples}.`
      : getLocalizedSpokenReply(
          replyLang,
          'unrecognized',
          `Sorry, I did not catch "${rawTranscript}".`
        );
  return finalize({
    type: 'UNRECOGNIZED',
    summary: unrecognizedSummary,
    spokenText: buildReply(
      replyLang,
      'unrecognized',
      `Sorry, I did not catch that in ${activeMeta.name} mode. Try ${activeMeta.examples}.`
    ),
    voiceClip: 'unrecognized',
  });
}

export function resolveGroqIntentToVoiceAction(
  rawTranscript: string,
  analyzed: Record<string, unknown>,
  ctx: VoiceParseContext
): VoiceAction | null {
  const intent = typeof analyzed.intent === 'string' ? analyzed.intent.trim() : '';
  if (!intent || intent === 'UNRECOGNIZED') return null;
  const replyLang = resolveReplyLang(rawTranscript, ctx.lang || 'en-IN');

  const wrap = (a: VoiceAction): VoiceAction => ({ ...a, replyLang });
  const role = ctx.currentDashboard;
  const area =
    typeof analyzed.area === 'string'
      ? findMatchingArea(analyzed.area.toLowerCase(), analyzed.area.toLowerCase(), ctx.areas, analyzed.area)
      : undefined;
  const garment =
    typeof analyzed.garmentTitle === 'string'
      ? findBestGarment(analyzed.garmentTitle.toLowerCase(), analyzed.garmentTitle.toLowerCase(), ctx.garments) ||
        ctx.selectedGarmentForDetails ||
        undefined
      : ctx.selectedGarmentForDetails || undefined;
  const shop =
    typeof analyzed.shopName === 'string'
      ? findMatchingShop(analyzed.shopName.toLowerCase(), analyzed.shopName.toLowerCase(), ctx.shops)
      : undefined;
  const maxPrice =
    typeof analyzed.maxPrice === 'number' && Number.isFinite(analyzed.maxPrice) && analyzed.maxPrice >= 100
      ? Math.round(analyzed.maxPrice)
      : undefined;
  const category = typeof analyzed.category === 'string' ? analyzed.category : undefined;
  const query = typeof analyzed.query === 'string' && analyzed.query.trim() ? analyzed.query.trim() : undefined;

  switch (intent) {
    case 'THEME_DARK':
      return wrap({ type: 'THEME_DARK', summary: 'Switched to Dark Mode.', spokenText: buildReply(replyLang, 'theme_dark', 'Dark mode enabled.'), voiceClip: 'theme_dark' });
    case 'THEME_LIGHT':
      return wrap({ type: 'THEME_LIGHT', summary: 'Switched to Light Mode.', spokenText: buildReply(replyLang, 'theme_light', 'Light mode enabled.'), voiceClip: 'theme_light' });
    case 'CLOSE_OVERLAY':
      return wrap({ type: 'CLOSE_OVERLAY', summary: 'Closed active view.', spokenText: buildReply(replyLang, 'close_overlay', 'Closed the active view.'), voiceClip: 'close_overlay' });
    case 'PRINT_BILL':
      return wrap({ type: 'PRINT_BILL', summary: 'Opening printable invoice.', spokenText: buildReply(replyLang, 'print_bill', 'Opening print view now.'), voiceClip: 'print_bill' });
    case 'VIEW_INVOICE':
      return wrap({ type: 'VIEW_INVOICE', summary: 'Opening digital invoice.', spokenText: buildReply(replyLang, 'view_invoice', 'Opening your digital invoice.'), voiceClip: 'view_invoice' });
    case 'VOICE_HELP': {
      const m = ROLE_DISPLAY[role];
      return wrap({ type: 'VOICE_HELP', summary: `${m.name} examples: ${m.examples}`, spokenText: buildReply(replyLang, 'voice_help', `In ${m.name} mode try ${m.examples}`), voiceClip: 'voice_help', preferDynamicTts: true });
    }
    case 'CHAT_REPLY': {
      const msg = typeof analyzed.chatReply === 'string' && analyzed.chatReply.trim() ? analyzed.chatReply.trim() : '';
      if (!msg) return null;
      return wrap({
        type: 'CHAT_REPLY',
        summary: msg,
        spokenText: msg,
        voiceClip: 'welcome',
        preferDynamicTts: true,
        ...(role === 'customer' ? { filterCategory: category, filterQuery: query, filterArea: area, filterMaxPrice: maxPrice } : {}),
      });
    }
    case 'OPEN_BAG':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({ type: 'OPEN_BAG', summary: 'Opened your Home Trial Bag.', spokenText: buildReply(replyLang, 'open_bag', 'Opened your Home Trial Bag.'), voiceClip: 'open_bag' });
    case 'ADD_TO_BAG':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      if (!garment) return null;
      return wrap({ type: 'ADD_TO_BAG', garment, summary: `Added ${garment.title} to your Bag (₹0 advance).`, spokenText: buildReply(replyLang, 'bag_added', `Added ${garment.title} to your bag.`), voiceClip: 'bag_added', preferDynamicTts: true });
    case 'REMOVE_FROM_BAG':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({ type: 'REMOVE_FROM_BAG', garment, summary: garment ? `Removed ${garment.title} from Bag.` : 'Removed item from Bag.', spokenText: buildReply(replyLang, 'removed_from_bag', 'Removed from your bag.'), voiceClip: 'removed_from_bag', preferDynamicTts: true });
    case 'BOOK_HOME_TRIAL':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({ type: 'BOOK_HOME_TRIAL', summary: 'Booking your ₹0 home trial order.', spokenText: buildReply(replyLang, 'booking_trial', 'Booking your home trial order.'), voiceClip: 'booking_trial', preferDynamicTts: true });
    case 'OPEN_TRIAL_ROOM':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({ type: 'OPEN_TRIAL_ROOM', summary: 'Opened Doorstep Trial Room.', spokenText: buildReply(replyLang, 'open_trial_room', 'Opened Doorstep Trial Room.'), voiceClip: 'open_trial_room' });
    case 'TOGGLE_WISHLIST_VIEW':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({ type: 'TOGGLE_WISHLIST_VIEW', showSavedOnly: true, summary: 'Showing saved wishlist outfits.', spokenText: buildReply(replyLang, 'wishlist_toggled', 'Showing your wishlist.'), voiceClip: 'wishlist_toggled' });
    case 'SAVE_GARMENT':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      if (!garment) return null;
      return wrap({ type: 'SAVE_GARMENT', garment, summary: `Saved ${garment.title} to your Wishlist.`, spokenText: buildReply(replyLang, 'garment_saved', `Saved ${garment.title}.`), voiceClip: 'garment_saved', preferDynamicTts: true });
    case 'INSPECT_GARMENT':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      if (!garment) return null;
      return wrap({ type: 'INSPECT_GARMENT', garment, summary: `Opening ${garment.title}.`, spokenText: buildReply(replyLang, 'inspect_garment', `Opening ${garment.title}.`), voiceClip: 'inspect_garment', preferDynamicTts: true });
    case 'OPEN_SHOP':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      if (!shop) return null;
      return wrap({ type: 'OPEN_SHOP', shop, summary: `Opened ${shop.name} storefront.`, spokenText: buildReply(replyLang, 'open_shop', `Opened ${shop.name}.`), voiceClip: 'open_shop', preferDynamicTts: true });
    case 'SWITCH_CUSTOMER_TAB':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({ type: 'SWITCH_CUSTOMER_TAB', tab: analyzed.tab === 'dukaans' ? 'dukaans' : 'shop', summary: analyzed.tab === 'dukaans' ? 'Showing Iconic Local Boutiques.' : 'Showing Designer Outfits.', spokenText: buildReply(replyLang, analyzed.tab === 'dukaans' ? 'dukaans_tab' : 'explore_tab', 'Switched view.'), voiceClip: analyzed.tab === 'dukaans' ? 'dukaans_tab' : 'explore_tab' });
    case 'SEARCH_SHOPS':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({ type: 'SEARCH_SHOPS', query: area || query || '', area, summary: area ? `Showing local stores in ${area}.` : 'Showing matching boutiques.', spokenText: buildReply(replyLang, area ? 'shops_in_area' : 'shops_search', 'Showing boutiques.'), voiceClip: area ? 'shops_in_area' : 'shops_search', preferDynamicTts: true });
    case 'SET_AREA':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      if (!area) return null;
      return wrap({ type: 'SET_AREA', area, summary: `Delivery area set to ${area}.`, spokenText: buildReply(replyLang, areaToClipKey(area, replyLang), `Delivery area set to ${area}.`), voiceClip: areaToClipKey(area, replyLang), preferDynamicTts: true });
    case 'SET_CATEGORY':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      if (!category) return null;
      return wrap({ type: 'SET_CATEGORY', category, query, area, maxPrice, summary: `Filtered: ${category}${maxPrice ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : ''}.`, spokenText: buildReply(replyLang, maxPrice ? 'budget_filtered' : 'search_results', `Showing ${category}.`), voiceClip: maxPrice ? 'budget_filtered' : 'search_results', preferDynamicTts: true });
    case 'SET_PRICE_FILTER':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      if (!maxPrice) return null;
      return wrap({ type: 'SET_PRICE_FILTER', maxPrice, category, query, area, summary: `Showing outfits under ₹${maxPrice.toLocaleString('en-IN')}.`, spokenText: buildReply(replyLang, 'budget_filtered', `Showing outfits under ₹${maxPrice.toLocaleString('en-IN')}.`), voiceClip: 'budget_filtered', preferDynamicTts: true });
    case 'SET_CUSTOMER_SORT':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({
        type: 'SET_CUSTOMER_SORT',
        sortBy: (['featured', 'price_asc', 'price_desc', 'rating', 'discount'].includes(String(analyzed.sortBy))
          ? analyzed.sortBy
          : 'featured') as 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'discount',
        summary: 'Sorted outfits as requested.',
        spokenText: buildReply(replyLang, 'sort_applied', 'Sorted outfits.'),
        voiceClip: 'sort_applied',
      });
    case 'RESET_FILTERS':
      if (role !== 'customer') return wrap(roleRestricted(role, 'Customer', replyLang));
      return wrap({ type: 'RESET_FILTERS', summary: 'Showing all outfits.', spokenText: buildReply(replyLang, 'reset_filters', 'Showing all outfits.'), voiceClip: 'reset_filters' });
    case 'SEARCH_QUERY':
      if (role === 'delivery') return wrap(roleRestricted(role, 'Customer', replyLang));
      if (!query) return null;
      return wrap({ type: 'SEARCH_QUERY', query, area, summary: `Searching for "${query}".`, spokenText: buildReply(replyLang, 'search_results', `Searching for ${query}.`), voiceClip: 'search_results' });
    case 'SWITCH_SHOP_TAB':
      if (role !== 'shopkeeper') return wrap(roleRestricted(role, 'Shopkeeper', replyLang));
      return wrap({
        type: 'SWITCH_SHOP_TAB',
        tab: (['sales_tracker', 'orders', 'inventory', 'upload', 'benefits'].includes(String(analyzed.tab))
          ? analyzed.tab
          : 'sales_tracker') as 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits',
        summary: 'Switched boutique dashboard tab.',
        spokenText: buildReply(replyLang, 'shop_sales', 'Switched boutique view.'),
        voiceClip: 'shop_sales',
      });
    case 'SET_DELIVERY_STEP':
      if (role !== 'delivery') return wrap(roleRestricted(role, 'Delivery Partner', replyLang));
      return wrap({
        type: 'SET_DELIVERY_STEP',
        step: (['pickup', 'transit', 'doorstep_decision', 'return_to_shop'].includes(String(analyzed.step))
          ? analyzed.step
          : 'doorstep_decision') as 'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop',
        summary: 'Switched delivery workflow step.',
        spokenText: buildReply(replyLang, 'delivery_next', 'Updated delivery step.'),
        voiceClip: 'delivery_next',
      });
    case 'ADVANCE_DELIVERY_STEP':
      if (role !== 'delivery') return wrap(roleRestricted(role, 'Delivery Partner', replyLang));
      return wrap({ type: 'ADVANCE_DELIVERY_STEP', summary: 'Moved to next delivery step.', spokenText: buildReply(replyLang, 'delivery_next', 'Moved to next step.'), voiceClip: 'delivery_next' });
    default:
      return null;
  }
}

export function getSampleCommandsForRole(role: UserRole, lang: VoiceLang = 'en-IN'): string[] {
  return getVoiceLanguageMeta(lang).sampleChips[role] || getVoiceLanguageMeta('en-IN').sampleChips[role];
}
