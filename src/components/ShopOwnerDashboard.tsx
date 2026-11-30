import React, { useState, useMemo } from 'react';
import { Garment, Shop, TrialOrder, LiveSettlementEvent } from '../types';
import { TOTAL_LOCAL_ECONOMY_STATS } from '../data/impactDatabase';
import { CustomerBillModal } from './CustomerBillModal';
import { buildShopLedgerSettlement, filterSettlementForShop } from '../utils/settlementBill';
import { sanitizeCssHexColor, stripUnsafeText, validateGarmentUploadFile } from '../utils/security';
import { useLanguage } from '../i18n/LanguageContext';
import {
  Store,
  DollarSign,
  TrendingUp,
  Package,
  CheckCircle,
  AlertCircle,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  Bike,
  Eye,
  Camera,
  X,
  FileCheck,
  Crown,
  Sparkles,
  ShoppingBag,
  Award,
  BarChart3,
  Flame,
  Truck,
  MapPin,
  Clock,
  Check,
  RotateCcw,
  PlusCircle,
  Upload,
  Receipt,
  Search,
  Filter,
  CreditCard,
  Banknote,
  Printer,
  Trash2
} from 'lucide-react';

interface ShopOwnerDashboardProps {
  currentShop: Shop;
  garments: Garment[];
  onAddGarment: (newGarment: Garment) => void;
  onRemoveGarment?: (garmentId: string) => void;
  activeOrders: TrialOrder[];
  latestSettlementEvent?: LiveSettlementEvent | null;
  settlementHistory?: LiveSettlementEvent[];
  activeTab?: 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits';
  onTabChange?: (tab: 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits') => void;
  voiceSignal?: {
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
  } | null;
}

const CATEGORY_SAMPLE_PHOTOS: Record<Garment['category'], string[]> = {
  Sarees: [
    'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80',
  ],
  'Kurtas & Ethnic': [
    'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1781106785847-9402eb0f3ab9?auto=format&fit=crop&w=800&q=80',
  ],
  'Suits & Blazers': [
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80',
  ],
  'Shirts & Casuals': [
    'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
  ],
  Dresses: [
    'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=800&q=80',
  ],
  'Kids Wear': [
    'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=80',
  ],
};

const ALL_SAMPLE_PHOTOS = Array.from(new Set(Object.values(CATEGORY_SAMPLE_PHOTOS).flat()));

function pickDistinctSamplePhoto(cat: Garment['category'], existing: Garment[]): string {
  const usedUrls = new Set(existing.map((g) => g.images[0]));
  const catPool = CATEGORY_SAMPLE_PHOTOS[cat] || ALL_SAMPLE_PHOTOS;
  return (
    catPool.find((url) => !usedUrls.has(url)) ||
    ALL_SAMPLE_PHOTOS.find((url) => !usedUrls.has(url)) ||
    catPool[existing.length % catPool.length]
  );
}

const QUICK_DEMO_PIECES: Array<{
  title: string;
  category: Garment['category'];
  fabric: string;
  price: number;
  originalPrice: number;
  sizes: string[];
  model3dType: Garment['model3dType'];
  image: string;
}> = [
  {
    title: 'Pure Chanderi Royal Festive Kurta',
    category: 'Kurtas & Ethnic',
    fabric: 'Handwoven Chanderi Cotton Silk',
    price: 2899,
    originalPrice: 4500,
    sizes: ['M', 'L', 'XL'],
    model3dType: 'kurta',
    image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80',
  },
  {
    title: 'Hand-Loomed South Mulberry Silk Saree',
    category: 'Sarees',
    fabric: 'Pure Mulberry Zari Silk',
    price: 4199,
    originalPrice: 6499,
    sizes: ['Free Size'],
    model3dType: 'saree',
    image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80',
  },
  {
    title: 'French Flax Mandarin Collar Linen Shirt',
    category: 'Shirts & Casuals',
    fabric: '100% Unbleached Flax Linen',
    price: 1699,
    originalPrice: 2599,
    sizes: ['38', '40', '42', '44'],
    model3dType: 'shirt',
    image: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80',
  },
];

export const ShopOwnerDashboard: React.FC<ShopOwnerDashboardProps> = ({
  currentShop,
  garments,
  onAddGarment,
  onRemoveGarment,
  activeOrders,
  latestSettlementEvent,
  settlementHistory,
  activeTab: controlledTab,
  onTabChange,
  voiceSignal,
}) => {
  const { t } = useLanguage();
  const [internalTab, setInternalTab] = useState<'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits'>('sales_tracker');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits') => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  
  // Sorting & Filtering for "Kaun Sa Samaan Bika"
  const [sortBy, setSortBy] = useState<'revenue' | 'units' | 'price' | 'rating'>('revenue');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showSettlementAlert, setShowSettlementAlert] = useState<boolean>(true);
  const [activePrintBill, setActivePrintBill] = useState<LiveSettlementEvent | null>(null);
  const [billAutoPrint, setBillAutoPrint] = useState<boolean>(false);

  // Filter garments, orders, and settled invoices strictly for this shop only
  const shopGarments = useMemo(() => {
    return garments.filter((g) => g.shopId === currentShop.id);
  }, [garments, currentShop.id]);

  const shopActiveOrders = useMemo(() => {
    return activeOrders.filter((order) => order.items.some((item) => item.shopId === currentShop.id));
  }, [activeOrders, currentShop.id]);

  const shopInTransitOrders = useMemo(() => {
    return shopActiveOrders.filter((order) => order.status !== 'settled');
  }, [shopActiveOrders]);

