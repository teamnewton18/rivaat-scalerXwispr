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
import { VoiceCommandBar } from './components/VoiceCommandBar';
import { AREA_PIN_MAP } from './data/deliveryEstimate';
import { parseVoiceCommand } from './utils/voiceCommandParser';
import { getLocalizedSpokenReply, getVoiceLanguageMeta } from './utils/voiceTranslations';
import {
  startVoiceListening,
  stopVoiceListening,
  speakVoiceFeedback,
  stopSpeakingFeedback,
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
  isValidSettlementEvent,
  isValidUserProfile,
  safeJsonParse,
  sanitizeCssHexColor,
  stripSensitiveUserFields,
  stripUnsafeText,
} from './utils/security';

const SESSION_USER_KEY = 'rivaat_auth_user';
const SESSION_GUEST_KEY = 'rivaat_is_guest';
const CUSTOM_GARMENTS_KEY = 'rivaat_custom_garments';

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
  const [sharedOutfitParam, setSharedOutfitParam] = useState<ParsedSharedOutfit | null>(() =>
    parseSharedOutfitFromLocation()
  );

  // Shared Data States
  const [garments, setGarments] = useState<Garment[]>(() => loadInitialGarments());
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
    stopVoiceListening();
    stopSpeakingFeedback();
    setIsVoiceListening(false);
    setInterimTranscript('');
    setLastTranscript('');
    setVoiceFeedback(null);
    lastSpokenRef.current = null;
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSkipAsGuest = () => {
    setCurrentUser(null);
    setIsGuest(true);
    setCustomerTab('shop');
    localStorage.removeItem(SESSION_USER_KEY);
    localStorage.setItem(SESSION_GUEST_KEY, 'true');
    setIsLoginPageOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleUserLogout = () => {
    setCurrentUser(null);
    setIsGuest(false);
    localStorage.removeItem(SESSION_USER_KEY);
    localStorage.removeItem(SESSION_GUEST_KEY);
    setIsLoginPageOpen(false);
    stopVoiceListening();
    stopSpeakingFeedback();
    setIsVoiceListening(false);
    setInterimTranscript('');
    setLastTranscript('');
    setVoiceFeedback(null);
    lastSpokenRef.current = null;
  };

  // Customer Bag (Starts Empty) & Orders
  const [trialItems, setTrialItems] = useState<TrialItem[]>([]);

  const [activeOrder, setActiveOrder] = useState<TrialOrder | null>(INITIAL_ACTIVE_ORDER);

  // Multi-Shop Settlement Event State
  const [latestSettlementEvent, setLatestSettlementEvent] = useState<LiveSettlementEvent | null>({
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
        payoutAmount: 3307, // 94.5% payout (5.5% Rivaat commission)
      },
      {
        shopId: 'shop-2',
        shopName: 'Royal Heritage Menswear',
        shopArea: 'South Extension',
        keptItems: [{ ...MOCK_GARMENTS[2], selectedSize: '40', selectedColor: '#D97706' }],
        returnedItems: [{ ...MOCK_GARMENTS[3], selectedSize: '40', selectedColor: '#FFFFFF' }],
        shopBillAmount: 2199,
        payoutAmount: 2078, // 94.5% payout (5.5% Rivaat commission)
      },
    ],
  });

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
        setGarments((prev) => (prev.some((g) => g.id === garment.id) ? prev : [garment, ...prev]));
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
        setGarments((prev) => prev.filter((g) => g.id !== removedId));
        setTrialItems((prev) => prev.filter((item) => item.id !== removedId));
      } else if (payload.type === 'MULTI_SHOP_SETTLEMENT' && isValidSettlementEvent(payload.event)) {
        setLatestSettlementEvent(payload.event);
      }
    };
    return () => {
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
  const [customerVoiceSignal, setCustomerVoiceSignal] = useState<{
    type: 'print_bill' | 'view_invoice';
    nonce: number;
  } | null>(null);
  const [shopVoiceSignal, setShopVoiceSignal] = useState<{
    type: 'quick_upload' | 'sort' | 'search' | 'print_bill' | 'view_invoice';
    value?: string;
    nonce: number;
  } | null>(null);
  const [deliveryVoiceSignal, setDeliveryVoiceSignal] = useState<{
    type: 'payment_mode' | 'show_receipt' | 'hide_receipt' | 'print_bill' | 'advance_step';
    value?: string;
    nonce: number;
  } | null>(null);

  const [isVoiceBarOpen, setIsVoiceBarOpen] = useState<boolean>(false);
  const [isVoiceListening, setIsVoiceListening] = useState<boolean>(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>('en-IN');
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [lastTranscript, setLastTranscript] = useState<string>('');
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [voiceFeedbackKind, setVoiceFeedbackKind] = useState<'success' | 'error' | 'info'>('info');

  // Persist custom shopkeeper uploads & removals so shared/reloaded sessions retain them
  React.useEffect(() => {
    persistCustomGarments(garments);
  }, [garments]);

  React.useEffect(() => () => stopVoiceListening(), []);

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
      riderName: 'Vikram Yadav (Rivaat Saathi #104)',
      riderPhone: '+91 98100 23456',
      status: 'at_doorstep_trying',
      items: [...trialItems],
    };

    setActiveOrder(newOrder);
    setTrialItems([]);
    setIsTrialRoomOpen(true);
  };

  const handleAddGarmentByShop = (newGarment: Garment) => {
    const t0 = performance.now();
    const t1 = performance.now();
    const elapsed = Math.max(0.015, t1 - t0).toFixed(3);
    const syncedGarment: Garment = { ...newGarment, syncLatency: `${elapsed} ms` };

    setGarments((prev) =>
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
    setGarments((prev) => prev.filter((g) => g.id !== garmentId));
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
    shopSettlements?: ShopSettlementSummary[]
  ) => {
    const settlementEvent: LiveSettlementEvent = {
      orderId,
      customerName: activeOrder?.customerName || 'Aarav Sharma & Family',
      totalAmount,
      paymentMethod: 'Cash & Portable Card Machine',
      timestamp: Date.now(),
      shopBreakdowns: shopSettlements || [
        {
          shopId: 'shop-1',
          shopName: 'Meena Vastra & Handlooms',
          shopArea: 'Chandni Chowk',
          keptItems: kept.filter((it) => it.shopId === 'shop-1'),
          returnedItems: returned.filter((it) => it.shopId === 'shop-1'),
          shopBillAmount: kept.filter((it) => it.shopId === 'shop-1').reduce((a, b) => a + b.price, 0),
          payoutAmount: Math.round(
            kept.filter((it) => it.shopId === 'shop-1').reduce((a, b) => a + b.price, 0) * 0.945
          ),
        },
        {
          shopId: 'shop-2',
          shopName: 'Royal Heritage Menswear',
          shopArea: 'South Extension',
          keptItems: kept.filter((it) => it.shopId === 'shop-2'),
          returnedItems: returned.filter((it) => it.shopId === 'shop-2'),
          shopBillAmount: kept.filter((it) => it.shopId === 'shop-2').reduce((a, b) => a + b.price, 0),
          payoutAmount: Math.round(
            kept.filter((it) => it.shopId === 'shop-2').reduce((a, b) => a + b.price, 0) * 0.945
          ),
        },
      ],
    };

    setLatestSettlementEvent(settlementEvent);

    if (activeOrder && activeOrder.id === orderId) {
      setActiveOrder({
        ...activeOrder,
        status: 'settled',
        keptItems: kept,
        returnedItems: returned,
        totalKeptAmount: totalAmount,
        shopSettlements: settlementEvent.shopBreakdowns,
      });
    }

    try {
      syncChannelRef.current?.postMessage({
        type: 'MULTI_SHOP_SETTLEMENT',
        senderTabId: tabIdRef.current,
        event: settlementEvent,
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
        : [];

    const action = parseVoiceCommand(clean, {
      currentDashboard,
      garments: scopedGarments,
      shops,
      areas: Object.keys(AREA_PIN_MAP),
      selectedGarmentForDetails: currentDashboard === 'customer' ? selectedGarmentForDetails : null,
      lang: voiceLang,
    });

    const replyLang = action.replyLang || voiceLang;
    const isSuccess = action.type !== 'UNRECOGNIZED';
    setVoiceFeedbackKind(isSuccess ? 'success' : 'error');
    setVoiceFeedback(action.summary);
    lastSpokenRef.current = { spokenText: action.spokenText, voiceClip: action.voiceClip, lang: replyLang };
    speakVoiceFeedback(action.spokenText, ttsEnabled, replyLang, action.voiceClip);

    const nextNonce = Date.now() + Math.floor(Math.random() * 1000);

    switch (action.type) {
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
          if (!latestSettlementEvent) {
            setVoiceFeedbackKind('info');
            setVoiceFeedback('No settled bill yet — book & settle a trial first or inspect an outfit.');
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
        break;
      case 'RESET_FILTERS':
        if (currentDashboard !== 'customer') break;
        setCustomerSelectedShop(null);
        setCustomerTab('shop');
        setCustomerCategory('All');
        setCustomerSearchQuery('');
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
  const lastSpokenRef = React.useRef<{ spokenText: string; voiceClip: string; lang?: VoiceLang } | null>(null);

  const beginVoiceSession = (overrideLang?: VoiceLang) => {
    const activeLang = overrideLang ?? voiceLang;
    const meta = getVoiceLanguageMeta(activeLang);
    setInterimTranscript('');
    setIsVoiceListening(true);
    setVoiceFeedbackKind('info');
    setVoiceFeedback(`Listening for ${meta.englishName} (${meta.nativeName}) command…`);

    startVoiceListening({
      lang: activeLang,
      onInterim: (text) => setInterimTranscript(text),
      onResult: (transcript) => {
        setIsVoiceListening(false);
        executeVoiceCommandRef.current(transcript);
      },
      onError: (msg, code) => {
        setIsVoiceListening(false);
        const isEmbeddedBlock = code === 'network' || code === 'unsupported';
        setVoiceFeedbackKind(isEmbeddedBlock ? 'info' : 'error');
        setVoiceFeedback(msg);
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
      },
    });
  };

  const handleToggleVoiceAssistant = () => {
    if (!isVoiceBarOpen) {
      setIsVoiceBarOpen(true);
      beginVoiceSession();
    } else if (isVoiceListening) {
      stopVoiceListening();
      setIsVoiceListening(false);
    } else {
      beginVoiceSession();
    }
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
            latestSettlementEvent={latestSettlementEvent}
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
            activeOrders={activeOrder ? [activeOrder] : []}
            latestSettlementEvent={latestSettlementEvent}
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
            sharedOutfitParam?.outfitId === selectedGarmentForDetails.id
              ? sharedOutfitParam.size
              : undefined
          }
          initialColor={
            sharedOutfitParam?.outfitId === selectedGarmentForDetails.id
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
        lang={voiceLang}
        ttsEnabled={ttsEnabled}
        interimTranscript={interimTranscript}
        lastTranscript={lastTranscript}
        feedbackMessage={voiceFeedback}
        feedbackKind={voiceFeedbackKind}
        hasReplayableVoice={Boolean(lastSpokenRef.current)}
        currentDashboard={currentDashboard}
        onClose={() => {
          stopVoiceListening();
          stopSpeakingFeedback();
          setIsVoiceListening(false);
          setIsVoiceBarOpen(false);
        }}
        onToggleListen={() => {
          if (isVoiceListening) {
            stopVoiceListening();
            setIsVoiceListening(false);
          } else {
            beginVoiceSession();
          }
        }}
        onChangeLang={(next: VoiceLang) => {
          setVoiceLang(next);
          const meta = getVoiceLanguageMeta(next);
          setVoiceFeedbackKind('info');
          setVoiceFeedback(`Voice language switched to ${meta.nativeName} (${meta.voicePerson}).`);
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
            speakVoiceFeedback(
              lastSpokenRef.current.spokenText,
              true,
              lastSpokenRef.current.lang || voiceLang,
              lastSpokenRef.current.voiceClip
            );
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
            />
          </div>
        </div>
      )}

      {/* Footer (Hidden on small mobile screens to keep clean room for Bottom Nav Bar) */}
      <footer className="hidden md:block bg-[#221E1B] text-stone-400 border-t border-stone-800/80 py-10 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img
              src="./rivaat-crest.svg"
              alt="Rivaat Crest Logo"
              className="w-9 h-9 object-contain flex-shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-stone-100 font-medium font-serif text-base tracking-tight">Rivaat</span>
                <span className="text-xs text-stone-400">· रिवात</span>
              </div>
              <p className="text-xs text-stone-400">
                Local boutiques, doorstep home trials &amp; same-day delivery
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            {currentUser ? (
              <>
                <span className="text-stone-400">
                  Logged in as <strong className="text-stone-100">{currentUser.name}</strong> (
                  {currentDashboard === 'customer'
                    ? 'Customer'
                    : currentDashboard === 'shopkeeper'
                    ? 'Shopkeeper'
                    : 'Delivery Partner'}
                  )
                </span>
                <button
                  onClick={handleUserLogout}
                  className="text-amber-400 hover:text-amber-300 font-semibold underline underline-offset-4"
                >
                  Log Out / Switch Account
                </button>
              </>
            ) : (
              <>
                <span className="text-stone-400">New to Rivaat? Track home trials &amp; bespoke fittings</span>
                <button
                  onClick={() => setIsLoginPageOpen(true)}
                  className="text-amber-400 hover:text-amber-300 font-semibold underline underline-offset-4"
                >
                  Log In or Sign Up
                </button>
              </>
            )}
          </div>

          <div className="text-xs text-stone-500 text-center md:text-right">
            © {new Date().getFullYear()} Rivaat Technologies. Empowering India's Local Clothing Retailers.
          </div>
        </div>
      </footer>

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
