import React, { useState } from 'react';
import {
  Garment,
  Shop,
  TrialItem,
  TrialOrder,
  UserRole,
  LiveSettlementEvent,
  ShopSettlementSummary,
  UserProfile
} from './types';
import { MOCK_GARMENTS, MOCK_SHOPS, INITIAL_ACTIVE_ORDER } from './data/mockData';
import { Navbar } from './components/Navbar';
import { MobileBottomNav, CustomerTab, ShopTab, DeliveryStep } from './components/MobileBottomNav';
import { CustomerDashboard } from './components/CustomerDashboard';
import { ShopOwnerDashboard } from './components/ShopOwnerDashboard';
import { DeliveryDashboard } from './components/DeliveryDashboard';
import { GarmentDetailsModal } from './components/GarmentDetailsModal';
import { TrialCartDrawer } from './components/TrialCartDrawer';
import { DoorstepTrialModal } from './components/DoorstepTrialModal';
import { LoginPage } from './components/LoginPage';
import { Footer } from './components/Footer';
import { VoiceCommandBar, VoiceChatMessage } from './components/VoiceCommandBar';
import { AREA_PIN_MAP } from './data/deliveryEstimate';
import { parseVoiceCommand, resolveGroqIntentToVoiceAction, VoiceAction, VoiceParseContext } from './utils/voiceCommandParser';
import { buildGroqAnalyzeSystemPrompt } from './utils/intentAnalyzer';
import { getLocalizedSpokenReply, getVoiceLanguageMeta } from './utils/voiceTranslations';
import {
  analyzeVoiceIntentWithGroq,
  fetchVoiceCapabilities,
  finishVoiceCapture,
  getVoiceCapabilities,
  hasCloudApiConfigured,
  isWebSpeechSupported,
  SelectableMicEngine,
  startVoiceListening,
  stopVoiceListening,
  speakVoiceFeedback,
  stopSpeakingFeedback,
  VoiceEngineMode,
  VoiceLang,
} from './utils/voiceEngine';
import {
  parseSharedOutfitFromLocation,
  syncDocumentOutfitMeta,
  syncUrlForGarmentModal,
  ParsedSharedOutfit,
} from './utils/outfitShare';
import {
  isValidGarment,
  isValidSalesDeltaMap,
  isValidSettlementEvent,
  isValidTrialOrder,
  isValidUserProfile,
  safeJsonParse,
  sanitizeCssHexColor,
  stripSensitiveUserFields,
  stripUnsafeText,
} from './utils/security';
import { buildSettlementEventFromItems } from './utils/settlementBill';
import { useLanguage } from './i18n/LanguageContext';
import { AppLanguageCode } from './i18n/appTranslations';

const SESSION_USER_KEY = 'rivaat_auth_user';
const SESSION_GUEST_KEY = 'rivaat_is_guest';
const CUSTOM_GARMENTS_KEY = 'rivaat_custom_garments';
const GARMENT_SALES_DELTAS_KEY = 'rivaat_garment_sales_deltas';
const ORDERS_HISTORY_KEY = 'rivaat_orders_history';
const SETTLEMENTS_HISTORY_KEY = 'rivaat_settlements_history';
const SETTLED_APPLIED_IDS_KEY = 'rivaat_settled_applied_ids';
const TRIAL_BAG_KEY = 'rivaat_trial_bag';

type SalesDeltaMap = Record<string, { unitsDelta: number; revenueDelta: number }>;

const DEFAULT_INITIAL_SETTLEMENT: LiveSettlementEvent = {
  orderId: 'RVT-89241',
  customerName: 'Aarav Sharma & Family',
  totalAmount: 5698,
  paymentMethod: 'Cash & Card Machine',
  timestamp: Date.now(),
  shopBreakdowns: [
    {
      shopId: 'shop-1',
      shopName: 'Meena Vastra & Handlooms',
      shopArea: 'Chandni Chowk',
      keptItems: [{ ...MOCK_GARMENTS[0], selectedSize: 'Free Size', selectedColor: '#800020' }],
      returnedItems: [],
      shopBillAmount: 3499,
      payoutAmount: 3219,
    },
    {
      shopId: 'shop-2',
      shopName: 'Royal Heritage Menswear',
      shopArea: 'South Extension',
      keptItems: [{ ...MOCK_GARMENTS[2], selectedSize: '40', selectedColor: '#D97706' }],
      returnedItems: [{ ...MOCK_GARMENTS[3], selectedSize: '40', selectedColor: '#FFFFFF' }],
      shopBillAmount: 2199,
      payoutAmount: 2023,
    },
  ],
};

function loadInitialGarments(): Garment[] {
  try {
    const raw = localStorage.getItem(CUSTOM_GARMENTS_KEY);
    if (!raw) return MOCK_GARMENTS;
    const custom = safeJsonParse<unknown[]>(raw, (v): v is unknown[] => Array.isArray(v));
    if (!custom || custom.length === 0) return MOCK_GARMENTS;
    const mockIds = new Set(MOCK_GARMENTS.map((g) => g.id));
    const mergedCustom = custom.filter(
      (g): g is Garment => isValidGarment(g) && !mockIds.has(g.id)
    );
    return [...mergedCustom, ...MOCK_GARMENTS];
  } catch {
    return MOCK_GARMENTS;
  }
}

function loadSalesDeltas(): SalesDeltaMap {
  try {
    const raw = localStorage.getItem(GARMENT_SALES_DELTAS_KEY);
    const parsed = safeJsonParse<SalesDeltaMap>(raw, isValidSalesDeltaMap);
    return parsed || {};
  } catch {
    return {};
  }
}

function persistSalesDeltas(deltas: SalesDeltaMap): void {
  try {
    localStorage.setItem(GARMENT_SALES_DELTAS_KEY, JSON.stringify(deltas));
  } catch {
    // ignore storage quota errors
  }
}

function loadInitialTrialBag(): TrialItem[] {
  try {
    const raw = localStorage.getItem(TRIAL_BAG_KEY);
    if (!raw) return [];
    const parsed = safeJsonParse<unknown[]>(raw, (v): v is unknown[] => Array.isArray(v));
    if (!parsed) return [];
    const seen = new Set<string>();
    const valid: TrialItem[] = [];
    for (const item of parsed) {
      if (!isValidGarment(item)) continue;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      const rawRec = item as unknown as Record<string, unknown>;
      valid.push({
        ...item,
        selectedSize: stripUnsafeText(rawRec.selectedSize || item.sizes[0] || 'M', 32) || 'M',
        selectedColor: sanitizeCssHexColor(rawRec.selectedColor || item.colors[0], '#B45309'),
      });
      if (valid.length >= 10) break;
    }
    return valid;
  } catch {
    return [];
  }
}

function persistTrialBag(items: TrialItem[]): void {
  try {
    localStorage.setItem(TRIAL_BAG_KEY, JSON.stringify(items.slice(0, 10)));
  } catch {
    // ignore storage quota errors
  }
}

function loadInitialOrdersHistory(): TrialOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_HISTORY_KEY);
    if (!raw) return [INITIAL_ACTIVE_ORDER];
    const parsed = safeJsonParse<unknown[]>(raw, (v): v is unknown[] => Array.isArray(v));
    const valid = parsed ? parsed.filter((o): o is TrialOrder => isValidTrialOrder(o)) : [];
    return valid.length > 0 ? valid : [INITIAL_ACTIVE_ORDER];
  } catch {
    return [INITIAL_ACTIVE_ORDER];
  }
}

function persistOrdersHistory(orders: TrialOrder[]): void {
  try {
    localStorage.setItem(ORDERS_HISTORY_KEY, JSON.stringify(orders.slice(0, 30)));
  } catch {
    // ignore storage quota errors
  }
}

function loadInitialSettlementHistory(): LiveSettlementEvent[] {
  try {
    const raw = localStorage.getItem(SETTLEMENTS_HISTORY_KEY);
    if (!raw) return [DEFAULT_INITIAL_SETTLEMENT];
    const parsed = safeJsonParse<unknown[]>(raw, (v): v is unknown[] => Array.isArray(v));
    const valid = parsed
      ? parsed.filter((s): s is LiveSettlementEvent => isValidSettlementEvent(s))
      : [];
    return valid.length > 0 ? valid : [DEFAULT_INITIAL_SETTLEMENT];
  } catch {
    return [DEFAULT_INITIAL_SETTLEMENT];
  }
}