  const shopSettlementsList = useMemo(() => {
    const sourceEvents =
      settlementHistory && settlementHistory.length > 0
        ? settlementHistory
        : latestSettlementEvent
        ? [latestSettlementEvent]
        : [];
    const seen = new Set<string>();
    const list: LiveSettlementEvent[] = [];
    for (const ev of sourceEvents) {
      const scoped = filterSettlementForShop(ev, currentShop);
      if (scoped && !seen.has(scoped.orderId)) {
        seen.add(scoped.orderId);
        list.push(scoped);
      }
    }
    return list;
  }, [settlementHistory, latestSettlementEvent, currentShop]);

  const shopOwnSettlement = shopSettlementsList[0] || null;
  const liveNonSeededSettlements = useMemo(() => {
    return shopSettlementsList.filter(
      (ev) => ev.orderId !== 'RVT-89241' && ev.orderId !== 'RVT-88912'
    );
  }, [shopSettlementsList]);

  React.useEffect(() => {
    if (shopOwnSettlement?.orderId) {
      setShowSettlementAlert(true);
    }
  }, [shopOwnSettlement?.orderId]);

  const hasHistoricalSeededSales = (currentShop.salesCount || 0) > 0;
  const [noBillNotice, setNoBillNotice] = useState<string | null>(null);

  const buildSingleShopHistoryBill = (
    orderId: string,
    customerName: string,
    paymentMethod: string,
    garmentIndex: number
  ) => {
    const piece = shopGarments[garmentIndex] || shopGarments[0];
    return buildShopLedgerSettlement({
      orderId,
      customerName,
      paymentMethod,
      shop: currentShop,
      keptLines: [
        {
          id: `${orderId.toLowerCase()}-item-${garmentIndex + 1}`,
          title: piece?.title || `${currentShop.name} Boutique Piece`,
          size: piece?.sizes?.[0] || 'Free Size',
          price: piece?.price || 2999,
          fabric: piece?.fabric || 'Signature Handloom',
        },
      ],
    });
  };

  const lastHandledVoiceNonce = React.useRef<number>(0);
  React.useEffect(() => {
    if (!voiceSignal || voiceSignal.nonce === lastHandledVoiceNonce.current) return;
    lastHandledVoiceNonce.current = voiceSignal.nonce;
    if (voiceSignal.type === 'quick_upload') {
      handleQuickUploadTest();
    } else if (voiceSignal.type === 'sort' && voiceSignal.value) {
      setSortBy(voiceSignal.value as 'revenue' | 'units' | 'price');
      setActiveTab('sales_tracker');
    } else if (voiceSignal.type === 'search') {
      setSearchQuery(voiceSignal.value || '');
    } else if (voiceSignal.type === 'fill_upload' && voiceSignal.uploadPayload) {
      const p = voiceSignal.uploadPayload;
      setTitle(p.title);
      setCategory(p.category);
      if (p.price) {
        setPrice(String(p.price));
        setOriginalPrice(String(Math.round(p.price * 1.45)));
      }
      if (p.fabric) setFabric(p.fabric);
      if (p.colors) setColors(p.colors);
      setHasCustomPhoto(false);
      setUploadedImage(pickDistinctSamplePhoto(p.category, shopGarments));
      setUploadWarning(null);
      setActiveTab('upload');
    } else if (voiceSignal.type === 'publish_upload') {
      publishDraftGarment();
    } else if (voiceSignal.type === 'print_bill' || voiceSignal.type === 'view_invoice') {
      const targetBill =
        shopOwnSettlement ||
        (hasHistoricalSeededSales
          ? buildSingleShopHistoryBill('RVT-89241', 'Aarav Sharma & Family', 'DOORSTEP CASH / UPI', 0)
          : null);
      if (!targetBill) {
        setNoBillNotice(`No settled orders yet for ${currentShop.name}. Complete a doorstep trial sale to print a bill.`);
        setActiveTab('sales_tracker');
        return;
      }
      setNoBillNotice(null);
      setBillAutoPrint(voiceSignal.type === 'print_bill');
      setActivePrintBill(targetBill);
    } else if (voiceSignal.type === 'reset') {
      setActiveTab('sales_tracker');
      setSearchQuery('');
      setSortBy('revenue');
      setActivePrintBill(null);
      setNoBillNotice(null);
    }
  });

  // Upload Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Garment['category']>('Sarees');
  const [price, setPrice] = useState('2999');
  const [originalPrice, setOriginalPrice] = useState('4999');
  const [fabric, setFabric] = useState('Pure Handloom Silk');
  const [sizes, setSizes] = useState('M, L, XL');
  const [colors, setColors] = useState('#800020, #047857');
  const [uploadedImage, setUploadedImage] = useState<string>(CATEGORY_SAMPLE_PHOTOS.Sarees[0]);
  const [hasCustomPhoto, setHasCustomPhoto] = useState(false);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [lastSyncDuration, setLastSyncDuration] = useState<string | null>(null);
  const uploadLockRef = React.useRef<boolean>(false);

  // Macro Sales Metrics computed for this shop
  const totalUnitsSold = useMemo(() => {
    return shopGarments.reduce((acc, g) => acc + (g.unitsSold || 0), 0);
  }, [shopGarments]);

  const totalSalesRevenue = useMemo(() => {
    return shopGarments.reduce((acc, g) => acc + (g.totalSalesGenerated || 0), 0);
  }, [shopGarments]);

  const totalNetPayout = useMemo(() => {
    return Math.round(totalSalesRevenue * 0.92); // 92% direct payout to merchant (8% Rivaat commission)
  }, [totalSalesRevenue]);

