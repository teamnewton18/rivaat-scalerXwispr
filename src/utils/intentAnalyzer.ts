import { AREA_PIN_MAP } from '../data/deliveryEstimate';
import { Garment, Shop, UserRole } from '../types';
import { normalizeIndicDigits, normalizeSearchTokens } from './catalogSearch';

export const AREA_ALIASES: Array<[string, string]> = [
  ['lajpat', 'Lajpat Nagar'],
  ['110024', 'Lajpat Nagar'],
  ['chandni', 'Chandni Chowk'],
  ['110006', 'Chandni Chowk'],
  ['south ex', 'South Extension'],
  ['south extension', 'South Extension'],
  ['south delhi', 'South Extension'],
  ['110049', 'South Extension'],
  ['karol', 'Karol Bagh'],
  ['110005', 'Karol Bagh'],
  ['rohini', 'Rohini / Pitampura'],
  ['pitampura', 'Rohini / Pitampura'],
  ['110085', 'Rohini / Pitampura'],
  ['noida', 'Noida Sector 62'],
  ['201301', 'Noida Sector 62'],
  ['gurugram', 'Gurgaon Cyber City'],
  ['gurgaon', 'Gurgaon Cyber City'],
  ['cyber city', 'Gurgaon Cyber City'],
  ['122002', 'Gurgaon Cyber City'],
  ['greater kailash', 'Greater Kailash'],
  ['ग्रेटर कैलाश', 'Greater Kailash'],
  ['গ্রেটার কৈলাস', 'Greater Kailash'],
  ['గ్రేటర్ కైలాష్', 'Greater Kailash'],
  ['gk', 'Greater Kailash'],
  ['connaught', 'Connaught Place'],
  ['cp ', 'Connaught Place'],
  ['hauz khas', 'Hauz Khas'],
  ['saket', 'Saket'],
  ['rajouri', 'Rajouri Garden'],
  ['vasant kunj', 'Vasant Kunj'],
  ['dwarka', 'Dwarka'],
];

/** Fast bounded Levenshtein edit distance to absorb minor STT/Voice misspellings (e.g. "banarsi", "lajpath"). */
export function editDistanceWithin(a: string, b: string, maxDist = 1): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > maxDist) return false;
  if (Math.min(a.length, b.length) < 4) return false;

  const dp = new Array(b.length + 1).fill(0).map((_, idx) => idx);
  for (let i = 1; i <= a.length; i += 1) {
    let prevDiag = dp[0];
    dp[0] = i;
    let rowMin = dp[0];
    for (let j = 1; j <= b.length; j += 1) {
      const nextDiag = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prevDiag + cost);
      prevDiag = nextDiag;
      if (dp[j] < rowMin) rowMin = dp[j];
    }
    if (rowMin > maxDist) return false;
  }
  return dp[b.length] <= maxDist;
}

