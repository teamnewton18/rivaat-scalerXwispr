import { Garment, Shop, TrialItem, TrialOrder, UserRole } from '../types';
import { extractMaxBudget, garmentMatchesSearch, normalizeSearchTokens } from './catalogSearch';
import { getLocalizedSpokenReply, VoiceLang } from './voiceTranslations';

export interface ChatContextData {
  currentDashboard: UserRole;
  garments: Garment[];
  shops: Shop[];
  areas: string[];
  selectedGarmentForDetails: Garment | null;
  trialItems?: TrialItem[];
  activeOrder?: TrialOrder | null;
  currentShop?: Shop;
  lang: VoiceLang;
}

export interface ChatMatchResult {
  summary: string;
  spokenText: string;
  voiceClip: string;
  preferDynamicTts?: boolean;
  filterCategory?: string;
  filterQuery?: string;
  filterArea?: string;
  filterMaxPrice?: number;
}

const IMPERATIVE_ACTION_RE =
  /\b(open|close|band|show|dikhao|kholo|print|add|daalo|remove|nikalo|hatao|book|place|upload|publish|sort|filter|reset|clear|step\s*[1-4]|upi|cash|pos|dark|light|login|logout|switch)\b/i;

function pickBestGarmentMention(norm: string, romanNorm: string, garments: Garment[]): Garment | undefined {
  const combined = `${norm} ${romanNorm}`.trim();
  const skip = new Set([
    'tell', 'about', 'what', 'price', 'cost', 'much', 'does', 'fabric', 'size', 'sizes', 'color', 'colors',
    'give', 'details', 'info', 'from', 'which', 'shop', 'this', 'that', 'is', 'the', 'for', 'any', 'outfits',
    'recommend', 'suggest', 'best', 'good', 'have', 'here',
  ]);
  const tokens = normalizeSearchTokens(combined).filter((t) => t.length >= 3 && !skip.has(t));
  if (tokens.length === 0) return undefined;

  let best: Garment | undefined;
  let bestScore = 0;
  for (const g of garments) {
    const titleLower = g.title.toLowerCase();
    const hay = `${g.title} ${g.fabric} ${g.category} ${g.shopName} ${g.shopArea}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (titleLower.includes(tok)) score += 4;
      else if (hay.includes(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = g;
    }
  }
  return bestScore >= 4 ? best : undefined;
}

function localizedGreeting(lang: VoiceLang, role: UserRole, rawInput: string, shopName?: string): string {
  const lower = rawInput.trim().toLowerCase();
  if (lang === 'hinglish') {
    if (role === 'shopkeeper') {
      return `Hi! Main ${shopName || 'aapki dukaan'} ki sales aur catalog mein kaise madad kar sakti hoon?`;
    }
    if (role === 'delivery') {
      return 'Hi Saathi! Aaj ki delivery ya bill mein main aapki kaise madad karoon?';
    }
    return 'Hi! Main aapki kaise madad kar sakti hoon aaj?';
  }
  if (lang === 'hi-IN') {
    if (role === 'shopkeeper') {
      return `नमस्ते! ${shopName || 'आपकी दुकान'} के कैटलॉग या बिक्री में मैं आपकी क्या मदद कर सकती हूँ?`;
    }
    if (role === 'delivery') {
      return 'नमस्ते साथी! डिलीवरी या बिलिंग में मैं आपकी क्या मदद कर सकती हूँ?';
    }
    return 'नमस्ते! बताइए, आज मैं आपकी क्या मदद कर सकती हूँ?';
  }
  if (lang !== 'en-IN') {
    return getLocalizedSpokenReply(
      lang,
      'welcome',
      'Hello! How may I help you today?'
    );
  }

  let opener = 'Hello!';
  if (/\bhey+\b/.test(lower)) opener = 'Hey!';
  else if (/\bhi+\b/.test(lower)) opener = 'Hi!';
  else if (/\bgood morning\b/.test(lower)) opener = 'Good morning!';
  else if (/\bgood afternoon\b/.test(lower)) opener = 'Good afternoon!';
  else if (/\bgood evening\b/.test(lower)) opener = 'Good evening!';
  else if (/\bnamaste\b/.test(lower)) opener = 'Namaste!';
  else if (/\b(how are you|how r u|what'?s up)\b/.test(lower)) {
    opener = 'I’m doing well, thanks for asking!';
  }

  if (role === 'shopkeeper') {
    return `${opener} How may I help you with ${shopName || 'your boutique'} today?`;
  }
  if (role === 'delivery') {
    return `${opener} How may I help you on your delivery route today?`;
  }
  return `${opener} How may I help you today?`;
}

/**
 * Answers greetings, FAQs, outfit recommendations, pricing queries, bag/order status,
 * and shop metrics using live application state (100% public, offline-ready, zero hallucination).
 */
export function matchAiChatbotQuery(
  rawTranscript: string,
  norm: string,
  romanNorm: string,
  ctx: ChatContextData
): ChatMatchResult | null {
  const has = (re: RegExp) => re.test(norm) || re.test(romanNorm) || re.test(rawTranscript.toLowerCase());
  const effective = `${romanNorm} ${norm}`.trim();

  // 1. Conversational greetings (allow pure greetings cleanly, leave imperative mixes like "hello show sarees" to commands)
  const isPureGreeting =
    has(
      /\b(hello|helo|hi+|hey+|hola|good morning|good afternoon|good evening|namaste|namaskar|nomoshkar|vanakkam|sat sri akal|adaab|salaam|how are you|how r u|kaise ho|kya haal)\b/i
    ) ||
    has(/^(नमस्ते|नमस्कार|হ্যালো|নমস্কার|నమస్కారం|వணக்கம்|नमस्कार|હેલો|ನಮಸ್ಕಾರ|ഹലോ)$/i);

  if (isPureGreeting && !IMPERATIVE_ACTION_RE.test(effective)) {
    const reply = localizedGreeting(ctx.lang, ctx.currentDashboard, rawTranscript, ctx.currentShop?.name);
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'welcome',
      preferDynamicTts: true,
    };
  }

  // 2. Thanks / Polite acknowledgements
  if (
    has(/\b(thank you|thanks|thx|shukriya|dhanyawad|dhanyavaad|awesome|great|nice|cool|ok got it|okay thanks|bye|goodbye)\b/i) &&
    !IMPERATIVE_ACTION_RE.test(effective)
  ) {
    const reply =
      ctx.lang === 'hinglish'
        ? 'Shukriya! Koi aur outfit recommendation chahiye ya trial book karna ho toh batayein.'
        : ctx.lang === 'hi-IN'
        ? 'धन्यवाद! यदि आपको और कपड़े देखने हैं या ट्रायल बुक करना है तो बताएं।'
        : 'You’re welcome! Ask anytime for outfit recommendations, boutique details, or to manage your ₹0 home trial.';
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'welcome',
      preferDynamicTts: true,
    };
  }

  // 3. Identity & Capabilities Q&A
  if (has(/\b(who are you|what are you|what is rivaat|about rivaat|tell me about yourself|what can you do|tum kaun|aap kaun)\b/i)) {
    const reply = `I’m Rivaat’s AI Assistant. Rivaat connects ${ctx.shops.length} heritage Delhi boutiques directly to homes for ₹0 advance doorstep trials (up to 10 outfits, pay at your door only for what you keep). You can ask questions in English, Hinglish, Hindi, and 7 regional languages, or speak commands to browse, filter, manage your bag, or settle bills.`;
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'welcome',
      preferDynamicTts: true,
    };
  }

  // 4. Platform Policy / FAQ Q&A
  if (
    has(
      /\b(how does (?:this|it|rivaat|trial|home trial) work|how do i (?:try|order|book)|is (?:home )?trial free|how many (?:clothes|outfits|items|pieces) can i try|return fee|advance|deposit|security deposit|pay at door|spot payment|kaise kaam|kitne kapde)\b/i
    )
  ) {
    const reply =
      'How Rivaat works: 1) Pick up to 10 outfits across nearby heritage boutiques for ₹0 upfront. 2) A Rivaat Saathi rider delivers your trial rack (Same-Day within 10 km, 2-Day beyond 10 km). 3) Try everything with family at home — pay by UPI, card, or cash only for what you keep, with ₹0 return fees.';
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'explore_tab',
      preferDynamicTts: true,
    };
  }

  if (has(/\b(commission|platform fee|what cut|percentage|kitna percent|merchant payout|shopkeeper earn|store keep)\b/i)) {
    const reply =
      'Rivaat takes a flat 8% platform commission — partner local boutiques keep 92% direct payout on every outfit purchased during a doorstep trial.';
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'shop_benefits',
      preferDynamicTts: true,
    };
  }

  if (has(/\b(delivery time|how fast|when will|same day|delivery charge|shipping fee|which areas|where do you deliver|service areas|kitna time)\b/i)) {
    const areasSample = ctx.areas.slice(0, 6).join(', ');
    const reply = `Delivery is ₹0 upfront and Same-Day within 10 km (2-Day express beyond 10 km). Active zones include ${areasSample}${ctx.areas.length > 6 ? `, and ${ctx.areas.length - 6} more Delhi-NCR hubs` : ''}.`;
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'area_updated',
      preferDynamicTts: true,
    };
  }

  // 5. Live Bag / Cart / Order / Shopkeeper Status Q&A
  if (ctx.currentDashboard === 'customer' && has(/\b(what(?:'s| is) in my (?:bag|cart)|how many (?:items|outfits) in (?:my )?(?:bag|cart)|bag total|cart summary)\b/i)) {
    const items = ctx.trialItems || [];
    if (items.length === 0) {
      const reply = 'Your ₹0 trial bag is currently empty (0/10 outfits). Say “Add Banarasi Katan Silk Saree to bag” or ask me to recommend something!';
      return { summary: reply, spokenText: reply, voiceClip: 'open_bag', preferDynamicTts: true };
    }
    const total = items.reduce((s, x) => s + x.price, 0);
    const names = items.slice(0, 3).map((x) => `${x.title} (₹${x.price.toLocaleString('en-IN')})`).join(', ');
    const reply = `You have ${items.length}/10 outfit${items.length > 1 ? 's' : ''} in your trial bag: ${names}${items.length > 3 ? `, plus ${items.length - 3} more` : ''}. Advance required: ₹0 (₹${total.toLocaleString('en-IN')} only if all are kept).`;
    return { summary: reply, spokenText: reply, voiceClip: 'open_bag', preferDynamicTts: true };
  }

  if (ctx.currentDashboard === 'customer' && has(/\b(order status|track(?:ing)?|where is my (?:order|rider|delivery)|active order)\b/i)) {
    const ord = ctx.activeOrder;
    if (!ord) {
      const reply = 'You do not have an active doorstep trial order right now. Add outfits to your bag and book a free home trial anytime!';
      return { summary: reply, spokenText: reply, voiceClip: 'open_trial_room', preferDynamicTts: true };
    }
    const statusLabel = ord.status.replace(/_/g, ' ');
    const reply = `Order #${ord.id} currently has status “${statusLabel}” with ${ord.items.length} trial outfit${ord.items.length > 1 ? 's' : ''} assigned to ${ord.riderName || 'Rivaat Saathi'} (${ord.slot}).`;
    return { summary: reply, spokenText: reply, voiceClip: 'open_trial_room', preferDynamicTts: true };
  }

  if (ctx.currentDashboard === 'shopkeeper' && has(/\b(how much (?:earned|did i earn|sales|revenue|payout)|my payout|shop summary|how many sold|units sold)\b/i)) {
    const shopGarments = ctx.garments;
    const totalUnits = shopGarments.reduce((s, g) => s + (g.unitsSold || 0), 0);
    const gross = shopGarments.reduce((s, g) => s + (g.totalSalesGenerated || 0), 0);
    const net92 = Math.round(gross * 0.92);
    const reply = `${ctx.currentShop?.name || 'Your boutique'} has ${shopGarments.length} catalog lines, ${totalUnits} total units sold, ₹${gross.toLocaleString('en-IN')} gross revenue, and ₹${net92.toLocaleString('en-IN')} net payout (92%).`;
    return { summary: reply, spokenText: reply, voiceClip: 'shop_sales', preferDynamicTts: true };
  }

  // 6. Boutique / Store Directory Q&A
  if (
    has(
      /\b(which (?:shops|stores|boutiques)|what (?:shops|stores|boutiques)|how many (?:shops|stores|boutiques)|list (?:all )?(?:shops|stores|boutiques)|tell me about (?:the )?(?:shops|boutiques))\b/i
    )
  ) {
    const shopList = ctx.shops
      .map((s) => `${s.name} (${s.marketArea.split(',')[0]})`)
      .join(' · ');
    const reply = `We partner with ${ctx.shops.length} heritage ateliers: ${shopList}. Say “Show stores in Chandni Chowk” or open any boutique tab to browse their pieces.`;
    return { summary: reply, spokenText: reply, voiceClip: 'dukaans_tab', preferDynamicTts: true };
  }

  // 7. Specific Garment Details Q&A ("tell me about ...", "how much is ...", "what sizes for ...")
  const isProductQuestion = has(
    /\b(tell me about|what(?:'s| is) the price|how much is|what fabric|what size|what sizes|which color|details (?:of|for)|about (?:the )?)\b/i
  );
  const specificGarment =
    ctx.selectedGarmentForDetails && has(/\b(this|it|selected|current|price|size|fabric|detail)\b/i) && isProductQuestion
      ? ctx.selectedGarmentForDetails
      : isProductQuestion
      ? pickBestGarmentMention(norm, romanNorm, ctx.garments)
      : undefined;

  if (specificGarment && isProductQuestion) {
    const discountPct =
      specificGarment.originalPrice > specificGarment.price
        ? Math.round(((specificGarment.originalPrice - specificGarment.price) / specificGarment.originalPrice) * 100)
        : 0;
    const reply = `${specificGarment.title} is ₹${specificGarment.price.toLocaleString('en-IN')}${
      discountPct > 0 ? ` (${discountPct}% off MRP ₹${specificGarment.originalPrice.toLocaleString('en-IN')})` : ''
    }, from ${specificGarment.shopName} (${specificGarment.shopArea}). Fabric: ${specificGarment.fabric}${
      specificGarment.fabricDetails?.weave &&
      !specificGarment.fabricDetails.weave.toLowerCase().includes(specificGarment.fabric.toLowerCase())
        ? ` (${specificGarment.fabricDetails.weave})`
        : ''
    }. Sizes: ${specificGarment.sizes.join(', ')}. Rating: ${specificGarment.rating}★ (₹0 home trial).`;
    return {
      summary: reply,
      spokenText: reply,
      voiceClip: 'inspect_garment',
      preferDynamicTts: true,
    };
  }

  // 8. Intelligent Outfit Advice & Recommendations (Customer mode — filters UI + replies with real options)
  const isRecommendationAsk = has(
    /\b(recommend|suggest|what should i wear|wedding outfit|festive wear|party wear|office wear|gift idea|best outfit|best saree|best kurta|cheap outfit|budget outfit|cheapest|do you have|what .* do you have|which .* do you have|what can i buy|kya lena|konsa|kaun sa|kaunsi|suggest karo|batao kya)\b/i
  );

  if (ctx.currentDashboard === 'customer' && isRecommendationAsk) {
    const maxPrice = extractMaxBudget(rawTranscript);
    let category: string | undefined;
    if (has(/(saree|sarees|banarasi|kanchipuram|silk)/i) && !has(/(kurta|kurti|suit|sherwani|shirt|dress)/i)) {
      category = 'Sarees';
    } else if (has(/(kurta|kurtas|kurti|kurtis|anarkali|ethnic)/i)) {
      category = 'Kurtas & Ethnic';
    } else if (has(/(sherwani|blazer|suit|suits|menswear|groom)/i)) {
      category = 'Suits & Blazers';
    } else if (has(/(shirt|linen|casual)/i)) {
      category = 'Shirts & Casuals';
    } else if (has(/(dress|dresses|cotton dress)/i)) {
      category = 'Dresses';
    } else if (has(/(wedding|bridal|festive|festival|ethnic)/i)) {
      category = undefined;
    }

    const filterTokens = normalizeSearchTokens(effective).filter(
      (t) =>
        ![
          'recommend', 'suggest', 'best', 'what', 'should', 'wear', 'outfit', 'outfits', 'wedding', 'festive',
          'party', 'office', 'gift', 'idea', 'cheap', 'budget', 'have', 'buy', 'can', 'under', 'below', 'less',
          'than', 'within', 'rupees', 'rs', 'for', 'me', 'good', 'some', 'any', 'find', 'please',
        ].includes(t) && !/^\d+$/.test(t)
    );

    let candidates = [...ctx.garments];
    if (category) {
      candidates = candidates.filter((g) => g.category === category);
    }
    if (maxPrice) {
      candidates = candidates.filter((g) => g.price <= maxPrice);
    }
    if (filterTokens.length > 0) {
      const textMatched = candidates.filter((g) => garmentMatchesSearch(g, filterTokens.join(' ')));
      if (textMatched.length > 0) candidates = textMatched;
    }

    candidates.sort((a, b) => (b.rating || 0) - (a.rating || 0) || a.price - b.price);
    const top = candidates.slice(0, 3);

    if (top.length === 0) {
      const lowest = [...ctx.garments].sort((a, b) => a.price - b.price)[0];
      const reply = maxPrice
        ? `No pieces match under ₹${maxPrice.toLocaleString('en-IN')}. Our closest option is ${lowest.title} at ₹${lowest.price.toLocaleString('en-IN')} from ${lowest.shopName}.`
        : 'Could not find an exact match, so I kept all outfits visible for browsing.';
      return { summary: reply, spokenText: reply, voiceClip: 'search_results', preferDynamicTts: true };
    }

    const picksText = top
      .map((g, i) => `${i + 1}) ${g.title} — ₹${g.price.toLocaleString('en-IN')} (${g.shopName}, ${g.rating}★)`)
      .join(' · ');
    const budgetSuffix = maxPrice ? ` under ₹${maxPrice.toLocaleString('en-IN')}` : '';
    const reply = `Top recommendations${budgetSuffix}: ${picksText}. Say “Inspect ${top[0].title.split(' ').slice(0, 2).join(' ')}” or “Add ${top[0].title.split(' ').slice(0, 2).join(' ')} to bag”.`;

    return {
      summary: reply,
      spokenText: reply,
      voiceClip: maxPrice ? 'budget_filtered' : 'search_results',
      preferDynamicTts: true,
      filterCategory: category,
      filterMaxPrice: maxPrice,
    };
  }

  return null;
}