  // Garments sorted by sales performance
  const sortedShopGarments = useMemo(() => {
    let list = shopGarments.filter((g) =>
      g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.fabric.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.category.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return list.sort((a, b) => {
      if (sortBy === 'revenue') return (b.totalSalesGenerated || 0) - (a.totalSalesGenerated || 0);
      if (sortBy === 'units') return (b.unitsSold || 0) - (a.unitsSold || 0);
      if (sortBy === 'price') return b.price - a.price;
      return b.rating - a.rating;
    });
  }, [shopGarments, searchQuery, sortBy]);

  // Handle Photo Upload
  const handlePhotoUploadSim = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationError = validateGarmentUploadFile(file);
    if (validationError) {
      setUploadWarning(validationError);
      e.target.value = '';
      return;
    }
    setUploadWarning(null);
    if (uploadedImage.startsWith('blob:')) {
      URL.revokeObjectURL(uploadedImage);
    }
    const url = URL.createObjectURL(file);
    setUploadedImage(url);
    setHasCustomPhoto(true);
  };

  // Sample Demo Piece Upload (picks unused sample so repeated clicks never duplicate)
  const handleQuickUploadTest = () => {
    if (uploadLockRef.current) return;
    uploadLockRef.current = true;
    setTimeout(() => {
      uploadLockRef.current = false;
    }, 400);

    const existingTitles = new Set(shopGarments.map((g) => g.title.trim().toLowerCase()));
    const preset =
      QUICK_DEMO_PIECES.find((p) => !existingTitles.has(p.title.toLowerCase())) ||
      {
        ...QUICK_DEMO_PIECES[shopGarments.length % QUICK_DEMO_PIECES.length],
        title: `${QUICK_DEMO_PIECES[shopGarments.length % QUICK_DEMO_PIECES.length].title} (Ed. ${shopGarments.length + 1})`,
      };

    const start = performance.now();
    const demoGarment: Garment = {
      id: `g-live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      shopId: currentShop.id,
      shopName: currentShop.name,
      shopArea: currentShop.marketArea.split(',')[0],
      title: preset.title,
      category: preset.category,
      price: preset.price,
      originalPrice: preset.originalPrice,
      fabric: preset.fabric,
      colors: ['#047857', '#B45309', '#800020'],
      sizes: preset.sizes,
      images: [pickDistinctSamplePhoto(preset.category, shopGarments)],
      model3dType: preset.model3dType,
      description: `Handpicked boutique piece from ${currentShop.name}, available for local ₹0 home trial.`,
      rating: 5.0,
      inStock: true,
      trialAvailable: true,
      unitsSold: 0,
      totalSalesGenerated: 0,
      isNewUpload: true,
      fabricDetails: {
        weave: preset.fabric,
        care: 'Gentle Handwash',
        feel: 'Breathable handloom drape'
      }
    };

    const end = performance.now();
    const elapsed = Math.max(0.02, end - start).toFixed(3);
    demoGarment.syncLatency = `${elapsed} ms`;
    onAddGarment(demoGarment);
    setLastSyncDuration(`${elapsed} ms`);

    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 5000);
    setActiveTab('sales_tracker');
  };

  // Publish Current Draft Garment (used by manual Upload submit & voice Publish command)
  const publishDraftGarment = () => {
    const trimmedTitle = stripUnsafeText(title, 140);
    if (!trimmedTitle || uploadLockRef.current) return;

    if (shopGarments.some((g) => g.title.trim().toLowerCase() === trimmedTitle.toLowerCase())) {
      setUploadWarning(`"${trimmedTitle}" is already in your catalog. Enter a distinct outfit name to add a new item.`);
      return;
    }

    const numericPrice = Math.min(500000, Math.max(1, Math.round(Number(price) || 0)));
    const numericOriginal = Math.min(
      1000000,
      Math.max(numericPrice, Math.round(Number(originalPrice) || numericPrice * 1.5))
    );
    const cleanFabric = stripUnsafeText(fabric, 100) || 'Handcrafted Weave';

    uploadLockRef.current = true;
    setTimeout(() => {
      uploadLockRef.current = false;
    }, 400);
    setUploadWarning(null);

    const parsedSizes = sizes
      .split(',')
      .map((s) => stripUnsafeText(s, 32))
      .filter(Boolean);
    const parsedColors = colors
      .split(',')
      .map((c) => sanitizeCssHexColor(c, ''))
      .filter(Boolean);

    const start = performance.now();
    const chosenPhoto = hasCustomPhoto ? uploadedImage : pickDistinctSamplePhoto(category, shopGarments);
    const newGarment: Garment = {
      id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      shopId: currentShop.id,
      shopName: currentShop.name,
      shopArea: currentShop.marketArea.split(',')[0],
      title: trimmedTitle,
      category: category,
      price: numericPrice,
      originalPrice: numericOriginal,
      fabric: cleanFabric,
      colors: parsedColors.length > 0 ? parsedColors : ['#800020'],
      sizes: parsedSizes.length > 0 ? parsedSizes : ['Free Size'],
      images: [chosenPhoto],
      model3dType: category === 'Sarees' ? 'saree' : category === 'Suits & Blazers' ? 'suit' : 'kurta',
      description: `Authentic piece from ${currentShop.name}. Inspected & guaranteed by ${currentShop.ownerName}.`,
      rating: 5.0,
      inStock: true,
      trialAvailable: true,
      unitsSold: 0,
      totalSalesGenerated: 0,
      isNewUpload: true,
      fabricDetails: {
        weave: cleanFabric,
        care: 'Dry Clean Recommended',
        feel: 'High quality handcrafted texture'
      }
    };

    const end = performance.now();
    const elapsed = Math.max(0.02, end - start).toFixed(3);
    newGarment.syncLatency = `${elapsed} ms`;
    onAddGarment(newGarment);
    setLastSyncDuration(`${elapsed} ms`);

    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 5000);
    setTitle('');
    setHasCustomPhoto(false);
    setUploadedImage(pickDistinctSamplePhoto(category, [newGarment, ...shopGarments]));
    setActiveTab('inventory');
  };

  // Submit New Garment Form
  const handleCreateGarment = (e: React.FormEvent) => {
    e.preventDefault();
    publishDraftGarment();
  };

  return (
    <div className="space-y-5 sm:space-y-6 pb-24 md:pb-12 animate-fade-in font-sans">
      
      {/* ======================================================== */}
      {/* 1. CLEAN MERCHANT HEADER ROW                             */}
      {/* ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-stone-200/80 dark:border-stone-800/80">
        <div className="flex items-start sm:items-center gap-3.5">
          <img
            src={currentShop.avatarImage}
            alt={currentShop.name}
            className="w-11 h-11 rounded-xl object-cover border border-stone-200 dark:border-stone-800 flex-shrink-0 bg-stone-100 dark:bg-stone-800"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-medium font-serif text-stone-900 dark:text-stone-100 leading-tight">
                {currentShop.name}
              </h1>
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                · {t('storefrontActive')}
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              {currentShop.ownerName} · {currentShop.address} · {t('directPayout')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleQuickUploadTest}
            className="px-3.5 py-2 rounded-lg border border-stone-300/80 dark:border-stone-700 hover:bg-stone-200/50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 font-medium text-xs transition"
          >
            {t('quickDemoUpload')}
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className="px-3.5 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-stone-200 text-stone-50 dark:text-stone-900 font-medium text-xs transition flex items-center gap-1.5"
          >
            <Camera size={14} />
            <span>{t('uploadNewPiece')}</span>
          </button>
        </div>
      </div>

      {noBillNotice && (
        <div className="bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs border border-amber-200 dark:border-amber-800/60 animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span>{noBillNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoBillNotice(null)}
            className="text-amber-700 dark:text-amber-300 hover:opacity-80 px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. COMPACT DISMISSABLE SETTLEMENT ALERT (SHOP-SCOPED)    */}
      {/* ======================================================== */}
      {shopOwnSettlement && showSettlementAlert && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] text-stone-800 dark:text-stone-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs border border-stone-200/90 dark:border-stone-800 animate-fade-in">
          <div className="flex items-center gap-2.5 truncate">
            <CheckCircle size={14} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <span className="truncate">
              <strong className="font-medium text-stone-900 dark:text-stone-100">Sale Settled:</strong> #{shopOwnSettlement.orderId} · Your Payout:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">
                ₹{shopOwnSettlement.shopBreakdowns[0].payoutAmount.toLocaleString('en-IN')}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="hidden sm:inline text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
              92% Direct Payout
            </span>
            <button
              type="button"
              onClick={() => {
                setBillAutoPrint(true);
                setActivePrintBill(shopOwnSettlement);
              }}
              className="px-2.5 py-1 rounded-md bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-stone-200 text-stone-50 dark:text-stone-900 font-medium text-xs transition flex items-center gap-1"
            >
              <Printer className="w-3 h-3" />
              <span>Print Bill</span>
            </button>
            <button onClick={() => setShowSettlementAlert(false)} className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 px-1">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {showSuccessToast && (
        <div className="fixed top-20 right-6 z-50 bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 animate-fade-in">
          <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <div>
            <div className="text-xs font-medium text-stone-900 dark:text-stone-100">
              Added to Catalog {lastSyncDuration ? '· Live' : ''}
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">
              Live on customer feed now.
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. UNIFIED 4-COLUMN LEDGER STRIP (NO ICON-BOX CLICHÉS)   */}
      {/* ======================================================== */}
      <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl border border-stone-200/80 dark:border-stone-800/80 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-stone-200/80 dark:divide-stone-800/80 tabular-nums">
        <div className="p-4 sm:p-5">
          <span className="text-xs text-stone-500 dark:text-stone-400 block">{t('kpiUnitsSold')}</span>
          <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            {totalUnitsSold} Pieces
          </div>
          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mt-0.5">
            {shopGarments.length} Active Lines
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <span className="text-xs text-stone-500 dark:text-stone-400 block">{t('kpiGrossRevenue')}</span>
          <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            ₹{totalSalesRevenue.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block mt-0.5">
            {totalSalesRevenue > 0 ? '+38% from doorstep trials' : 'Ready for first trial sale'}
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <span className="text-xs text-stone-500 dark:text-stone-400 block">{t('kpiNetPayout')}</span>
          <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            ₹{totalNetPayout.toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mt-0.5">
            Direct bank / UPI · 8% fee
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <span className="text-xs text-stone-500 dark:text-stone-400 block">{t('kpiTrialsInTransit')}</span>
          <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            {shopInTransitOrders.length} {shopInTransitOrders.length === 1 ? 'Order' : 'Orders'} Active
          </div>
          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mt-0.5">
            Rider Vikram Yadav assigned
          </span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. UNDERLINED EDITORIAL TABS                             */}
      {/* ======================================================== */}
      <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800/80 gap-4">
        <div className="flex items-center gap-5 sm:gap-7 text-xs sm:text-sm font-medium overflow-x-auto no-scrollbar flex-nowrap w-full md:w-auto">
          
          <button
            onClick={() => setActiveTab('sales_tracker')}
            className={`pb-3 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
              activeTab === 'sales_tracker'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            <span>{t('shopTabSales')}</span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'orders'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {t('shopTabOrders')} ({shopActiveOrders.length})
          </button>

          <button
            onClick={() => setActiveTab('inventory')}
            className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'inventory'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {t('shopTabCatalog')} ({shopGarments.length})
          </button>

          <button
            onClick={() => setActiveTab('upload')}
            className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'upload'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {t('shopTabUpload')}
          </button>

          <button
            onClick={() => setActiveTab('benefits')}
            className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'benefits'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {t('shopTabInsights')}
          </button>

        </div>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: SAMAAN BIKA & SALES TRACKER (THE CORE DELIVERABLE) */}
      {/* ======================================================== */}
      {activeTab === 'sales_tracker' && (
        <div className="space-y-5 animate-fade-in">
          
          {/* Header & Filter Controls */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-3 border-b border-stone-200/70 dark:border-stone-800/70">
            <div>
              <h3 className="text-lg font-medium font-serif text-stone-900 dark:text-stone-100">
                {t('salesLedgerHeading')}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Garments sold from {currentShop.name}, units kept after home trial, and your net 92% payout.
              </p>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
              <div className="relative w-full sm:w-56">
                <Search size={13} className="text-stone-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by fabric or title..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-stone-300/80 dark:border-stone-700 bg-[#FCF9F4] dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600"
                />
              </div>

              <div className="flex items-center gap-1 text-xs overflow-x-auto no-scrollbar">
                <button
                  onClick={() => setSortBy('revenue')}
                  className={`px-2.5 py-1.5 rounded-lg font-medium transition text-xs whitespace-nowrap border ${
                    sortBy === 'revenue'
                      ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                      : 'border-stone-300/70 dark:border-stone-800 text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Revenue (₹)
                </button>
                <button
                  onClick={() => setSortBy('units')}
                  className={`px-2.5 py-1.5 rounded-lg font-medium transition text-xs whitespace-nowrap border ${
                    sortBy === 'units'
                      ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                      : 'border-stone-300/70 dark:border-stone-800 text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {t('unitsSoldShort')}
                </button>
                <button
                  onClick={() => setSortBy('price')}
                  className={`px-2.5 py-1.5 rounded-lg font-medium transition text-xs whitespace-nowrap border ${
                    sortBy === 'price'
                      ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                      : 'border-stone-300/70 dark:border-stone-800 text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {t('priceShort')}
                </button>
              </div>
            </div>
          </div>

          {/* ITEM-BY-ITEM DETAILED SALES LEDGER ROWS */}
          {sortedShopGarments.length === 0 ? (
            <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl border border-stone-200/80 dark:border-stone-800 p-8 text-center space-y-2.5">
              <ShoppingBag className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
              <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                {shopGarments.length === 0
                  ? `No outfits uploaded to ${currentShop.name} yet`
                  : `No outfits matching "${searchQuery}"`}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {shopGarments.length === 0
                  ? 'Upload your boutique pieces so nearby Delhi customers can try them at home for ₹0.'
                  : 'Clear your search filter to inspect all products.'}
              </p>
              {shopGarments.length === 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className="mt-1 px-4 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 font-medium text-xs"
                >
                  Upload First Outfit
                </button>
              )}
            </div>
          ) : (
          <div className="space-y-3">
            {sortedShopGarments.map((garment, idx) => {
              const netPayout = Math.round((garment.totalSalesGenerated || 0) * 0.92);
              const keepRate = 82 + (idx % 3) * 4;

              return (
                <div
                  key={garment.id}
                  className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl border border-stone-200/80 dark:border-stone-800 p-4 sm:p-5 transition flex flex-col md:flex-row md:items-center justify-between gap-5"
                >
                  {/* Left: Clean Thumbnail + Details */}
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 h-22 rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-800 flex-shrink-0 border border-stone-200 dark:border-stone-700">
                      <img
                        src={garment.images[0]}
                        alt={garment.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400 flex-wrap">
                        <span>#{idx + 1}</span>
                        <span>·</span>
                        <span>{garment.category}</span>
                        <span>·</span>
                        <span className="truncate">{garment.fabric}</span>
                      </div>

                      <h4 className="text-sm sm:text-base font-medium text-stone-900 dark:text-stone-100 truncate max-w-md">
                        {garment.title}
                      </h4>

                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="font-semibold text-sm text-stone-900 dark:text-stone-100">
                          ₹{garment.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs line-through text-stone-400 dark:text-stone-500">
                          ₹{garment.originalPrice.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          · {(garment.unitsSold || 0) > 0 ? `${keepRate}% keep rate` : 'New in catalog'} · ★ {garment.rating}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Clean Divided Ledger Figures + Remove Action */}
                  <div className="flex items-center gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-stone-200/80 dark:border-stone-800">
                    <div className="grid grid-cols-3 divide-x divide-stone-200/80 dark:divide-stone-800 flex-1 tabular-nums md:w-[370px] flex-shrink-0">
                      <div className="pr-3">
                        <span className="text-[11px] text-stone-500 dark:text-stone-400 block">{t('soldMetric')}</span>
                        <div className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                          {garment.unitsSold || 0} Pcs
                        </div>
                      </div>

                      <div className="px-3">
                        <span className="text-[11px] text-stone-500 dark:text-stone-400 block">{t('salesMetric')}</span>
                        <div className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                          ₹{(garment.totalSalesGenerated || 0).toLocaleString('en-IN')}
                        </div>
                      </div>

                      <div className="pl-3">
                        <span className="text-[11px] text-stone-500 dark:text-stone-400 block">{t('netMetric')}</span>
                        <div className="text-base sm:text-lg font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                          ₹{netPayout.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>

                    {onRemoveGarment && (
                      <button
                        type="button"
                        onClick={() => onRemoveGarment(garment.id)}
                        aria-label={`Remove ${garment.title}`}
                        title="Remove product from catalog"
                        className="p-2 rounded-lg text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition flex-shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}

          {/* RECENT SETTLED DOORSTEP INVOICES FEED */}
          <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl border border-stone-200/80 dark:border-stone-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-medium font-serif text-stone-900 dark:text-stone-100">
                  {t('recentSettledHeading')}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Doorstep settlements credited to your shop account
                </p>
              </div>
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                92% Direct
              </span>
            </div>

            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {liveNonSeededSettlements.length === 0 && !shopOwnSettlement && !hasHistoricalSeededSales && (
                <div className="py-7 text-center space-y-1.5">
                  <Receipt className="w-7 h-7 text-stone-300 dark:text-stone-600 mx-auto" />
                  <p className="text-xs font-medium text-stone-800 dark:text-stone-200">
                    No settled orders yet for {currentShop.name}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                    Once customers keep items from your boutique at their doorstep, your settled invoices and 92% net payouts will appear here.
                  </p>
                </div>
              )}

              {liveNonSeededSettlements.map((settledEv) => {
                const keptLines = settledEv.shopBreakdowns[0]?.keptItems || [];
                const payoutAmt = settledEv.shopBreakdowns[0]?.payoutAmount || 0;
                return (
                <div key={settledEv.orderId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-stone-900 dark:text-stone-100">
                        Order #{settledEv.orderId}
                      </span>
                      <span className="px-2 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                        ✓ Delivered &amp; Settled
                      </span>
                      <span className="text-stone-400 text-[11px]">Just Now</span>
                    </div>
                    <p className="text-stone-600 dark:text-stone-400">
                      Customer: <strong className="text-stone-900 dark:text-stone-200">{settledEv.customerName}</strong> • {settledEv.paymentMethod}
                    </p>
                    {keptLines.length > 0 && (
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Kept: <strong className="text-stone-800 dark:text-stone-200">{keptLines.map((it) => `${it.title} (${it.selectedSize})`).join(', ')}</strong>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <div className="text-left sm:text-right">
                      <div className="text-sm font-black font-serif text-emerald-700 dark:text-emerald-400">
                        +₹{payoutAmt.toLocaleString('en-IN')} Payout Credited
                      </div>
                      <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
                        Shop Subtotal ₹{settledEv.totalAmount.toLocaleString('en-IN')} (92% Direct)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBillAutoPrint(true);
                        setActivePrintBill(settledEv);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-stone-300/80 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium text-[11px] transition flex items-center gap-1 whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{t('printBill')}</span>
                    </button>
                  </div>
                </div>
                );
              })}

              {hasHistoricalSeededSales && (
                <>
                  {(() => {
                    const primaryBill =
                      shopOwnSettlement?.orderId === 'RVT-89241'
                        ? shopOwnSettlement
                        : buildSingleShopHistoryBill('RVT-89241', 'Aarav Sharma & Family', 'DOORSTEP CASH / UPI', 0);
                const firstItem = primaryBill.shopBreakdowns[0]?.keptItems[0];
                const firstPayout = primaryBill.shopBreakdowns[0]?.payoutAmount || 0;
                return (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-stone-900 dark:text-stone-100">Order #RVT-89241</span>
                        <span className="px-2 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                          ✓ Kept &amp; Paid
                        </span>
                        <span className="text-stone-400 text-[11px]">Today, 4:15 PM</span>
                      </div>
                      <p className="text-stone-600 dark:text-stone-400">
                        Customer: <strong className="text-stone-900 dark:text-stone-200">Aarav Sharma &amp; Family</strong> • Lajpat Nagar III
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Kept: <strong className="text-stone-800 dark:text-stone-200">{firstItem?.title}</strong> ({firstItem?.selectedSize})
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <div className="text-left sm:text-right">
                        <div className="text-sm font-black font-serif text-emerald-700 dark:text-emerald-400">
                          +₹{firstPayout.toLocaleString('en-IN')} Payout Credited
                        </div>
                        <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
                          Shop Subtotal ₹{primaryBill.totalAmount.toLocaleString('en-IN')} (92% Direct • 8% Cut)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBillAutoPrint(true);
                          setActivePrintBill(primaryBill);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-stone-300/80 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium text-[11px] transition flex items-center gap-1 whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Bill</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {(() => {
                const secondaryBill = buildSingleShopHistoryBill('RVT-88912', 'Pooja Singhania', 'UPI', 1);
                const secondItem = secondaryBill.shopBreakdowns[0]?.keptItems[0];
                const secondPayout = secondaryBill.shopBreakdowns[0]?.payoutAmount || 0;
                return (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-stone-900 dark:text-stone-100">Order #RVT-88912</span>
                        <span className="px-2 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                          ✓ Kept &amp; Paid
                        </span>
                        <span className="text-stone-400 text-[11px]">Yesterday, 6:40 PM</span>
                      </div>
                      <p className="text-stone-600 dark:text-stone-400">
                        Customer: <strong className="text-stone-900 dark:text-stone-200">Pooja Singhania</strong> • Greater Kailash 1
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        Kept: <strong className="text-stone-800 dark:text-stone-200">{secondItem?.title}</strong> ({secondItem?.selectedSize})
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <div className="text-left sm:text-right">
                        <div className="text-sm font-black font-serif text-emerald-700 dark:text-emerald-400">
                          +₹{secondPayout.toLocaleString('en-IN')} Payout Credited
                        </div>
                        <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
                          Shop Subtotal ₹{secondaryBill.totalAmount.toLocaleString('en-IN')} via UPI (92% Direct)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBillAutoPrint(true);
                          setActivePrintBill(secondaryBill);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-stone-300/80 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium text-[11px] transition flex items-center gap-1 whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Bill</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
                </>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: ACTIVE DOORSTEP TRIAL ORDERS QUEUE                */}
      {/* ======================================================== */}
      {activeTab === 'orders' && (
        <div className="space-y-4 animate-fade-in">
          <div>
            <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
              Active Home Trial Requests
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Local customers requesting clothes from {currentShop.name} for doorstep trial.
            </p>
          </div>

          {shopActiveOrders.length === 0 ? (
            <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-2xl border border-stone-200/80 dark:border-stone-800 p-8 text-center space-y-1.5">
              <Package className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
              <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
                No active home trial requests for {currentShop.name}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                When a nearby customer adds outfits from your shop and books a home trial, the rider pickup request will show here.
              </p>
            </div>
          ) : (
          <div className="space-y-3">
            {shopActiveOrders.map((order) => {
              const myPiecesCount = order.items.filter((it) => it.shopId === currentShop.id).length;
              return (
              <div
                key={order.id}
                className="p-5 rounded-3xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800/70 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-stone-800 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-stone-700">
                      Order #{order.id}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {myPiecesCount} {myPiecesCount === 1 ? 'piece' : 'pieces'} from {currentShop.name}
                    </span>
                    <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">{order.slot}</span>
                  </div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Customer: {order.customerName} ({order.customerPhone})
                  </h3>
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    Delivery Address: {order.deliveryAddress}
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-stone-900 px-2.5 py-1 rounded-lg border border-amber-200/70 dark:border-stone-800 inline-block font-medium">
                    Note: "{order.familyNote || 'Family trying fabric & fit'}"
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="text-right sm:text-right">
                    <span className="text-[11px] text-stone-400 block font-semibold">Assigned Rivaat Rider</span>
                    <span className="text-xs font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1 justify-end">
                      <Bike className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" /> {order.riderName}
                    </span>
                  </div>

                  <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    {order.status === 'settled' ? 'Delivered & Settled ✓' : 'Out for Doorstep Trial'}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: DUKAAN CATALOG & STOCK                            */}
      {/* ======================================================== */}
      {activeTab === 'inventory' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-stone-200/70 dark:border-stone-800/70">
            <div>
              <h2 className="text-lg font-medium font-serif text-stone-900 dark:text-stone-100">
                {currentShop.name} Catalog ({shopGarments.length} Outfits)
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Live in local neighborhood catalog · Same-day home trial within 8–10 km.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('upload')}
              className="px-3.5 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 font-medium text-xs flex items-center gap-1.5 hover:bg-stone-800 dark:hover:bg-stone-200 transition"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add More Clothes
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shopGarments.map((garment) => (
              <div
                key={garment.id}
                className="p-3.5 rounded-xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800 transition flex gap-3.5 items-center"
              >
                <img
                  src={garment.images[0]}
                  alt={garment.title}
                  className="w-16 h-20 object-cover rounded-lg border border-stone-200 dark:border-stone-700 flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[10px] truncate">
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        Live in Catalog ✓
                      </span>
                      <span className="text-stone-400">· {garment.category}</span>
                    </div>
                    {onRemoveGarment && (
                      <button
                        type="button"
                        onClick={() => onRemoveGarment(garment.id)}
                        aria-label={`Remove ${garment.title}`}
                        className="text-[11px] font-medium text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 transition flex-shrink-0"
                        title="Remove product from catalog"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <h4 className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate mt-0.5">{garment.title}</h4>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">{garment.fabric}</p>
                  <div className="flex items-baseline gap-2 mt-1 tabular-nums">
                    <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      ₹{garment.price.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      · {garment.unitsSold} {t('soldUnitTag')}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-stone-400">
                    Sizes: {garment.sizes.join(', ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 4: UPLOAD GARMENTS                                   */}
      {/* ======================================================== */}
      {activeTab === 'upload' && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl border border-stone-200 dark:border-stone-800 p-6 sm:p-8 space-y-6 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200/80 dark:border-stone-800">
            <div>
              <h2 className="text-xl font-medium font-serif text-stone-900 dark:text-stone-100">
                {t('addGarmentHeading')}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Upload a photo from your shop rack or choose a sample style below. Customers nearby see new outfits right away.
              </p>
            </div>
            <button
              type="button"
              onClick={handleQuickUploadTest}
              className="px-3.5 py-2 border border-stone-300 dark:border-stone-700 hover:bg-stone-200/50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 rounded-lg text-xs font-medium transition whitespace-nowrap self-start sm:self-auto"
            >
              Quick Demo Upload
            </button>
          </div>

          {uploadWarning && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{uploadWarning}</span>
            </div>
          )}

          <form onSubmit={handleCreateGarment} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Left Column: Photo Upload & Sample Picker */}
              <div className="space-y-3">
                <label className="text-xs font-medium text-stone-700 dark:text-stone-300 block">
                  Garment Photo
                </label>
                
                <div className="border border-dashed border-stone-300 dark:border-stone-700 rounded-xl p-4 text-center hover:border-stone-500 transition relative bg-stone-50 dark:bg-stone-900/60 flex flex-col items-center justify-center min-h-[220px]">
                  {uploadedImage ? (
                    <div className="relative w-full h-56 rounded-lg overflow-hidden">
                      <img
                        src={uploadedImage}
                        alt="Garment Preview"
                        className="w-full h-full object-cover"
                      />
                      <label className="absolute bottom-2 right-2 bg-stone-900/80 hover:bg-stone-900 text-white text-[11px] font-medium px-3 py-1.5 rounded-lg cursor-pointer flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5" /> Change Photo
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          onChange={handlePhotoUploadSim}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-7 h-7 text-stone-400 mx-auto mb-2" />
                      <p className="text-xs font-medium text-stone-700 dark:text-stone-300">Click to upload photo</p>
                      <p className="text-[11px] text-stone-400 mt-1">Take a clear photo from your shop rack</p>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handlePhotoUploadSim}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>
                  )}
                </div>

                {/* Quick sample photo strip so two uploads never need to look identical */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-stone-500 dark:text-stone-400 block">
                    Or pick a sample studio look:
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {ALL_SAMPLE_PHOTOS.slice(0, 6).map((sampleUrl, sIdx) => (
                      <button
                        key={sampleUrl}
                        type="button"
                        onClick={() => {
                          setUploadedImage(sampleUrl);
                          setHasCustomPhoto(true);
                        }}
                        className={`w-12 h-14 rounded-lg overflow-hidden border-2 flex-shrink-0 transition ${
                          uploadedImage === sampleUrl
                            ? 'border-stone-900 dark:border-amber-400'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                        title={`Sample look ${sIdx + 1}`}
                      >
                        <img src={sampleUrl} alt={`Sample ${sIdx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Garment Details */}
              <div className="space-y-4 text-xs">
                <div>
                  <label className="text-stone-700 dark:text-stone-300 font-medium block mb-1">Garment Title / Description</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (uploadWarning) setUploadWarning(null);
                    }}
                    placeholder="e.g. Pure Zari Banarasi Silk Saree"
                    className="w-full p-2.5 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-700 dark:text-stone-300 font-medium block mb-1">Category</label>
                    <select
                      value={category}
                      onChange={(e) => {
                        const nextCat = e.target.value as Garment['category'];
                        setCategory(nextCat);
                        if (!hasCustomPhoto) {
                          setUploadedImage(pickDistinctSamplePhoto(nextCat, shopGarments));
                        }
                      }}
                      className="w-full p-2.5 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600"
                    >
                      <option value="Sarees">Sarees</option>
                      <option value="Kurtas & Ethnic">Kurtas & Ethnic</option>
                      <option value="Suits & Blazers">Suits & Blazers</option>
                      <option value="Shirts & Casuals">Shirts & Casuals</option>
                      <option value="Dresses">Dresses</option>
                      <option value="Kids Wear">Kids Wear</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-stone-700 dark:text-stone-300 font-medium block mb-1">Fabric Type</label>
                    <input
                      type="text"
                      value={fabric}
                      onChange={(e) => setFabric(e.target.value)}
                      placeholder="e.g. Mulberry Silk, Cotton"
                      className="w-full p-2.5 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-700 dark:text-stone-300 font-medium block mb-1">Selling Price (₹)</label>
                    <input
                      type="number"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600 font-medium tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-stone-700 dark:text-stone-300 font-medium block mb-1">Original Tag Price (₹)</label>
                    <input
                      type="number"
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600 tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-stone-700 dark:text-stone-300 font-medium block mb-1">Available Sizes (comma separated)</label>
                  <input
                    type="text"
                    value={sizes}
                    onChange={(e) => setSizes(e.target.value)}
                    placeholder="S, M, L, XL or Free Size"
                    className="w-full p-2.5 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600"
                  />
                </div>

                <div>
                  <label className="text-stone-700 dark:text-stone-300 font-medium block mb-1">Hex Colors / Variations</label>
                  <input
                    type="text"
                    value={colors}
                    onChange={(e) => setColors(e.target.value)}
                    placeholder="#800020, #047857"
                    className="w-full p-2.5 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 font-medium text-xs hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-stone-200 text-stone-50 dark:text-stone-900 font-medium text-xs flex items-center gap-1.5 transition"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Publish to Rivaat Local Catalog
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 5: BENEFITS & GROWTH INSIGHTS                       */}
      {/* ======================================================== */}
      {activeTab === 'benefits' && (
        <div className="space-y-6 animate-fade-in">
          <div>
            <h2 className="text-xl font-medium font-serif text-stone-900 dark:text-stone-100">
              Local Clothing Shops Sales &amp; Growth Index
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Verified merchant metrics across Rivaat stores (8% commission · 92% kept).
            </p>
          </div>

          <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl border border-stone-200/80 dark:border-stone-800 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-stone-200/80 dark:divide-stone-800 tabular-nums">
            <div className="p-4 sm:p-5 space-y-1">
              <span className="text-xs text-stone-500 dark:text-stone-400">Total Sales via Rivaat</span>
              <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100">
                ₹{TOTAL_LOCAL_ECONOMY_STATS.totalSalesGenerated.toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                +{TOTAL_LOCAL_ECONOMY_STATS.averageGrowthPct}% Surge
              </p>
            </div>

            <div className="p-4 sm:p-5 space-y-1">
              <span className="text-xs text-stone-500 dark:text-stone-400">Dead-Stock Reduced</span>
              <div className="text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
                {TOTAL_LOCAL_ECONOMY_STATS.averageDeadStockReduction}%
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-1">
              <span className="text-xs text-stone-500 dark:text-stone-400">Craft Families</span>
              <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100">
                {TOTAL_LOCAL_ECONOMY_STATS.totalArtisansSupported} Families
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-1">
              <span className="text-xs text-stone-500 dark:text-stone-400">Repeat Trial Rate</span>
              <div className="text-2xl font-semibold text-amber-700 dark:text-amber-300">
                {TOTAL_LOCAL_ECONOMY_STATS.customerRetentionPct}%
              </div>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800 space-y-4">
            <h2 className="text-lg font-medium font-serif text-stone-900 dark:text-stone-100">
              Why Local Shops Grow with Rivaat
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs text-stone-600 dark:text-stone-400 pt-1">
              <div className="space-y-1.5">
                <span className="font-medium text-stone-900 dark:text-stone-100 block text-sm">1. Zero Return Damage</span>
                Standard e-commerce returns take 7 days and damage folds. On Rivaat, the rider waits briefly at the door and brings unsold clothes right back.
              </div>
              <div className="space-y-1.5">
                <span className="font-medium text-stone-900 dark:text-stone-100 block text-sm">2. Family Approval at Home</span>
                Shoppers hesitate to buy wedding weaves online without elders seeing the fabric. Home trial lets the whole family decide together.
              </div>
              <div className="space-y-1.5">
                <span className="font-medium text-stone-900 dark:text-stone-100 block text-sm">3. Phone Photo to Storefront</span>
                No studio setup needed — click a clear photo from your shop rack and nearby customers can request a trial right away.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Shopkeeper Bill Modal (Strictly Scoped to Current Shop) */}
      {activePrintBill && (
        <CustomerBillModal
          settlement={activePrintBill}
          autoPrint={billAutoPrint}
          merchantScopeName={currentShop.name}
          onClose={() => {
            setActivePrintBill(null);
            setBillAutoPrint(false);
          }}
        />
      )}

    </div>
  );
};