/** Strips conversational greetings, filler words, and polite wrappers cleanly for intent analysis. */
export function stripConversationalFiller(text: string): string {
  return normalizeIndicDigits(text)
    .toLowerCase()
    .replace(
      /^(?:(?:hey|hi+|hello|namaste|ok|okay|please|kindly|zara|bhai|yaar|excuse me|listen|rivaat)\s*[,!]?\s*)+/i,
      ''
    )
    .replace(
      /\b(?:could you please|can you please|would you please|could you|can you|czn you|would you|i want to buy|i want to|i would like to|i'd like to|let me|please help me|help me|help|go ahead and|just|kindly|plz|pls)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
}

/** Matches an area name from natural phrasing, pincodes, or minor spelling variants. */
export function findAreaSmart(rawText: string, norm: string, romanNorm: string, areas: string[]): string | undefined {
  const digitNorm = normalizeIndicDigits(`${rawText} ${norm} ${romanNorm}`).toLowerCase();
  const candidates = [digitNorm, norm, romanNorm];

  for (const candidate of candidates) {
    if (!candidate) continue;
    for (const area of areas) {
      if (candidate.includes(area.toLowerCase())) return area;
    }
    for (const [alias, canonical] of AREA_ALIASES) {
      if (`${candidate} `.includes(alias)) {
        if (areas.includes(canonical)) return canonical;
        const pinMeta = AREA_PIN_MAP[canonical];
        if (pinMeta) return canonical;
      }
    }
  }

  // Fuzzy match >= 5-char tokens against known area words (e.g., "lajpath", "chndni", "krol")
  const tokens = candidateWords(digitNorm);
  for (const area of areas) {
    const areaTokens = area
      .toLowerCase()
      .split(/[\s/]+/)
      .filter((t) => t.length >= 5);
    if (areaTokens.some((at) => tokens.some((tok) => editDistanceWithin(tok, at, 1)))) {
      return area;
    }
  }
  return undefined;
}

function candidateWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

/** Typo-tolerant shop lookup from natural phrases ("open heritage weavers", "browse meena store"). */
export function findShopSmart(norm: string, romanNorm: string, shops: Shop[]): Shop | undefined {
  const combined = `${norm} ${romanNorm}`.toLowerCase();
  for (const shop of shops) {
    const shopLower = shop.name.toLowerCase();
    const firstTwoWords = shopLower.split(' ').slice(0, 2).join(' ');
    if (combined.includes(shopLower) || combined.includes(firstTwoWords)) {
      return shop;
    }
  }

  const tokens = candidateWords(combined);
  for (const shop of shops) {
    const distinctive = shop.name
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 5 && !['vastra', 'fashion', 'atelier', 'house', 'boutique', 'store'].includes(w));
    if (distinctive.some((dw) => tokens.some((tok) => tok === dw || editDistanceWithin(tok, dw, 1)))) {
      return shop;
    }
  }
  return undefined;
}

/** Semantic + typo-tolerant garment resolver across titles, fabrics, colors, and categories. */
export function findGarmentSmart(
  norm: string,
  romanNorm: string,
  garments: Garment[],
  stopWords: Set<string>
): Garment | undefined {
  const tokens = Array.from(
    new Set(
      normalizeSearchTokens(`${norm} ${romanNorm}`).filter((w) => w.length >= 3 && !stopWords.has(w))
    )
  );
  if (tokens.length === 0) return undefined;

  let best: Garment | undefined;
  let bestScore = 0;

  for (const g of garments) {
    const titleWords = g.title.toLowerCase().split(/\s+/);
    const titleLower = g.title.toLowerCase();
    const haystack = `${g.title} ${g.fabric} ${g.category} ${g.shopName} ${g.shopArea}`.toLowerCase();
    let score = 0;
    for (const word of tokens) {
      if (titleLower.includes(word)) {
        score += 3;
      } else if (titleWords.some((tw) => editDistanceWithin(word, tw, 1))) {
        score += 2.5;
      } else if (haystack.includes(word)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = g;
    }
  }

  return bestScore >= 2 ? best : undefined;
}

export type SemanticCategory =
  | 'Sarees'
  | 'Kurtas & Ethnic'
  | 'Suits & Blazers'
  | 'Shirts & Casuals'
  | 'Dresses';

/** Infers intended garment category from paraphrased occasion, style, or fabric words. */
export function inferSemanticCategory(text: string): SemanticCategory | undefined {
  const lower = text.toLowerCase();
  if (/\b(saree|sarees|sari|saari|banarasi|kanchipuram|katan|zari|drape|pattu|pallu|bridal silk)\b/.test(lower)) {
    return 'Sarees';
  }
  if (/\b(kurta|kurtas|kurti|kurtis|anarkali|chikankari|ethnic wear|haldi|mehendi|sangeet kurta)\b/.test(lower)) {
    return 'Kurtas & Ethnic';
  }
  if (/\b(sherwani|blazer|blazers|suit|suits|nehru jacket|bandhgala|groom|menswear|tuxedo|formal jacket)\b/.test(lower)) {
    return 'Suits & Blazers';
  }
  if (/\b(shirt|shirts|linen|casuals?|office shirt|workwear shirt|button down|topwear)\b/.test(lower)) {
    return 'Shirts & Casuals';
  }
  if (/\b(dress|dresses|maxi|gown|frock|sundress|western wear|cocktail dress)\b/.test(lower)) {
    return 'Dresses';
  }
  return undefined;
}

/** Detects customer conversational intent vs direct command across broad paraphrases. */
export function buildGroqAnalyzeSystemPrompt(
  role: UserRole,
  areas: string[],
  shops: Shop[],
  garments: Garment[]
): string {
  const shopNames = shops.map((s) => s.name).join(', ');
  const topGarments = garments
    .slice(0, 14)
    .map((g) => `${g.title} (${g.category}, ₹${g.price}, ${g.shopArea})`)
    .join('; ');

  return [
    `You analyze natural user speech/rephrasing for Rivaat (Delhi doorstep ₹0 home-trial boutique platform). Current active portal role: ${role}.`,
    `Strict role boundary: ONLY return intents allowed in "${role}" mode (use "CHAT_REPLY" for general questions).`,
    `Available areas: ${areas.join(', ')}.`,
    `Partner boutiques: ${shopNames}.`,
    `Sample outfits: ${topGarments}.`,
    `Respond ONLY with valid JSON: {"intent": string, "category"?: string, "query"?: string, "area"?: string, "maxPrice"?: number, "sortBy"?: string, "garmentTitle"?: string, "shopName"?: string, "tab"?: string, "step"?: string, "decision"?: "keep"|"return", "applyAll"?: boolean, "paymentMode"?: "cash"|"pos_machine"|"upi"|"card_web", "chatReply"?: string}.`,
    `Allowed customer intents: SET_CATEGORY, SET_PRICE_FILTER, SET_AREA, SET_CUSTOMER_SORT, OPEN_BAG, ADD_TO_BAG, REMOVE_FROM_BAG, BOOK_HOME_TRIAL, PLACE_FINAL_ORDER, OPEN_TRIAL_ROOM, TOGGLE_WISHLIST_VIEW, SAVE_GARMENT, OPEN_WHATSAPP_SHARE, INSPECT_GARMENT, OPEN_SHOP, SEARCH_SHOPS, SWITCH_CUSTOMER_TAB, SEARCH_QUERY, RESET_FILTERS, THEME_DARK, THEME_LIGHT, CLOSE_OVERLAY, PRINT_BILL, VIEW_INVOICE, VOICE_HELP, CHAT_REPLY.`,
    `Allowed shopkeeper intents: SWITCH_SHOP_TAB (tabs: sales_tracker|orders|inventory|upload|benefits), SHOP_SORT (revenue|units|price), SHOP_QUICK_UPLOAD, SHOP_PUBLISH_UPLOAD, PRINT_BILL, CHAT_REPLY.`,
    `Allowed delivery intents: SET_DELIVERY_STEP (pickup|transit|doorstep_decision|return_to_shop), ADVANCE_DELIVERY_STEP, DELIVERY_SET_ITEM_DECISION, DELIVERY_CONFIRM_PAYMENT, SET_PAYMENT_MODE, TOGGLE_THERMAL_RECEIPT, PRINT_BILL, CHAT_REPLY.`,
  ].join('\n');
}