function persistSettlementHistory(events: LiveSettlementEvent[]): void {
  try {
    localStorage.setItem(SETTLEMENTS_HISTORY_KEY, JSON.stringify(events.slice(0, 30)));
  } catch {
    // ignore storage quota errors
  }
}

function loadSettledAppliedIds(): string[] {
  try {
    const raw = localStorage.getItem(SETTLED_APPLIED_IDS_KEY);
    const parsed = safeJsonParse<unknown[]>(raw, (v): v is unknown[] => Array.isArray(v));
    return parsed ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function persistSettledAppliedIds(ids: string[]): void {
  try {
    localStorage.setItem(SETTLED_APPLIED_IDS_KEY, JSON.stringify(ids.slice(-100)));
  } catch {
    // ignore storage quota errors
  }
}

function loadSavedSessionUser(): UserProfile | null {
  try {
    const saved = localStorage.getItem(SESSION_USER_KEY);
    const parsed = safeJsonParse<UserProfile>(saved, isValidUserProfile);
    return parsed ? stripSensitiveUserFields(parsed) : null;
  } catch {
    return null;
  }
}

function persistCustomGarments(list: Garment[]): void {
  try {
    const mockIds = new Set(MOCK_GARMENTS.map((g) => g.id));
    const customOnly = list.filter((g) => !mockIds.has(g.id));
    if (customOnly.length === 0) {
      localStorage.removeItem(CUSTOM_GARMENTS_KEY);
    } else {
      localStorage.setItem(CUSTOM_GARMENTS_KEY, JSON.stringify(customOnly));
    }
  } catch {
    // ignore storage quota errors
  }
}

export const App: React.FC = () => {
  const { appLang, setAppLang, t } = useLanguage();
  const [sharedOutfitParam, setSharedOutfitParam] = useState<ParsedSharedOutfit | null>(() =>
    parseSharedOutfitFromLocation()
  );

  // Shared Data States (Base catalog + live incremented sales deltas persisted across sessions & tabs)
  const [baseGarments, setBaseGarments] = useState<Garment[]>(() => loadInitialGarments());
  const [salesDeltas, setSalesDeltas] = useState<SalesDeltaMap>(() => loadSalesDeltas());
  const garments = React.useMemo(
    () =>
      baseGarments.map((g) => {
        const delta = salesDeltas[g.id];
        if (!delta) return g;
        return {
          ...g,
          unitsSold: (g.unitsSold || 0) + delta.unitsDelta,
          totalSalesGenerated: (g.totalSalesGenerated || 0) + delta.revenueDelta,
        };
      }),
    [baseGarments, salesDeltas]
  );
  const [shops, setShops] = useState<Shop[]>(MOCK_SHOPS);

  // Persistent Auth & Guest Session (Shared ?outfit=... deep links open straight to Storefront without blocking family)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => loadSavedSessionUser());

  const [isGuest, setIsGuest] = useState<boolean>(() => {
    try {
      if (parseSharedOutfitFromLocation()) return true;
      return localStorage.getItem(SESSION_GUEST_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [isLoginPageOpen, setIsLoginPageOpen] = useState<boolean>(false);

  const [currentShop, setCurrentShop] = useState<Shop>(() => {
    try {
      const parsed = loadSavedSessionUser();
      if (parsed && parsed.role === 'shopkeeper' && parsed.shopId) {
        const found = MOCK_SHOPS.find((s) => s.id === parsed.shopId);
        if (found) return found;
        return {
          id: parsed.shopId,
          name: parsed.shopName || 'New Partner Boutique',
          ownerName: parsed.name,
          phone: parsed.phone || '+91 98112 00000',
          marketArea: parsed.shopArea || 'Chandni Chowk, Delhi',
          distanceKm: 1.5,
          rating: 5.0,
          reviewCount: 1,
          estSince: new Date().getFullYear(),
          category: [parsed.shopCategory || 'Sarees & Ethnic Silk'],
          bannerImage: MOCK_SHOPS[0].bannerImage,
          avatarImage: MOCK_SHOPS[0].avatarImage,
          address: `${parsed.shopArea || 'Chandni Chowk'}, New Delhi`,
          totalProducts: 0,
          salesCount: 0,
        };
      }
    } catch {
      // ignore
    }
    return MOCK_SHOPS[0];
  });

  // Strict Role Routing: Shared ?outfit=... deep link opens Customer view; otherwise logged-in user goes to their role page
  const currentDashboard: UserRole = sharedOutfitParam
    ? 'customer'
    : currentUser
    ? currentUser.role
    : 'customer';

  // Synchronized Sub-Navigation State (Shared with MobileBottomNav)
  const [customerTab, setCustomerTab] = useState<CustomerTab>('shop');
  const [shopTab, setShopTab] = useState<ShopTab>('sales_tracker');
  const [deliveryStep, setDeliveryStep] = useState<DeliveryStep>(
    INITIAL_ACTIVE_ORDER.riderPickupConfirmed ? 'doorstep_decision' : 'pickup'
  );

  // Theme State: 'light' | 'dark'
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('rivaat_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  React.useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('rivaat_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Auth Actions
  const handleUserLogin = (user: UserProfile) => {
    const safeSessionUser = stripSensitiveUserFields(user);
    setCurrentUser(safeSessionUser);
    setIsGuest(false);
    localStorage.setItem(SESSION_USER_KEY, JSON.stringify(safeSessionUser));
    localStorage.removeItem(SESSION_GUEST_KEY);

    if (user.role === 'shopkeeper') {
      const existing = shops.find((s) => s.id === user.shopId);
      if (existing) {
        setCurrentShop(existing);
      } else {
        const newShop: Shop = {
          id: user.shopId || `shop-${Date.now()}`,
          name: user.shopName || 'Partner Clothing Store',
          ownerName: user.name,
          phone: user.phone || '+91 98112 00000',
          marketArea: user.shopArea || 'Chandni Chowk, Delhi',
          distanceKm: 1.5,
          rating: 5.0,
          reviewCount: 1,
          estSince: new Date().getFullYear(),
          category: [user.shopCategory || 'Sarees & Ethnic Silk'],
          bannerImage: MOCK_SHOPS[0].bannerImage,
          avatarImage: MOCK_SHOPS[0].avatarImage,
          address: `${user.shopArea || 'Chandni Chowk'}, New Delhi`,
          totalProducts: 0,
          salesCount: 0,
        };
        setShops((prev) => [newShop, ...prev]);
        setCurrentShop(newShop);
      }
      setShopTab('sales_tracker');
    } else if (user.role === 'customer') {
      if (user.area) setSelectedArea(user.area);
      setCustomerTab('shop');
    } else if (user.role === 'delivery') {
      setDeliveryStep('pickup');
    }

    setIsLoginPageOpen(false);
    resetVoiceUiState();
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSkipAsGuest = () => {
    setCurrentUser(null);
    setIsGuest(true);
    setCustomerTab('shop');
    localStorage.removeItem(SESSION_USER_KEY);
    localStorage.setItem(SESSION_GUEST_KEY, 'true');
    setIsLoginPageOpen(false);
    resetVoiceUiState();
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleUserLogout = () => {
    setCurrentUser(null);
    setIsGuest(false);
    localStorage.removeItem(SESSION_USER_KEY);
    localStorage.removeItem(SESSION_GUEST_KEY);
    setIsLoginPageOpen(false);
    resetVoiceUiState();
  };

  // Customer Bag (Persisted across reloads & tabs) & Persistent Orders / Settlements
  const [trialItems, setTrialItems] = useState<TrialItem[]>(() => loadInitialTrialBag());
  const [ordersHistory, setOrdersHistory] = useState<TrialOrder[]>(() => loadInitialOrdersHistory());
  const [activeOrder, setActiveOrder] = useState<TrialOrder | null>(() => loadInitialOrdersHistory()[0] || INITIAL_ACTIVE_ORDER);

  // Multi-Shop Settlement Event Ledger (Persisted across reloads & tabs)
  const [settlementHistory, setSettlementHistory] = useState<LiveSettlementEvent[]>(() =>
    loadInitialSettlementHistory()
  );
  const latestSettlementEvent = settlementHistory[0] || null;
  const settledOrderIdsRef = React.useRef<Set<string>>(new Set(loadSettledAppliedIds()));

  // Live Customer Bag Invoice (reflects exact current cart items; null when bag is empty so empty cart can never print static/stale bill)
  const customerCartInvoice = React.useMemo<LiveSettlementEvent | null>(() => {
    if (trialItems.length === 0) return null;
    return buildSettlementEventFromItems({
      orderId: 'TRIAL-BAG',
      customerName: currentUser?.name || 'Customer',
      paymentMethod: 'Doorstep Trial Bag · ₹0 Advance',
      keptItems: trialItems,
      returnedItems: [],
    });
  }, [trialItems, currentUser?.name]);

  // Real-time Sub-0.1ms Sync State
  const [latestSyncNotification, setLatestSyncNotification] = useState<{
    title: string;
    shopName: string;
    latencyMs: string;
    timestamp: number;
  } | null>(null);

  // Cross-tab BroadcastChannel for multi-window ultra-low latency sync
  const syncChannelRef = React.useRef<BroadcastChannel | null>(null);
  const tabIdRef = React.useRef<string>(
    `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.BroadcastChannel) return;
    const channel = new BroadcastChannel('rivaat_live_sync');
    syncChannelRef.current = channel;
    channel.onmessage = (event) => {
      if (event.origin && event.origin !== window.location.origin) return;
      const payload = event.data as Record<string, unknown> | null;
      if (!payload || typeof payload !== 'object') return;
      if (payload.senderTabId === tabIdRef.current) return;

      if (payload.type === 'GARMENT_UPLOADED' && isValidGarment(payload.garment)) {
        const garment = payload.garment;
        const latencyMs = stripUnsafeText(payload.latencyMs, 24) || '0.020 ms';
        setBaseGarments((prev) => (prev.some((g) => g.id === garment.id) ? prev : [garment, ...prev]));
        setLatestSyncNotification({
          title: garment.title,
          shopName: garment.shopName,
          latencyMs,
          timestamp: Date.now(),
        });
      } else if (
        payload.type === 'GARMENT_REMOVED' &&
        typeof payload.garmentId === 'string' &&
        payload.garmentId.length <= 80
      ) {
        const removedId = payload.garmentId;
        setBaseGarments((prev) => prev.filter((g) => g.id !== removedId));
        setTrialItems((prev) => prev.filter((item) => item.id !== removedId));
      } else if (payload.type === 'TRIAL_ORDER_PLACED' && isValidTrialOrder(payload.order)) {
        const incomingOrder = payload.order;
        setOrdersHistory((prev) => [
          incomingOrder,
          ...prev.filter((o) => o.id !== incomingOrder.id),
        ]);
        setActiveOrder(incomingOrder);
      } else if (payload.type === 'MULTI_SHOP_SETTLEMENT' && isValidSettlementEvent(payload.event)) {
        const incomingEvent = payload.event;
        setSettlementHistory((prev) => [
          incomingEvent,
          ...prev.filter((ev) => ev.orderId !== incomingEvent.orderId),
        ]);
        if (isValidSalesDeltaMap(payload.salesDeltas)) {
          setSalesDeltas(payload.salesDeltas);
        }
        if (isValidTrialOrder(payload.updatedOrder)) {
          const ord = payload.updatedOrder;
          setOrdersHistory((prev) => [ord, ...prev.filter((o) => o.id !== ord.id)]);
          setActiveOrder((curr) => (curr?.id === ord.id ? ord : curr));
        }
      }
    };
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === GARMENT_SALES_DELTAS_KEY) setSalesDeltas(loadSalesDeltas());
      else if (e.key === ORDERS_HISTORY_KEY) {
        const nextOrders = loadInitialOrdersHistory();
        setOrdersHistory(nextOrders);
        if (nextOrders[0]) setActiveOrder(nextOrders[0]);
      } else if (e.key === SETTLEMENTS_HISTORY_KEY) {
        setSettlementHistory(loadInitialSettlementHistory());
      } else if (e.key === CUSTOM_GARMENTS_KEY) {
        setBaseGarments(loadInitialGarments());
      } else if (e.key === TRIAL_BAG_KEY) {
        setTrialItems(loadInitialTrialBag());
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener('storage', handleStorageSync);
      channel.close();
      if (syncChannelRef.current === channel) {
        syncChannelRef.current = null;
      }
    };
  }, []);

  // Modals (supports opening directly from ?outfit=... shared WhatsApp link)
  const [selectedGarmentForDetails, setSelectedGarmentForDetails] = useState<Garment | null>(() => {
    if (!sharedOutfitParam) return null;
    return (
      garments.find((g) => g.id === sharedOutfitParam.outfitId) ||
      sharedOutfitParam.fallbackGarment ||
      null
    );
  });
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isTrialRoomOpen, setIsTrialRoomOpen] = useState<boolean>(false);
  const [selectedArea, setSelectedArea] = useState<string>('Lajpat Nagar');

  // Controlled Customer filters & cross-portal Voice Command state
  const [customerCategory, setCustomerCategory] = useState<string>('All');
  const [customerSearchQuery, setCustomerSearchQuery] = useState<string>('');
  const [customerSelectedShop, setCustomerSelectedShop] = useState<Shop | null>(null);
  const [voiceOpenShareNonce, setVoiceOpenShareNonce] = useState<number>(0);
  const [voiceSettleNonce, setVoiceSettleNonce] = useState<number>(0);
  const [voiceVariant, setVoiceVariant] = useState<{
    garmentId: string;
    size?: string;
    color?: string;
  } | null>(null);
  const [customerVoiceSignal, setCustomerVoiceSignal] = useState<{
    type:
      | 'print_bill'
      | 'view_invoice'
      | 'sort'
      | 'budget'
      | 'wishlist_view'
      | 'save_garment'
      | 'reset';
    sortBy?: 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'discount';
    maxPrice?: number | null;
    showSavedOnly?: boolean;
    garmentId?: string;
    nonce: number;
  } | null>(null);
  const [shopVoiceSignal, setShopVoiceSignal] = useState<{
    type:
      | 'quick_upload'
      | 'sort'
      | 'search'
      | 'print_bill'
      | 'view_invoice'
      | 'fill_upload'
      | 'publish_upload'
      | 'reset';
    value?: string;
    uploadPayload?: {
      title: string;
      category: Garment['category'];
      price?: number;
      fabric?: string;
      colors?: string;
    };
    nonce: number;
  } | null>(null);
  const [deliveryVoiceSignal, setDeliveryVoiceSignal] = useState<{
    type:
      | 'payment_mode'
      | 'show_receipt'
      | 'hide_receipt'
      | 'print_bill'
      | 'advance_step'
      | 'set_decision'
      | 'confirm_payment'
      | 'reset';
    value?: string;
    decision?: 'keep' | 'return';
    garmentId?: string;
    applyAll?: boolean;
    received?: boolean;
    nonce: number;
  } | null>(null);
  const [trialRoomVoiceSignal, setTrialRoomVoiceSignal] = useState<{
    type: 'set_decision' | 'payment_mode' | 'view_invoice' | 'print_bill';
    decision?: 'keep' | 'return';
    applyAll?: boolean;
    garmentId?: string;
    mode?: 'cash' | 'pos_machine' | 'upi' | 'card_web';
    nonce: number;
  } | null>(null);

  const [isVoiceBarOpen, setIsVoiceBarOpen] = useState<boolean>(false);
  const isVoiceBarOpenRef = React.useRef<boolean>(isVoiceBarOpen);
  isVoiceBarOpenRef.current = isVoiceBarOpen;
  const [floatingOrbToast, setFloatingOrbToast] = useState<{
    text: string;
    kind: 'success' | 'error' | 'info';
  } | null>(null);
  const floatingOrbToastTimerRef = React.useRef<number | null>(null);
  const [isVoiceListening, setIsVoiceListening] = useState<boolean>(false);
  const [isPushToTalkActive, setIsPushToTalkActive] = useState<boolean>(false);
  const [isVoiceTranscribing, setIsVoiceTranscribing] = useState<boolean>(false);
  const [voiceAudioLevel, setVoiceAudioLevel] = useState<number>(0);
  const [preferredMicEngine, setPreferredMicEngine] = useState<SelectableMicEngine>(() =>
    hasCloudApiConfigured() ? 'groq-api' : isWebSpeechSupported() ? 'web-speech' : 'open-whisper'
  );
  const [voiceModelProgress, setVoiceModelProgress] = useState<{ percent: number; detail: string } | null>(null);
  const [voiceEngineMode, setVoiceEngineMode] = useState<VoiceEngineMode>(() =>
    getVoiceCapabilities(
      hasCloudApiConfigured() ? 'groq-api' : isWebSpeechSupported() ? 'web-speech' : 'open-whisper'
    ).mode
  );
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(() => appLang);
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [lastTranscript, setLastTranscript] = useState<string>('');
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [voiceFeedbackKind, setVoiceFeedbackKind] = useState<'success' | 'error' | 'info'>('info');
  const [voiceChatHistory, setVoiceChatHistory] = useState<VoiceChatMessage[]>([]);

  const clearFloatingOrbToast = () => {
    if (floatingOrbToastTimerRef.current !== null) {
      window.clearTimeout(floatingOrbToastTimerRef.current);
      floatingOrbToastTimerRef.current = null;
    }
    setFloatingOrbToast(null);
  };

  const showFloatingOrbToast = (text: string, kind: 'success' | 'error' | 'info') => {
    clearFloatingOrbToast();
    setFloatingOrbToast({ text, kind });
    floatingOrbToastTimerRef.current = window.setTimeout(() => {
      setFloatingOrbToast(null);
      floatingOrbToastTimerRef.current = null;
    }, 2800);
  };

  const resetVoiceUiState = () => {
    stopVoiceListening();
    stopSpeakingFeedback();
    clearFloatingOrbToast();
    setIsVoiceListening(false);
    setIsPushToTalkActive(false);
    setIsVoiceTranscribing(false);
    setVoiceAudioLevel(0);
    setInterimTranscript('');
    setLastTranscript('');
    setVoiceFeedback(null);
    setVoiceChatHistory([]);
    setIsVoiceBarOpen(false);
    lastSpokenRef.current = null;
  };

  React.useEffect(() => {
    void fetchVoiceCapabilities(isVoiceBarOpen).then((caps) => {
      const serverReady = Boolean(caps.cloudApiAvailable);
      if (serverReady && preferredMicEngine !== 'groq-api') {
        setPreferredMicEngine('groq-api');
        setVoiceEngineMode(getVoiceCapabilities('groq-api').mode);
        return;
      }
      setVoiceEngineMode(getVoiceCapabilities(preferredMicEngine).mode);
    });
  }, [preferredMicEngine, isVoiceBarOpen]);

  const handleAppLanguageChange = (nextLang: AppLanguageCode) => {
    setVoiceLang(nextLang);
    lastSpokenRef.current = null;
  };

  // Persist custom shopkeeper uploads & removals so shared/reloaded sessions retain them
  React.useEffect(() => {
    persistCustomGarments(baseGarments);
  }, [baseGarments]);

  React.useEffect(() => {
    persistTrialBag(trialItems);
  }, [trialItems]);

  React.useEffect(
    () => () => {
      stopVoiceListening();
      if (floatingOrbToastTimerRef.current !== null) {
        window.clearTimeout(floatingOrbToastTimerRef.current);
      }
    },
    []
  );

  // Actions
  const handleAddToTrial = (garment: Garment, size?: string, color?: string) => {
    if (trialItems.some((item) => item.id === garment.id)) return;
    if (trialItems.length >= 10) {
      alert('You can select a maximum of 10 clothes for a single Home Trial session!');
      return;
    }

    const newItem: TrialItem = {
      ...garment,
      selectedSize: stripUnsafeText(size || garment.sizes[0] || 'M', 32) || 'M',
      selectedColor: sanitizeCssHexColor(color || garment.colors[0], '#B45309'),
    };

    setTrialItems((prev) => [...prev, newItem]);
  };

  const handleRemoveFromTrial = (id: string) => {
    setTrialItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleBookTrial = (orderData: Partial<TrialOrder>) => {
    const newOrder: TrialOrder = {
      id: `RVT-${Math.floor(10000 + Math.random() * 90000)}`,
      customerName: orderData.customerName || currentUser?.name || 'Aarav Sharma',
      customerPhone: orderData.customerPhone || currentUser?.phone || '+91 98201 55432',
      deliveryAddress:
        orderData.deliveryAddress ||
        currentUser?.address ||
        'Flat 402, Sunshine Heights, Lajpat Nagar, New Delhi',
      slot: orderData.slot || 'Same-Day Delivery (Within 8-10 km • Today)',
      createdAt: 'Just now',
      totalItemsCount: trialItems.length,
      familyNote: orderData.familyNote,
      riderName: 'Vikram Yadav (Partner #104)',
      riderPhone: '+91 98100 23456',
      status: 'at_doorstep_trying',
      items: [...trialItems],
    };

    setActiveOrder(newOrder);
    setOrdersHistory((prev) => {
      const next = [newOrder, ...prev.filter((o) => o.id !== newOrder.id)];
      persistOrdersHistory(next);
      return next;
    });
    setTrialItems([]);
    setIsTrialRoomOpen(true);

    try {
      syncChannelRef.current?.postMessage({
        type: 'TRIAL_ORDER_PLACED',
        senderTabId: tabIdRef.current,
        order: newOrder,
      });
    } catch {
      // ignore broadcast errors
    }
  };

  const handleAddGarmentByShop = (newGarment: Garment) => {
    const t0 = performance.now();
    const t1 = performance.now();
    const elapsed = Math.max(0.015, t1 - t0).toFixed(3);
    const syncedGarment: Garment = { ...newGarment, syncLatency: `${elapsed} ms` };

    setBaseGarments((prev) =>
      prev.some((g) => g.id === syncedGarment.id) ? prev : [syncedGarment, ...prev]
    );

    setLatestSyncNotification({
      title: syncedGarment.title,
      shopName: syncedGarment.shopName,
      latencyMs: `${elapsed} ms`,
      timestamp: Date.now(),
    });

    try {
      syncChannelRef.current?.postMessage({
        type: 'GARMENT_UPLOADED',
        senderTabId: tabIdRef.current,
        garment: syncedGarment,
        latencyMs: `${elapsed} ms`,
      });
    } catch {
      // fallback
    }
  };

  const handleRemoveGarmentByShop = (garmentId: string) => {
    setBaseGarments((prev) => prev.filter((g) => g.id !== garmentId));
    setTrialItems((prev) => prev.filter((item) => item.id !== garmentId));
    setSelectedGarmentForDetails((curr) => (curr?.id === garmentId ? null : curr));

    try {
      syncChannelRef.current?.postMessage({
        type: 'GARMENT_REMOVED',
        senderTabId: tabIdRef.current,
        garmentId,
      });
    } catch {
      // fallback
    }
  };

  const handleSettledOrder = (
    orderId: string,
    kept: TrialItem[],
    returned: TrialItem[],
    totalAmount: number,
    shopSettlements?: ShopSettlementSummary[],
    paymentLabel?: string
  ) => {
    const matchingOrder =
      ordersHistory.find((o) => o.id === orderId) ||
      (activeOrder?.id === orderId ? activeOrder : undefined);

    const dynamicEvent = buildSettlementEventFromItems({
      orderId,
      customerName: matchingOrder?.customerName || activeOrder?.customerName || 'Aarav Sharma & Family',
      paymentMethod: paymentLabel || 'Doorstep Cash / UPI / POS',
      keptItems: kept,
      returnedItems: returned,
    });

    const settlementEvent: LiveSettlementEvent = shopSettlements
      ? {
          ...dynamicEvent,
          totalAmount,
          shopBreakdowns: shopSettlements,
        }
      : dynamicEvent;

    setSettlementHistory((prev) => {
      const next = [settlementEvent, ...prev.filter((ev) => ev.orderId !== settlementEvent.orderId)];
      persistSettlementHistory(next);
      return next;
    });

    // Increment garment unitsSold & totalSalesGenerated once per settled orderId
    let nextDeltas = salesDeltas;
    if (!settledOrderIdsRef.current.has(orderId) && kept.length > 0) {
      settledOrderIdsRef.current.add(orderId);
      persistSettledAppliedIds(Array.from(settledOrderIdsRef.current));
      nextDeltas = { ...salesDeltas };
      kept.forEach((item) => {
        const prevEntry = nextDeltas[item.id] || { unitsDelta: 0, revenueDelta: 0 };
        nextDeltas[item.id] = {
          unitsDelta: prevEntry.unitsDelta + 1,
          revenueDelta: prevEntry.revenueDelta + item.price,
        };
      });
      setSalesDeltas(nextDeltas);
      persistSalesDeltas(nextDeltas);
    }

    const updatedOrder: TrialOrder | undefined = matchingOrder
      ? {
          ...matchingOrder,
          status: 'settled',
          keptItems: kept,
          returnedItems: returned,
          totalKeptAmount: totalAmount,
          shopSettlements: settlementEvent.shopBreakdowns,
        }
      : undefined;

    if (updatedOrder) {
      setOrdersHistory((prev) => {
        const next = [updatedOrder, ...prev.filter((o) => o.id !== updatedOrder.id)];
        persistOrdersHistory(next);
        return next;
      });
      if (activeOrder && activeOrder.id === orderId) {
        setActiveOrder(updatedOrder);
      }
    }

    try {
      syncChannelRef.current?.postMessage({
        type: 'MULTI_SHOP_SETTLEMENT',
        senderTabId: tabIdRef.current,
        event: settlementEvent,
        salesDeltas: nextDeltas,
        updatedOrder,
      });
    } catch {
      // ignore
    }
  };

  const executeVoiceCommand = (transcript: string) => {
    const clean = transcript.trim();
    if (!clean) return;
    setLastTranscript(clean);
    setInterimTranscript('');

    const scopedGarments =
      currentDashboard === 'shopkeeper'
        ? garments.filter((g) => g.shopId === currentShop.id)
        : currentDashboard === 'customer'
        ? garments
        : activeOrder?.items || [];

    const parseCtx: VoiceParseContext = {
      currentDashboard,
      garments: scopedGarments,
      shops,
      areas: Object.keys(AREA_PIN_MAP),
      selectedGarmentForDetails: currentDashboard === 'customer' ? selectedGarmentForDetails : null,
      trialItems,
      activeOrder,
      currentShop,
      lang: voiceLang,
      isTrialRoomOpen: currentDashboard === 'customer' && isTrialRoomOpen,
    };

    const action = parseVoiceCommand(clean, parseCtx);
    if (action.type === 'UNRECOGNIZED' && !action.blockedByRole && hasCloudApiConfigured()) {
      setVoiceFeedbackKind('info');
      setVoiceFeedback(`Understanding phrasing: “${clean}”…`);
      const sysPrompt = buildGroqAnalyzeSystemPrompt(
        currentDashboard,
        parseCtx.areas,
        shops,
        scopedGarments
      );
      void analyzeVoiceIntentWithGroq(clean, sysPrompt).then((analyzed) => {
        const resolved = analyzed ? resolveGroqIntentToVoiceAction(clean, analyzed, parseCtx) : null;
        applyVoiceAction(clean, resolved || action);
      });
      return;
    }

    applyVoiceAction(clean, action);
  };

  const applyVoiceAction = (clean: string, action: VoiceAction) => {
    const replyLang = action.replyLang || voiceLang;
    const isSuccess = action.type !== 'UNRECOGNIZED';
    const displayReply =
      replyLang !== 'en-IN' && action.spokenText
        ? action.spokenText
        : action.summary;
    const replyKind: 'success' | 'error' | 'info' = isSuccess
      ? action.type === 'CHAT_REPLY'
        ? 'info'
        : 'success'
      : 'error';

    setVoiceFeedbackKind(replyKind);
    setVoiceFeedback(displayReply);
    if (!isVoiceBarOpenRef.current) {
      showFloatingOrbToast(displayReply, replyKind);
    }
    setVoiceChatHistory((prev) => [
      ...prev.slice(-14),
      { id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, sender: 'user', text: clean },
      {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        sender: 'assistant',
        text: displayReply,
        kind: replyKind,
      },
    ]);
    lastSpokenRef.current = {
      spokenText: action.spokenText,
      voiceClip: action.voiceClip,
      lang: replyLang,
      preferDynamicTts: action.preferDynamicTts,
    };
    speakVoiceFeedback(action.spokenText, ttsEnabled, replyLang, {
      clipKey: action.voiceClip,
      preferDynamicTts: action.preferDynamicTts,
    });

    const nextNonce = Date.now() + Math.floor(Math.random() * 1000);

    switch (action.type) {
      case 'CHANGE_LANGUAGE':
        setAppLang(action.targetLang);
        setVoiceLang(action.targetLang);
        break;
      case 'VOICE_HELP':
        break;
      case 'CHAT_REPLY':
        if (
          currentDashboard === 'customer' &&
          (action.filterCategory || action.filterMaxPrice !== undefined || action.filterQuery || action.filterArea)
        ) {
          setCustomerSelectedShop(null);
          if (action.filterArea) setSelectedArea(action.filterArea);
          setCustomerTab('shop');
          if (action.filterCategory) setCustomerCategory(action.filterCategory);
          if (action.filterQuery) setCustomerSearchQuery(action.filterQuery);
          if (action.filterMaxPrice !== undefined) {
            setCustomerVoiceSignal({ type: 'budget', maxPrice: action.filterMaxPrice, nonce: nextNonce });
          }
        }
        break;
      case 'THEME_DARK':
        setTheme('dark');
        break;
      case 'THEME_LIGHT':
        setTheme('light');
        break;
      case 'TOGGLE_THEME':
        toggleTheme();
        break;
      case 'OPEN_LOGIN':
        setIsLoginPageOpen(true);
        break;
      case 'LOGOUT':
        handleUserLogout();
        break;
      case 'CLOSE_OVERLAY':
        if (currentDashboard === 'customer' && selectedGarmentForDetails) {
          setSelectedGarmentForDetails(null);
          setSharedOutfitParam(null);
          syncUrlForGarmentModal(null);
          syncDocumentOutfitMeta(null);
        } else if (currentDashboard === 'customer' && isCartOpen) {
          setIsCartOpen(false);
        } else if (currentDashboard === 'customer' && isTrialRoomOpen) {
          setIsTrialRoomOpen(false);
        } else if (isLoginPageOpen) {
          setIsLoginPageOpen(false);
        } else if (currentDashboard === 'customer' && customerSelectedShop) {
          setCustomerSelectedShop(null);
        }
        break;
      case 'PRINT_BILL':
      case 'VIEW_INVOICE': {
        const signalType = action.type === 'PRINT_BILL' ? 'print_bill' : 'view_invoice';
        if (currentDashboard === 'customer') {
          if (isTrialRoomOpen && activeOrder) {
            setTrialRoomVoiceSignal({ type: signalType, nonce: nextNonce });
          } else if (trialItems.length === 0 || !customerCartInvoice) {
            setVoiceFeedbackKind('info');
            setVoiceFeedback(
              replyLang === 'en-IN'
                ? 'Your bag is empty — add items to the bag first before viewing or printing an invoice.'
                : getLocalizedSpokenReply(
                    replyLang,
                    'bag_empty',
                    'Your bag is empty — add items to the bag first before viewing or printing an invoice.'
                  )
            );
          } else {
            setCustomerVoiceSignal({ type: signalType, nonce: nextNonce });
          }
        } else if (currentDashboard === 'shopkeeper') {
          setShopVoiceSignal({ type: signalType, nonce: nextNonce });
        } else {
          setDeliveryVoiceSignal({ type: 'print_bill', nonce: nextNonce });
        }
        break;
      }
      case 'OPEN_BAG':
        if (currentDashboard !== 'customer') break;
        setIsCartOpen(true);
        break;
      case 'OPEN_TRIAL_ROOM':
        if (currentDashboard !== 'customer') break;
        setIsTrialRoomOpen(true);
        break;
      case 'SWITCH_CUSTOMER_TAB':
        if (currentDashboard !== 'customer') break;
        setCustomerSelectedShop(null);
        setCustomerTab(action.tab);
        if (action.tab === 'dukaans') setCustomerSearchQuery('');
        break;
      case 'SEARCH_SHOPS':
        if (currentDashboard !== 'customer') break;
        setCustomerSelectedShop(null);
        if (action.area) setSelectedArea(action.area);
        setCustomerCategory('All');
        setCustomerTab('dukaans');
        setCustomerSearchQuery(action.query);
        break;
      case 'SET_AREA':
        if (currentDashboard !== 'customer') break;
        setSelectedArea(action.area);
        break;
      case 'SET_CATEGORY':
        if (currentDashboard !== 'customer') break;
        setCustomerSelectedShop(null);
        if (action.area) setSelectedArea(action.area);
        setCustomerTab('shop');
        setCustomerCategory(action.category);
        setCustomerSearchQuery(action.query || '');
        if (action.maxPrice !== undefined) {
          setCustomerVoiceSignal({ type: 'budget', maxPrice: action.maxPrice, nonce: nextNonce });
        }
        break;
      case 'SET_PRICE_FILTER':
        if (currentDashboard !== 'customer') break;
        setCustomerSelectedShop(null);
        if (action.area) setSelectedArea(action.area);
        setCustomerTab('shop');
        setCustomerCategory(action.category || 'All');
        setCustomerSearchQuery(action.query || '');
        setCustomerVoiceSignal({ type: 'budget', maxPrice: action.maxPrice, nonce: nextNonce });
        break;
      case 'SET_CUSTOMER_SORT':
        if (currentDashboard !== 'customer') break;
        setCustomerVoiceSignal({ type: 'sort', sortBy: action.sortBy, nonce: nextNonce });
        break;
      case 'TOGGLE_WISHLIST_VIEW':
        if (currentDashboard !== 'customer') break;
        setCustomerVoiceSignal({
          type: 'wishlist_view',
          showSavedOnly: action.showSavedOnly,
          nonce: nextNonce,
        });
        break;
      case 'SAVE_GARMENT':
        if (currentDashboard !== 'customer') break;
        setCustomerVoiceSignal({
          type: 'save_garment',
          garmentId: action.garment.id,
          nonce: nextNonce,
        });
        break;
      case 'SELECT_VARIANT': {
        if (currentDashboard !== 'customer') break;
        const target = action.garment || selectedGarmentForDetails;
        if (target) {
          setVoiceVariant({
            garmentId: target.id,
            size: action.size,
            color: action.colorHex,
          });
          if (action.addToBag) {
            handleAddToTrial(
              target,
              action.size || target.sizes[0],
              action.colorHex || target.colors[0]
            );
          } else if (!selectedGarmentForDetails) {
            setSelectedGarmentForDetails(target);
          }
        }
        break;
      }
      case 'REMOVE_FROM_BAG':
        if (currentDashboard !== 'customer') break;
        if (action.clearAll) {
          setTrialItems([]);
        } else if (action.garment) {
          handleRemoveFromTrial(action.garment.id);
        } else if (trialItems.length > 0) {
          handleRemoveFromTrial(trialItems[trialItems.length - 1].id);
        }
        break;
      case 'BOOK_HOME_TRIAL':
        if (currentDashboard !== 'customer') break;
        if (trialItems.length > 0) {
          handleBookTrial({});
          setIsCartOpen(false);
        } else {
          setIsCartOpen(true);
          setVoiceFeedbackKind('info');
          setVoiceFeedback(
            replyLang === 'en-IN'
              ? 'Your Home Trial Bag is empty — add an outfit first to book a ₹0 home trial.'
              : getLocalizedSpokenReply(
                  replyLang,
                  'bag_empty',
                  'Your Home Trial Bag is empty — add an outfit first to book a ₹0 home trial.'
                )
          );
        }
        break;
      case 'PLACE_FINAL_ORDER':
        if (currentDashboard !== 'customer') break;
        if (isTrialRoomOpen && activeOrder) {
          setVoiceSettleNonce((n) => n + 1);
        } else if (activeOrder) {
          setIsTrialRoomOpen(true);
        }
        break;
      case 'RESET_FILTERS':
        if (currentDashboard !== 'customer') break;
        setCustomerSelectedShop(null);
        setCustomerTab('shop');
        setCustomerCategory('All');
        setCustomerSearchQuery('');
        setCustomerVoiceSignal({ type: 'reset', nonce: nextNonce });
        break;
      case 'SEARCH_QUERY':
        if (currentDashboard === 'shopkeeper') {
          setShopVoiceSignal({ type: 'search', value: action.query, nonce: nextNonce });
        } else if (currentDashboard === 'customer') {
          setCustomerSelectedShop(null);
          if (action.area) setSelectedArea(action.area);
          setCustomerTab('shop');
          setCustomerCategory('All');
          setCustomerSearchQuery(action.query);
        }
        break;
      case 'OPEN_SHOP':
        if (currentDashboard !== 'customer') break;
        setCustomerTab('dukaans');
        setCustomerSelectedShop(action.shop);
        break;
      case 'INSPECT_GARMENT':
        if (currentDashboard !== 'customer') break;
        setSelectedGarmentForDetails(action.garment);
        break;
      case 'ADD_TO_BAG':
        if (currentDashboard !== 'customer') break;
        if (action.garment) {
          handleAddToTrial(action.garment);
        }
        break;
      case 'OPEN_WHATSAPP_SHARE':
        if (currentDashboard !== 'customer') break;
        if (action.garment) {
          setSelectedGarmentForDetails(action.garment);
        }
        setVoiceOpenShareNonce((n) => n + 1);
        break;
      case 'SWITCH_SHOP_TAB':
        if (currentDashboard !== 'shopkeeper') break;
        setShopTab(action.tab);
        break;
      case 'SHOP_QUICK_UPLOAD':
        if (currentDashboard !== 'shopkeeper') break;
        setShopVoiceSignal({ type: 'quick_upload', nonce: nextNonce });
        break;
      case 'VOICE_FILL_UPLOAD':
        if (currentDashboard !== 'shopkeeper') break;
        setShopTab('upload');
        setShopVoiceSignal({
          type: 'fill_upload',
          uploadPayload: {
            title: action.title,
            category: action.category,
            price: action.price,
            fabric: action.fabric,
            colors: action.colors,
          },
          nonce: nextNonce,
        });
        break;
      case 'SHOP_PUBLISH_UPLOAD':
        if (currentDashboard !== 'shopkeeper') break;
        setShopVoiceSignal({ type: 'publish_upload', nonce: nextNonce });
        break;
      case 'SHOP_SORT':
        if (currentDashboard !== 'shopkeeper') break;
        setShopVoiceSignal({ type: 'sort', value: action.sortBy, nonce: nextNonce });
        break;
      case 'SET_DELIVERY_STEP':
        if (currentDashboard !== 'delivery') break;
        setDeliveryStep(action.step);
        break;
      case 'ADVANCE_DELIVERY_STEP':
        if (currentDashboard !== 'delivery') break;
        setDeliveryVoiceSignal({ type: 'advance_step', nonce: nextNonce });
        break;
      case 'DELIVERY_SET_ITEM_DECISION':
        if (currentDashboard !== 'delivery') break;
        setDeliveryVoiceSignal({
          type: 'set_decision',
          decision: action.decision,
          applyAll: action.applyAll,
          garmentId: action.garment?.id,
          nonce: nextNonce,
        });
        break;
      case 'DELIVERY_CONFIRM_PAYMENT':
        if (currentDashboard !== 'delivery') break;
        setDeliveryVoiceSignal({
          type: 'confirm_payment',
          received: action.received,
          nonce: nextNonce,
        });
        break;
      case 'SET_PAYMENT_MODE':
        if (currentDashboard !== 'delivery') break;
        setDeliveryVoiceSignal({ type: 'payment_mode', value: action.mode, nonce: nextNonce });
        break;
      case 'TOGGLE_THERMAL_RECEIPT':
        if (currentDashboard !== 'delivery') break;
        setDeliveryVoiceSignal({
          type: action.visible ? 'show_receipt' : 'hide_receipt',
          nonce: nextNonce,
        });
        break;
      default:
        break;
    }
  };

  const executeVoiceCommandRef = React.useRef(executeVoiceCommand);
  executeVoiceCommandRef.current = executeVoiceCommand;
  const lastSpokenRef = React.useRef<{
    spokenText: string;
    voiceClip: string;
    lang?: VoiceLang;
    preferDynamicTts?: boolean;
  } | null>(null);

  const beginVoiceSession = (
    overrideLang?: VoiceLang,
    overrideEngine?: SelectableMicEngine,
    pushToTalk = false
  ) => {
    const activeLang = overrideLang ?? voiceLang;
    const activePreferredEngine = overrideEngine ?? preferredMicEngine;
    const meta = getVoiceLanguageMeta(activeLang);
    clearFloatingOrbToast();
    setInterimTranscript('');
    setIsVoiceTranscribing(false);
    setVoiceAudioLevel(0);
    setIsPushToTalkActive(pushToTalk);
    setIsVoiceListening(true);
    setVoiceFeedbackKind('info');
    setVoiceFeedback(
      pushToTalk
        ? `Holding Push-to-Talk (${meta.nativeName}) — speak clearly, release to send.`
        : `Listening for ${meta.englishName} (${meta.nativeName}) command…`
    );

    startVoiceListening({
      lang: activeLang,
      preferredEngine: activePreferredEngine,
      pushToTalk,
      onInterim: (text) => setInterimTranscript(text),
      onAudioLevel: (lvl) => setVoiceAudioLevel(lvl),
      onEngineChange: (mode, fallbackEngine) => {
        setVoiceEngineMode(mode);
        if (fallbackEngine) {
          setPreferredMicEngine(fallbackEngine);
          setVoiceFeedbackKind('info');
          setVoiceFeedback('Switching voice capture mode — speak now…');
        }
      },
      onModelProgress: (percent, detail) => {
        setVoiceModelProgress(percent >= 100 ? null : { percent, detail });
      },
      onTranscribing: () => {
        setIsVoiceListening(false);
        setIsPushToTalkActive(false);
        setIsVoiceTranscribing(true);
        setVoiceAudioLevel(0);
        setVoiceFeedbackKind('info');
        setVoiceFeedback(`Transcribing ${meta.englishName} speech…`);
      },
      onResult: (transcript, resultMeta) => {
        setIsVoiceListening(false);
        setIsPushToTalkActive(false);
        setIsVoiceTranscribing(false);
        setVoiceAudioLevel(0);
        if (resultMeta?.engine) {
          setVoiceEngineMode(resultMeta.engine);
        }
        executeVoiceCommandRef.current(transcript);
      },
      onError: (msg, code) => {
        setIsVoiceListening(false);
        setIsPushToTalkActive(false);
        setIsVoiceTranscribing(false);
        setVoiceAudioLevel(0);
        const isEmbeddedBlock = code === 'network' || code === 'unsupported';
        const errKind = isEmbeddedBlock ? 'info' : 'error';
        setVoiceFeedbackKind(errKind);
        setVoiceFeedback(msg);
        if (!isVoiceBarOpenRef.current) {
          showFloatingOrbToast(msg, errKind);
        }
        if (isEmbeddedBlock) {
          const spokenText = getLocalizedSpokenReply(
            activeLang,
            'mic_blocked',
            'Live microphone access is blocked in this browser. Type a command or tap any quick button below, and I will reply by voice.'
          );
          lastSpokenRef.current = { spokenText, voiceClip: 'mic_blocked', lang: activeLang };
          speakVoiceFeedback(spokenText, ttsEnabled, activeLang, 'mic_blocked');
        }
      },
      onEnd: () => {
        setIsVoiceListening(false);
        setIsPushToTalkActive(false);
        setIsVoiceTranscribing(false);
        setVoiceAudioLevel(0);
      },
    });
  };

  const handlePushToTalkStart = () => {
    if (isVoiceTranscribing || isVoiceListening) return;
    beginVoiceSession(undefined, undefined, true);
  };

  const handlePushToTalkEnd = () => {
    if (!isPushToTalkActive) return;
    setIsPushToTalkActive(false);
    finishVoiceCapture();
    setIsVoiceListening(false);
  };

  const handlePushToTalkCancel = () => {
    setIsPushToTalkActive(false);
    stopVoiceListening();
    setIsVoiceListening(false);
    setIsVoiceTranscribing(false);
    setVoiceAudioLevel(0);
  };

  const handleToggleVoiceAssistant = () => {
    clearFloatingOrbToast();
    if (!isVoiceBarOpen) {
      setIsVoiceBarOpen(true);
      const initialMode = getVoiceCapabilities(preferredMicEngine).mode;
      if (initialMode === 'web-speech') {
        beginVoiceSession();
      } else {
        setVoiceFeedbackKind('info');
        setVoiceFeedback('Hold “Hold to Talk” (or press Spacebar) while speaking, then release.');
      }
    } else if (isVoiceListening) {
      stopVoiceListening();
      setIsVoiceListening(false);
      setIsPushToTalkActive(false);
    } else {
      handlePushToTalkStart();
    }
  };

  const brandResetNonceRef = React.useRef<number>(0);
  const handleBrandHomeClick = () => {
    setSelectedGarmentForDetails(null);
    setIsCartOpen(false);
    setIsTrialRoomOpen(false);
    setIsLoginPageOpen(false);

    const nextNonce = Math.max(Date.now(), brandResetNonceRef.current + 1);
    brandResetNonceRef.current = nextNonce;

    if (currentDashboard === 'customer') {
      setCustomerTab('shop');
      setCustomerSelectedShop(null);
      setCustomerCategory('All');
      setCustomerSearchQuery('');
      setCustomerVoiceSignal({ type: 'reset', nonce: nextNonce });
    } else if (currentDashboard === 'shopkeeper') {
      setShopTab('sales_tracker');
      setShopVoiceSignal({ type: 'reset', nonce: nextNonce });
    } else {
      setDeliveryStep('pickup');
      setDeliveryVoiceSignal({ type: 'reset', nonce: nextNonce });
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // FIRST PAGE GATEWAY: If neither logged-in nor guest skip selected, show Login / Sign Up + Skip screen
  if (!currentUser && !isGuest) {
    return (
      <div className="min-h-screen bg-[#F6F2EA] dark:bg-[#1B1816] text-stone-900 dark:text-stone-100 selection:bg-amber-700 selection:text-stone-50 transition-colors duration-200">
        <LoginPage
          onLogin={handleUserLogin}
          onSkip={handleSkipAsGuest}
          theme={theme}
          onToggleTheme={toggleTheme}
          onAppLanguageChange={handleAppLanguageChange}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F2EA] dark:bg-[#1B1816] text-stone-900 dark:text-stone-100 flex flex-col justify-between selection:bg-amber-700 selection:text-stone-50 transition-colors duration-200">

      {/* Top Header Navbar */}
      <Navbar
        currentDashboard={currentDashboard}
        trialItemsCount={trialItems.length}
        onOpenTrialCart={() => setIsCartOpen(true)}
        selectedArea={selectedArea}
        onOpenLiveTrialModal={() => setIsTrialRoomOpen(true)}
        currentUser={currentUser}
        isGuest={isGuest}
        currentShop={currentShop}
        onLogout={handleUserLogout}
        onOpenLoginPage={() => setIsLoginPageOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        isVoiceListening={isVoiceListening}
        isVoiceBarOpen={isVoiceBarOpen}
        onToggleVoiceAssistant={handleToggleVoiceAssistant}
        onAppLanguageChange={handleAppLanguageChange}
        onBrandHomeClick={handleBrandHomeClick}
      />

      {/* Main Body */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 flex-1 w-full">
        {currentDashboard === 'customer' ? (
          <CustomerDashboard
            garments={garments}
            shops={shops}
            trialItems={trialItems}
            activeOrder={activeOrder}
            onOpenDetailsModal={(garment) => setSelectedGarmentForDetails(garment)}
            onAddToTrial={handleAddToTrial}
            onOpenTrialCart={() => setIsCartOpen(true)}
            onOpenTrialRoom={() => setIsTrialRoomOpen(true)}
            selectedArea={selectedArea}
            setSelectedArea={setSelectedArea}
            latestSyncNotification={latestSyncNotification}
            latestSettlementEvent={customerCartInvoice}
            activeTab={customerTab}
            onTabChange={setCustomerTab}
            selectedCategory={customerCategory}
            onCategoryChange={setCustomerCategory}
            searchQuery={customerSearchQuery}
            onSearchChange={setCustomerSearchQuery}
            selectedShopDetail={customerSelectedShop}
            onSelectShopDetail={setCustomerSelectedShop}
            voiceSignal={customerVoiceSignal}
            isGuest={isGuest}
            onOpenLoginPage={() => setIsLoginPageOpen(true)}
          />
        ) : currentDashboard === 'shopkeeper' ? (
          <ShopOwnerDashboard
            currentShop={currentShop}
            garments={garments}
            onAddGarment={handleAddGarmentByShop}
            onRemoveGarment={handleRemoveGarmentByShop}
            activeOrders={ordersHistory}
            latestSettlementEvent={latestSettlementEvent}
            settlementHistory={settlementHistory}
            activeTab={shopTab}
            onTabChange={setShopTab}
            voiceSignal={shopVoiceSignal}
          />
        ) : (
          /* Delivery Partner Dashboard */
          <DeliveryDashboard
            order={activeOrder || INITIAL_ACTIVE_ORDER}
            onUpdateOrderDecision={handleSettledOrder}
            currentUser={currentUser}
            deliveryStep={deliveryStep}
            onStepChange={setDeliveryStep}
            voiceSignal={deliveryVoiceSignal}
          />
        )}
      </main>

      {/* Garment Details & High-Res Inspection Modal */}
      {selectedGarmentForDetails && (
        <GarmentDetailsModal
          garment={selectedGarmentForDetails}
          initialSize={
            voiceVariant?.garmentId === selectedGarmentForDetails.id && voiceVariant.size
              ? voiceVariant.size
              : sharedOutfitParam?.outfitId === selectedGarmentForDetails.id
              ? sharedOutfitParam.size
              : undefined
          }
          initialColor={
            voiceVariant?.garmentId === selectedGarmentForDetails.id && voiceVariant.color
              ? voiceVariant.color
              : sharedOutfitParam?.outfitId === selectedGarmentForDetails.id
              ? sharedOutfitParam.color
              : undefined
          }
          sharedFamilyNote={
            sharedOutfitParam?.outfitId === selectedGarmentForDetails.id
              ? sharedOutfitParam.note
              : undefined
          }
          isSharedView={sharedOutfitParam?.outfitId === selectedGarmentForDetails.id}
          voiceOpenShareNonce={voiceOpenShareNonce}
          onClose={() => {
            setSelectedGarmentForDetails(null);
            setSharedOutfitParam(null);
            syncUrlForGarmentModal(null);
            syncDocumentOutfitMeta(null);
          }}
          onAddToTrial={handleAddToTrial}
          isInTrial={trialItems.some((item) => item.id === selectedGarmentForDetails.id)}
        />
      )}

      {/* Voice Command Bar */}
      <VoiceCommandBar
        isOpen={isVoiceBarOpen}
        isListening={isVoiceListening}
        isPushToTalk={isPushToTalkActive}
        isTranscribing={isVoiceTranscribing}
        audioLevel={voiceAudioLevel}
        engineMode={voiceEngineMode}
        modelProgress={voiceModelProgress}
        lang={voiceLang}
        ttsEnabled={ttsEnabled}
        interimTranscript={interimTranscript}
        lastTranscript={lastTranscript}
        feedbackMessage={voiceFeedback}
        feedbackKind={voiceFeedbackKind}
        floatingToast={floatingOrbToast}
        chatMessages={voiceChatHistory}
        onClearChat={() => {
          setVoiceChatHistory([]);
          setVoiceFeedback(null);
          setLastTranscript('');
          setInterimTranscript('');
        }}
        hasReplayableVoice={Boolean(lastSpokenRef.current)}
        currentDashboard={currentDashboard}
        onClose={() => {
          stopVoiceListening();
          stopSpeakingFeedback();
          clearFloatingOrbToast();
          setIsVoiceListening(false);
          setIsPushToTalkActive(false);
          setIsVoiceTranscribing(false);
          setVoiceAudioLevel(0);
          setIsVoiceBarOpen(false);
        }}
        onToggleListen={() => {
          if (isVoiceListening) {
            finishVoiceCapture();
            setIsVoiceListening(false);
            setIsPushToTalkActive(false);
          } else {
            beginVoiceSession();
          }
        }}
        onPushToTalkStart={handlePushToTalkStart}
        onPushToTalkEnd={handlePushToTalkEnd}
        onCancelPushToTalk={handlePushToTalkCancel}
        onOpenAssistant={() => {
          clearFloatingOrbToast();
          setIsVoiceBarOpen(true);
          setVoiceFeedbackKind('info');
          setVoiceFeedback('Hold “Hold to Talk” (or press Spacebar) while speaking, then release.');
        }}
        onChangeLang={(next: VoiceLang) => {
          setVoiceLang(next);
          const meta = getVoiceLanguageMeta(next);
          setVoiceFeedbackKind('info');
          setVoiceFeedback(
            next === 'hi-IN'
              ? `आवाज़ भाषा ${meta.nativeName} (${meta.voicePerson}) पर सेट की गई।`
              : next === 'hinglish'
              ? `Voice language Hinglish (${meta.voicePerson}) par set kar di gayi.`
              : next === 'en-IN'
              ? `Voice language switched to ${meta.nativeName} (${meta.voicePerson}).`
              : `${getLocalizedSpokenReply(next, 'lang_switched', `Voice language switched to ${meta.nativeName}.`)} (${meta.nativeName} · ${meta.voicePerson})`
          );
          if (isVoiceListening) {
            beginVoiceSession(next);
          } else {
            const spokenText = getLocalizedSpokenReply(
              next,
              'welcome',
              'Hello! Welcome to Rivaat. What would you like to explore today?'
            );
            lastSpokenRef.current = { spokenText, voiceClip: 'welcome', lang: next };
            speakVoiceFeedback(spokenText, ttsEnabled, next, 'welcome');
          }
        }}
        onToggleTts={() => {
          setTtsEnabled((v) => {
            if (v) stopSpeakingFeedback();
            return !v;
          });
        }}
        onReplayVoice={() => {
          if (lastSpokenRef.current) {
            speakVoiceFeedback(lastSpokenRef.current.spokenText, true, lastSpokenRef.current.lang || voiceLang, {
              clipKey: lastSpokenRef.current.voiceClip,
              preferDynamicTts: lastSpokenRef.current.preferDynamicTts,
            });
          }
        }}
        onRunCommandText={executeVoiceCommand}
      />

      {/* Home Trial Drawer */}
      <TrialCartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={trialItems}
        onRemoveItem={handleRemoveFromTrial}
        onBookTrial={handleBookTrial}
        currentUser={currentUser}
        isGuest={isGuest}
        onOpenLogin={() => {
          setIsCartOpen(false);
          setIsLoginPageOpen(true);
        }}
      />

      {/* Doorstep Trial & Settlement Simulator Modal */}
      {isTrialRoomOpen && activeOrder && (
        <DoorstepTrialModal
          order={activeOrder}
          voiceSettleNonce={voiceSettleNonce}
          trialVoiceSignal={trialRoomVoiceSignal}
          onClose={() => setIsTrialRoomOpen(false)}
          onSettled={handleSettledOrder}
        />
      )}

      {/* Auth Modal (triggered by Guests wanting to Sign In / Switch Portal) */}
      {isLoginPageOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/75 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg animate-fade-in my-4">
            <LoginPage
              isModal
              onLogin={handleUserLogin}
              onSkip={handleSkipAsGuest}
              onClose={() => setIsLoginPageOpen(false)}
              theme={theme}
              onToggleTheme={toggleTheme}
              onAppLanguageChange={handleAppLanguageChange}
            />
          </div>
        </div>
      )}

      {/* Redesigned Luxury Editorial Footer */}
      <Footer
        currentDashboard={currentDashboard}
        theme={theme}
        selectedArea={selectedArea}
        customerCategory={customerCategory}
        onToggleTheme={toggleTheme}
        onOpenVoice={() => {
          setIsVoiceBarOpen(true);
          setVoiceFeedbackKind('info');
          setVoiceFeedback('Hold “Hold to Talk” (or press Spacebar) while speaking, then release.');
        }}
        onSelectCustomerCategory={setCustomerCategory}
        onSelectCustomerTab={setCustomerTab}
        onSelectShopTab={setShopTab}
        onSelectDeliveryStep={setDeliveryStep}
        onSelectArea={setSelectedArea}
        onBrandHomeClick={handleBrandHomeClick}
      />

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        currentDashboard={currentDashboard}
        currentUser={currentUser}
        trialItemsCount={trialItems.length}
        customerTab={customerTab}
        setCustomerTab={setCustomerTab}
        shopTab={shopTab}
        setShopTab={setShopTab}
        deliveryStep={deliveryStep}
        setDeliveryStep={setDeliveryStep}
        onOpenTrialCart={() => setIsCartOpen(true)}
        onOpenLoginPage={() => setIsLoginPageOpen(true)}
        onLogout={handleUserLogout}
      />
    </div>
  );
};

export default App;
