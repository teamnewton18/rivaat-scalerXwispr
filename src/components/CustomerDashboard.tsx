import React, { useState, useMemo } from 'react';
import { Garment, Shop, TrialItem, TrialOrder, LiveSettlementEvent } from '../types';
import { getDeliverySLA, AREA_PIN_MAP } from '../data/deliveryEstimate';
import { CustomerBillModal } from './CustomerBillModal';
import { garmentMatchesSearch, shopMatchesSearch } from '../utils/catalogSearch';
import { sanitizeCssHexColor } from '../utils/security';
import { useLanguage } from '../i18n/LanguageContext';
import {
  Crown,
  Gem,
  Sparkles,
  MapPin,
  Search,
  ShoppingBag,
  CheckCircle2,
  Bike,
  ShieldCheck,
  Star,
  Heart,
  ChevronRight,
  Clock,
  Store,
  ArrowLeft,
  Award,
  FileCheck,
  Shirt,
  Scissors,
  Flame,
  Printer,
  X,
  ArrowUpDown,
} from 'lucide-react';

interface CustomerDashboardProps {
  garments: Garment[];
  shops: Shop[];
  trialItems: TrialItem[];
  activeOrder: TrialOrder | null;
  onOpenDetailsModal: (garment: Garment) => void;
  onAddToTrial: (garment: Garment, size?: string, color?: string) => void;
  onOpenTrialCart: () => void;
  onOpenTrialRoom: () => void;
  selectedArea: string;
  setSelectedArea: (area: string) => void;
  onSwitchToDeliveryView?: () => void;
  latestSyncNotification?: {
    title: string;
    shopName: string;
    latencyMs: string;
    timestamp: number;
  } | null;
  latestSettlementEvent?: LiveSettlementEvent | null;
  activeTab?: 'shop' | 'dukaans';
  onTabChange?: (tab: 'shop' | 'dukaans') => void;
  selectedCategory?: string;
  onCategoryChange?: (cat: string) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  selectedShopDetail?: Shop | null;
  onSelectShopDetail?: (shop: Shop | null) => void;
  voiceSignal?: {
    type:
      | 'print_bill'
      | 'view_invoice'
      | 'sort'
      | 'budget'
      | 'wishlist_view'
      | 'save_garment'
      | 'reset';
    sortBy?: SortOption;
    maxPrice?: number | null;
    showSavedOnly?: boolean;
    garmentId?: string;
    nonce: number;
  } | null;
  isGuest?: boolean;
  onOpenLoginPage?: () => void;
}

type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'discount';

interface GarmentStoreCardProps {
  garment: Garment;
  selectedArea: string;
  isInTrial: boolean;
  isFav: boolean;
  selectedSize?: string;
  selectedColor?: string;
  onSelectSize: (size: string) => void;
  onSelectColor: (color: string) => void;
  onToggleFavorite: (e: React.MouseEvent) => void;
  onOpenDetails: () => void;
  onAddToTrial: (size: string, color: string) => void;
  onOpenShop?: () => void;
}

const GarmentStoreCard: React.FC<GarmentStoreCardProps> = ({
  garment,
  selectedArea,
  isInTrial,
  isFav,
  selectedSize,
  selectedColor,
  onSelectSize,
  onSelectColor,
  onToggleFavorite,
  onOpenDetails,
  onAddToTrial,
  onOpenShop,
}) => {
  const { t } = useLanguage();
  const sla = getDeliverySLA(selectedArea, garment.shopId, garment.shopArea);
  const discountPct =
    garment.originalPrice > garment.price
      ? Math.round(((garment.originalPrice - garment.price) / garment.originalPrice) * 100)
      : 0;
  const activeSize = selectedSize || garment.sizes[0] || 'Free Size';
  const activeColor = selectedColor || garment.colors[0] || '#800020';
  const hasSecondaryPhoto = garment.images.length > 1 && garment.images[1] !== garment.images[0];

  return (
    <div className="group flex flex-col justify-between bg-[#FCF9F4] dark:bg-[#25211E] rounded-2xl border border-stone-200/80 dark:border-stone-800/80 p-2.5 hover:border-amber-700/40 dark:hover:border-amber-500/40 hover:shadow-[0_10px_28px_-12px_rgba(68,51,34,0.16)] transition duration-300">
      <div>
        {/* Editorial Photo Container with Secondary Angle Hover */}
        <div
          onClick={onOpenDetails}
          className="relative aspect-[3/4] rounded-xl overflow-hidden bg-stone-200/60 dark:bg-stone-800 cursor-pointer"
        >
          <img
            src={garment.images[0]}
            alt={garment.title}
            className={`w-full h-full object-cover transition duration-500 ${
              hasSecondaryPhoto ? 'group-hover:opacity-0 group-hover:scale-[1.03]' : 'group-hover:scale-[1.04]'
            }`}
          />
          {hasSecondaryPhoto && (
            <img
              src={garment.images[1]}
              alt={`${garment.title} detail`}
              className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 group-hover:scale-[1.03] transition duration-500"
            />
          )}

          {/* Subtle gradient scrim ONLY at bottom for readable SLA micro-badge */}
          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />

          {/* Top-Left Savings Tag */}
          {discountPct > 0 && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#FCF9F4]/95 dark:bg-[#1B1816]/95 backdrop-blur-sm text-[10px] font-semibold tracking-wide text-amber-800 dark:text-amber-300 border border-amber-700/20 dark:border-amber-500/25 shadow-sm">
              {discountPct}% OFF
            </span>
          )}

          {/* Top-Right Wishlist Button */}
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label="Save outfit"
            className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-sm transition ${
              isFav
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-[#FCF9F4]/85 dark:bg-[#1B1816]/75 text-stone-700 dark:text-stone-200 hover:bg-[#FCF9F4]'
            }`}
          >
            <Heart size={14} className={isFav ? 'fill-white' : ''} />
          </button>

          {/* Bottom Micro Trial SLA */}
          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] text-white/95 font-medium pointer-events-none">
            <span className="flex items-center gap-1 bg-black/45 backdrop-blur-sm px-2 py-0.5 rounded-full">
              <Clock size={10} className="text-emerald-300" />
              <span>{sla.badgeText}</span>
            </span>
            <span className="bg-emerald-700/90 px-2 py-0.5 rounded-full font-semibold">₹0 Trial</span>
          </div>
        </div>

        {/* Storefront Meta */}
        <div className="pt-3 px-0.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
            <button
              type="button"
              onClick={onOpenShop || onOpenDetails}
              className="truncate pr-2 hover:text-amber-800 dark:hover:text-amber-300 transition text-left font-medium"
            >
              {garment.shopName} · {garment.shopArea}
            </button>
            <span className="flex items-center gap-0.5 text-stone-700 dark:text-stone-200 font-medium flex-shrink-0 tabular-nums">
              <Star size={11} className="text-amber-500 fill-amber-500" />
              {garment.rating}
            </span>
          </div>

          <h3
            onClick={onOpenDetails}
            className="font-medium font-serif text-[15px] text-stone-900 dark:text-stone-100 leading-snug line-clamp-1 cursor-pointer hover:text-amber-800 dark:hover:text-amber-300 transition"
          >
            {garment.title}
          </h3>

          <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
            {garment.fabric}
            {garment.fabricDetails?.weave &&
            !garment.fabricDetails.weave.toLowerCase().includes(garment.fabric.toLowerCase()) &&
            !garment.fabric.toLowerCase().includes(garment.fabricDetails.weave.toLowerCase())
              ? ` · ${garment.fabricDetails.weave}`
              : ''}
          </p>

          {/* Swatches + Quick Sizes */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5" aria-label="Color options">
              {garment.colors.slice(0, 4).map((hex) => {
                const isSelected = activeColor === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onSelectColor(hex)}
                    title={`Select shade ${hex}`}
                    className={`w-3.5 h-3.5 rounded-full transition border ${
                      isSelected
                        ? 'ring-2 ring-offset-1 ring-stone-900 dark:ring-amber-400 dark:ring-offset-[#25211E] border-stone-400'
                        : 'border-stone-300 dark:border-stone-600 opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: sanitizeCssHexColor(hex) }}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {garment.sizes.slice(0, 4).map((size) => {
                const isSelected = activeSize === size;
                const compactLabel = size.startsWith('Free Size') ? 'Free Size' : size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onSelectSize(size)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition whitespace-nowrap border ${
                      isSelected
                        ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                        : 'bg-transparent text-stone-500 dark:text-stone-400 border-stone-300/70 dark:border-stone-700 hover:border-stone-500'
                    }`}
                  >
                    {compactLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pricing Block */}
          <div className="flex items-baseline gap-2 pt-1 tabular-nums">
            <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              ₹{garment.price.toLocaleString('en-IN')}
            </span>
            <span className="text-xs line-through text-stone-400 dark:text-stone-500">
              ₹{garment.originalPrice.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      {/* Storefront Actions */}
      <div className="pt-3 px-0.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onAddToTrial(activeSize, activeColor)}
          disabled={isInTrial}
          className={`flex-1 py-2 px-3 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition ${
            isInTrial
              ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/30'
              : 'bg-stone-900 dark:bg-stone-100 hover:bg-amber-800 dark:hover:bg-amber-200 text-stone-50 dark:text-stone-900'
          }`}
        >
          {isInTrial ? (
            <>
              <CheckCircle2 size={13} />
              <span>{t('inTrialBag')}</span>
            </>
          ) : (
            <span>{t('tryAtHome')}</span>
          )}
        </button>
        <button
          type="button"
          onClick={onOpenDetails}
          className="py-2 px-3 rounded-xl border border-stone-300/80 dark:border-stone-700 hover:bg-stone-200/60 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-medium transition"
        >
          {t('quickLook')}
        </button>
      </div>
    </div>
  );
};

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  garments,
  shops,
  trialItems,
  activeOrder,
  onOpenDetailsModal,
  onAddToTrial,
  onOpenTrialCart,
  onOpenTrialRoom,
  selectedArea,
  setSelectedArea,
  latestSyncNotification,
  latestSettlementEvent,
  activeTab: controlledTab,
  onTabChange,
  selectedCategory: controlledCategory,
  onCategoryChange,
  searchQuery: controlledSearch,
  onSearchChange,
  selectedShopDetail: controlledShopDetail,
  onSelectShopDetail,
  voiceSignal,
}) => {
  const { t } = useLanguage();
  const [internalTab, setInternalTab] = useState<'shop' | 'dukaans'>('shop');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: 'shop' | 'dukaans') => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  const [isBillModalOpen, setIsBillModalOpen] = useState<boolean>(false);
  const [billAutoPrint, setBillAutoPrint] = useState<boolean>(false);
  const [showBillBanner, setShowBillBanner] = useState<boolean>(true);

  const [internalShopDetail, setInternalShopDetail] = useState<Shop | null>(null);
  const selectedShopDetail =
    controlledShopDetail !== undefined ? controlledShopDetail : internalShopDetail;
  const setSelectedShopDetail = (shop: Shop | null) => {
    setInternalShopDetail(shop);
    onSelectShopDetail?.(shop);
  };

  const [internalCategory, setInternalCategory] = useState<string>('All');
  const selectedCategory = controlledCategory ?? internalCategory;
  const setSelectedCategory = (cat: string) => {
    setInternalCategory(cat);
    onCategoryChange?.(cat);
  };

  const [internalSearch, setInternalSearch] = useState<string>('');
  const searchQuery = controlledSearch ?? internalSearch;
  const setSearchQuery = (q: string) => {
    setInternalSearch(q);
    onSearchChange?.(q);
  };

  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [maxPriceBudget, setMaxPriceBudget] = useState<number | null>(null);
  const [showSavedOnly, setShowSavedOnly] = useState<boolean>(false);
  const [selectedBazaarFilter, setSelectedBazaarFilter] = useState<string>('All');
  const [cardSizes, setCardSizes] = useState<Record<string, string>>({});
  const [cardColors, setCardColors] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});

  const lastHandledVoiceNonce = React.useRef<number>(0);
  React.useEffect(() => {
    if (trialItems.length === 0 || !latestSettlementEvent) {
      setIsBillModalOpen(false);
      setBillAutoPrint(false);
    } else {
      setShowBillBanner(true);
    }
  }, [trialItems.length, latestSettlementEvent]);

  React.useEffect(() => {
    if (!voiceSignal || voiceSignal.nonce === lastHandledVoiceNonce.current) return;
    lastHandledVoiceNonce.current = voiceSignal.nonce;
    if (voiceSignal.type === 'print_bill' || voiceSignal.type === 'view_invoice') {
      if (!latestSettlementEvent || trialItems.length === 0) return;
      setBillAutoPrint(voiceSignal.type === 'print_bill');
      setIsBillModalOpen(true);
    } else if (voiceSignal.type === 'sort' && voiceSignal.sortBy) {
      setSortBy(voiceSignal.sortBy);
      setActiveTab('shop');
      setSelectedShopDetail(null);
    } else if (voiceSignal.type === 'budget') {
      setMaxPriceBudget(voiceSignal.maxPrice ?? null);
      setActiveTab('shop');
      setSelectedShopDetail(null);
    } else if (voiceSignal.type === 'wishlist_view') {
      setShowSavedOnly(Boolean(voiceSignal.showSavedOnly));
      setActiveTab('shop');
      setSelectedShopDetail(null);
    } else if (voiceSignal.type === 'save_garment' && voiceSignal.garmentId) {
      setFavorites((prev) => ({ ...prev, [voiceSignal.garmentId!]: true }));
    } else if (voiceSignal.type === 'reset') {
      setMaxPriceBudget(null);
      setShowSavedOnly(false);
      setSortBy('featured');
    }
  });

  const categories = [
    { id: 'All', label: t('catAll'), icon: Sparkles },
    { id: 'Sarees', label: t('catSarees'), icon: Gem },
    { id: 'Kurtas & Ethnic', label: t('catKurtas'), icon: Crown },
    { id: 'Suits & Blazers', label: t('catSuits'), icon: Shirt },
    { id: 'Shirts & Casuals', label: t('catShirts'), icon: Scissors },
    { id: 'Dresses', label: t('catDresses'), icon: Flame },
  ];

  const availableAreas = Object.keys(AREA_PIN_MAP);

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const savedCount = useMemo(() => Object.values(favorites).filter(Boolean).length, [favorites]);

  const filteredGarments = useMemo(() => {
    let base = garments.filter((g) => garmentMatchesSearch(g, searchQuery));
    if (showSavedOnly) {
      base = base.filter((g) => favorites[g.id]);
    }
    if (maxPriceBudget !== null) {
      base = base.filter((g) => g.price <= maxPriceBudget);
    }
    if (selectedCategory !== 'All') {
      const inCategory = base.filter((g) => g.category === selectedCategory);
      if (!searchQuery.trim() || inCategory.length > 0 || base.length === 0) {
        base = inCategory;
      }
    }

    const sorted = [...base];
    switch (sortBy) {
      case 'price_asc':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'price_desc':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        sorted.sort((a, b) => b.rating - a.rating);
        break;
      case 'discount':
        sorted.sort(
          (a, b) =>
            (b.originalPrice - b.price) / (b.originalPrice || 1) -
            (a.originalPrice - a.price) / (a.originalPrice || 1)
        );
        break;
      default:
        break;
    }
    return sorted;
  }, [garments, selectedCategory, searchQuery, sortBy, showSavedOnly, favorites, maxPriceBudget]);

  const filteredShops = useMemo(() => {
    return shops.filter((s) => {
      if (!shopMatchesSearch(s, searchQuery)) return false;
      if (selectedBazaarFilter !== 'All') {
        return s.marketArea.toLowerCase().includes(selectedBazaarFilter.toLowerCase());
      }
      return true;
    });
  }, [shops, searchQuery, selectedBazaarFilter]);

  const featuredOutfits = useMemo(() => {
    return [...garments].sort((a, b) => b.rating - a.rating);
  }, [garments]);

  const shopGarments = selectedShopDetail
    ? garments.filter((g) => g.shopId === selectedShopDetail.id)
    : [];

  const isDefaultStorefrontView =
    activeTab === 'shop' &&
    !selectedShopDetail &&
    !searchQuery.trim() &&
    selectedCategory === 'All' &&
    !showSavedOnly &&
    maxPriceBudget === null;

  const findShopById = (shopId: string) => shops.find((s) => s.id === shopId) || null;

  return (
    <div className="space-y-5 sm:space-y-6 pb-24 md:pb-12 animate-fade-in font-sans">
      {/* ======================================================== */}
      {/* 1. STOREFRONT DELIVERY PIN & SEARCH UTILITY BAR          */}
      {/* ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs pb-3 border-b border-stone-200/80 dark:border-stone-800/80">
        <div className="flex items-center gap-2.5 flex-wrap text-stone-600 dark:text-stone-400">
          <span className="flex items-center gap-1.5 font-medium text-stone-700 dark:text-stone-300">
            <MapPin size={13} className="text-amber-700 dark:text-amber-400" />
            <span>Deliver to</span>
          </span>
          <select
            aria-label="Delivery Area"
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="font-medium text-stone-900 dark:text-stone-100 bg-[#FCF9F4] dark:bg-stone-900 border border-stone-300/80 dark:border-stone-700 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-amber-600 cursor-pointer text-xs"
          >
            {availableAreas.map((area) => (
              <option key={area} value={area}>
                {area} ({AREA_PIN_MAP[area]?.pin})
              </option>
            ))}
          </select>
          <span className="text-stone-300 dark:text-stone-700 hidden sm:inline">·</span>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
            <Bike size={12} />
            <span className="hidden sm:inline">Same-day trial within 10 km · ₹0 advance</span>
            <span className="sm:hidden">Same-day · ₹0 trial</span>
          </span>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search size={13} className="text-stone-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-stone-300/80 dark:border-stone-700 bg-[#FCF9F4] dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {activeOrder && (
            <button
              type="button"
              onClick={onOpenTrialRoom}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 font-medium text-[11px] whitespace-nowrap hover:bg-emerald-100/70 transition"
            >
              <Bike size={12} />
              <span>Track Order</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Boutique Catalog Sync Notification */}
      {latestSyncNotification && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] border border-amber-200/80 dark:border-amber-800/60 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-2 text-stone-700 dark:text-stone-200">
            <Sparkles size={13} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span>
              <strong>New:</strong> {latestSyncNotification.shopName} · {latestSyncNotification.title}
            </span>
          </span>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
            Ready for trial
          </span>
        </div>
      )}

      {/* Live Bag Invoice Strip (only shown when cart has >= 1 item; never prints/shows static empty-cart invoice) */}
      {latestSettlementEvent && trialItems.length > 0 && showBillBanner && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] text-stone-800 dark:text-stone-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs border border-stone-200/90 dark:border-stone-800 animate-fade-in">
          <div className="flex items-center gap-2.5 truncate">
            <FileCheck size={14} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <span className="truncate">
              <strong className="font-medium text-stone-900 dark:text-stone-100">Bag Invoice:</strong>{' '}
              {trialItems.length} {trialItems.length === 1 ? 'item' : 'items'} · ₹
              {latestSettlementEvent.totalAmount.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                setBillAutoPrint(false);
                setIsBillModalOpen(true);
              }}
              className="hidden sm:inline-flex px-2.5 py-1 border border-stone-300/80 dark:border-stone-700 hover:bg-stone-200/60 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium rounded-md text-xs transition"
            >
              View Invoice
            </button>
            <button
              type="button"
              onClick={() => {
                setBillAutoPrint(true);
                setIsBillModalOpen(true);
              }}
              className="px-2.5 py-1 bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-stone-200 text-stone-50 dark:text-stone-900 font-medium rounded-md text-xs transition flex items-center gap-1"
            >
              <Printer size={12} />
              <span>Print Bill</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBillBanner(false)}
              className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 px-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. EDITORIAL STOREFRONT NAVIGATION TABS                  */}
      {/* ======================================================== */}
      {!selectedShopDetail && (
        <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800/80 gap-4">
          <div className="flex items-center gap-5 sm:gap-7 text-xs sm:text-sm font-medium overflow-x-auto no-scrollbar flex-nowrap w-full md:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
                activeTab === 'shop'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                  : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              {t('tabDesignerOutfits')}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dukaans')}
              className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
                activeTab === 'dukaans'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                  : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              {t('tabLocalBoutiques')} ({shops.length})
            </button>
          </div>

          <div className="hidden md:flex items-center gap-4 pb-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('shop');
                setShowSavedOnly((v) => !v);
              }}
              className={`flex items-center gap-1 text-xs font-medium transition ${
                showSavedOnly
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              <Heart size={13} className={showSavedOnly ? 'fill-rose-600 dark:fill-rose-400' : ''} />
              <span>{t('savedLabel')} ({savedCount})</span>
            </button>

            <button
              type="button"
              onClick={onOpenTrialCart}
              className="flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 whitespace-nowrap tabular-nums"
            >
              <ShoppingBag size={14} />
              <span>{t('bag')} ({trialItems.length}/10)</span>
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. AUTHENTIC HERITAGE EDITORIAL HERO & TRIAL ASSURANCE   */}
      {/* ======================================================== */}
      {isDefaultStorefrontView && featuredOutfits.length >= 3 && (
        <div className="space-y-4">
          <section
            aria-label="Heritage Boutique Showcase"
            className="rounded-2xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/90 dark:border-stone-800 overflow-hidden grid grid-cols-1 lg:grid-cols-12 lg:min-h-[304px] lg:h-[314px]"
          >
            {/* Left Editorial Narrative */}
            <div className="lg:col-span-7 p-5 sm:p-6 lg:px-8 lg:py-6 flex flex-col justify-center gap-4">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-900/5 dark:bg-amber-400/10 border border-amber-800/15 dark:border-amber-400/20 text-[10px] font-semibold tracking-[0.14em] uppercase text-amber-900 dark:text-amber-300">
                  <Sparkles size={11} />
                  <span>{t('heroBadge')}</span>
                </div>

                <h1 className="font-serif text-2xl sm:text-3xl leading-[1.15] tracking-tight text-stone-900 dark:text-stone-100 font-medium">
                  {t('heroTitle')}
                </h1>

                <p className="text-xs sm:text-[13px] text-stone-600 dark:text-stone-300 leading-relaxed max-w-xl">
                  {t('heroDesc')}
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href="#rivaat-catalog-rack"
                    className="px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 hover:bg-amber-800 dark:hover:bg-amber-200 text-stone-50 dark:text-stone-900 font-medium text-xs transition inline-flex items-center gap-2"
                  >
                    <span>{t('heroExploreCta')}</span>
                    <ChevronRight size={14} />
                  </a>

                  <button
                    type="button"
                    onClick={() => setActiveTab('dukaans')}
                    className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-200/50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium text-xs transition inline-flex items-center gap-1.5"
                  >
                    <Store size={13} />
                    <span>{t('heroBrowseShopsCta')} ({shops.length})</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-stone-200/80 dark:border-stone-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-500 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-emerald-700 dark:text-emerald-400" />
                    <span>{t('trustSilkMark')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Bike size={13} className="text-amber-700 dark:text-amber-400" />
                    <span>{t('trustSameDay')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Award size={13} className="text-stone-600 dark:text-stone-300" />
                    <span>{t('trustZeroReturn')}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right Interactive Lookbook Triptych */}
            <div className="lg:col-span-5 h-[220px] sm:h-[250px] lg:h-full p-2.5 sm:p-3 bg-[#EFEADF]/65 dark:bg-[#1E1A17] border-t lg:border-t-0 lg:border-l border-stone-200/80 dark:border-stone-800 grid grid-cols-2 gap-2.5 min-h-0">
              <div
                onClick={() => onOpenDetailsModal(featuredOutfits[0])}
                className="relative rounded-xl overflow-hidden cursor-pointer group h-full min-h-0 bg-stone-200 dark:bg-stone-800"
              >
                <img
                  src={featuredOutfits[0].images[0]}
                  alt={featuredOutfits[0].title}
                  className="w-full h-full object-cover object-top group-hover:scale-[1.04] transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                  <span className="text-[9px] uppercase tracking-wider text-amber-300 font-semibold block">
                    Boutique Favourite · ★ {featuredOutfits[0].rating}
                  </span>
                  <p className="text-xs font-serif font-medium line-clamp-1">{featuredOutfits[0].title}</p>
                  <p className="text-[11px] text-stone-200 tabular-nums">
                    ₹{featuredOutfits[0].price.toLocaleString('en-IN')} · ₹0 Trial
                  </p>
                </div>
              </div>

              <div className="grid grid-rows-2 gap-2.5 h-full min-h-0">
                {featuredOutfits.slice(1, 3).map((pick) => (
                  <div
                    key={pick.id}
                    onClick={() => onOpenDetailsModal(pick)}
                    className="relative rounded-xl overflow-hidden cursor-pointer group h-full min-h-0 bg-stone-200 dark:bg-stone-800"
                  >
                    <img
                      src={pick.images[0]}
                      alt={pick.title}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.04] transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                    <div className="absolute bottom-2 left-2.5 right-2.5 text-white">
                      <p className="text-[11px] font-serif font-medium line-clamp-1">{pick.title}</p>
                      <p className="text-[10px] text-stone-200 tabular-nums">
                        {pick.shopArea} · ₹{pick.price.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Compact 3-Step Storefront Assurance Bar (hidden on narrow phones to prioritize outfits) */}
          <div className="hidden sm:grid sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800 px-3.5 py-2.5 flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-[11px] font-semibold flex items-center justify-center flex-shrink-0">
                01
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate">{t('step1Title')}</p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">{t('step1Sub')}</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800 px-3.5 py-2.5 flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 text-[11px] font-semibold flex items-center justify-center flex-shrink-0">
                02
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate">{t('step2Title')}</p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">{t('step2Sub')}</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800 px-3.5 py-2.5 flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-emerald-700 text-white text-[11px] font-semibold flex items-center justify-center flex-shrink-0">
                03
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate">{t('step3Title')}</p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">{t('step3Sub')}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. MAIN CLOTHING STOREFRONT                              */}
      {/* ======================================================== */}
      {activeTab === 'shop' && !selectedShopDetail && (
        <div id="rivaat-catalog-rack" className="space-y-5 animate-fade-in">
          {/* Category Pills + Wishlist Pill + Sort Selector */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition border flex-shrink-0 inline-flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                        : 'bg-transparent hover:bg-stone-200/50 dark:hover:bg-stone-800/70 text-stone-600 dark:text-stone-300 border-stone-300/70 dark:border-stone-800'
                    }`}
                  >
                    <Icon size={12} />
                    <span>{cat.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowSavedOnly((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition border flex-shrink-0 inline-flex items-center gap-1.5 ${
                  showSavedOnly
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-transparent hover:bg-stone-200/50 dark:hover:bg-stone-800/70 text-stone-600 dark:text-stone-300 border-stone-300/70 dark:border-stone-800'
                }`}
              >
                <Heart size={12} className={showSavedOnly ? 'fill-white' : ''} />
                <span>{t('savedLabel')} ({savedCount})</span>
              </button>
            </div>

            {/* Catalog Header & Sort Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <h2 className="text-base sm:text-lg font-medium font-serif text-stone-900 dark:text-stone-100 inline-block mr-2">
                  {showSavedOnly
                    ? t('savedWardrobeHeading')
                    : selectedCategory === 'All'
                    ? t('curatedRackHeading')
                    : categories.find((c) => c.id === selectedCategory)?.label || t('curatedRackHeading')}
                </h2>
                <span className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                  ({filteredGarments.length} {filteredGarments.length === 1 ? 'piece' : 'pieces'})
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-stone-400 dark:text-stone-500 inline-flex items-center gap-1 text-[11px]">
                  <ArrowUpDown size={12} />
                  <span className="hidden sm:inline">{t('sortLabel')}</span>
                </span>
                <select
                  aria-label="Sort outfits"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="text-xs font-medium bg-[#FCF9F4] dark:bg-stone-900 text-stone-800 dark:text-stone-200 border border-stone-300/80 dark:border-stone-700 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-amber-600 cursor-pointer"
                >
                  <option value="featured">{t('sortRecommended')}</option>
                  <option value="rating">{t('sortRating')}</option>
                  <option value="price_asc">{t('sortPriceAsc')}</option>
                  <option value="price_desc">{t('sortPriceDesc')}</option>
                  <option value="discount">{t('sortDiscount')}</option>
                </select>
              </div>
            </div>

            {(searchQuery.trim() || maxPriceBudget !== null) && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800 text-xs">
                <span className="text-stone-600 dark:text-stone-300">
                  Showing <strong className="text-stone-900 dark:text-stone-100">{filteredGarments.length}</strong>{' '}
                  outfit{filteredGarments.length === 1 ? '' : 's'}
                  {searchQuery.trim() ? ` for “${searchQuery}”` : ''}
                  {maxPriceBudget !== null ? ` under ₹${maxPriceBudget.toLocaleString('en-IN')}` : ''}
                </span>
                <div className="flex items-center gap-3">
                  {filteredShops.length > 0 && searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('dukaans')}
                      className="text-emerald-700 dark:text-emerald-400 font-medium hover:underline flex items-center gap-1"
                    >
                      <Store size={13} />
                      <span>
                        View {filteredShops.length} Matching Store{filteredShops.length === 1 ? '' : 's'} →
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSearchQuery('');
                      setMaxPriceBudget(null);
                      setShowSavedOnly(false);
                    }}
                    className="text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 underline"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {/* Photography-First Clothing Rack */}
            {filteredGarments.length === 0 ? (
              <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-2xl p-8 sm:p-12 text-center border border-stone-200 dark:border-stone-800 space-y-2.5">
                {showSavedOnly ? (
                  <>
                    <Heart size={30} className="text-rose-400 mx-auto" />
                    <h4 className="font-medium font-serif text-base text-stone-900 dark:text-stone-100">
                      Your Saved Wardrobe is empty
                    </h4>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Tap the heart icon on any saree, kurta, or sherwani to shortlist it for family review.
                    </p>
                  </>
                ) : (
                  <>
                    <ShoppingBag size={30} className="text-stone-400 mx-auto" />
                    <h4 className="font-medium font-serif text-base text-stone-900 dark:text-stone-100">
                      No outfits found matching “{searchQuery}”
                    </h4>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Try clearing filters or browsing another collection.
                    </p>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                    setShowSavedOnly(false);
                  }}
                  className="px-4 py-2 bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 font-medium rounded-lg text-xs"
                >
                  {t('resetFilters')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-6">
                {filteredGarments.map((garment) => (
                  <GarmentStoreCard
                    key={garment.id}
                    garment={garment}
                    selectedArea={selectedArea}
                    isInTrial={trialItems.some((item) => item.id === garment.id)}
                    isFav={!!favorites[garment.id]}
                    selectedSize={cardSizes[garment.id]}
                    selectedColor={cardColors[garment.id]}
                    onSelectSize={(size) => setCardSizes((prev) => ({ ...prev, [garment.id]: size }))}
                    onSelectColor={(color) => setCardColors((prev) => ({ ...prev, [garment.id]: color }))}
                    onToggleFavorite={(e) => toggleFavorite(garment.id, e)}
                    onOpenDetails={() => onOpenDetailsModal(garment)}
                    onAddToTrial={(size, color) => onAddToTrial(garment, size, color)}
                    onOpenShop={() => {
                      const shop = findShopById(garment.shopId);
                      if (shop) setSelectedShopDetail(shop);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 5. ICONIC DUKAANS DIRECTORY                              */}
      {/* ======================================================== */}
      {activeTab === 'dukaans' && !selectedShopDetail && (
        <div className="space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-medium font-serif text-stone-900 dark:text-stone-100">
                {t('iconicDirectoryHeading')}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {t('iconicDirectorySub')}
              </p>
            </div>
            {searchQuery.trim() && (
              <div className="flex items-center gap-2 text-xs bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200 dark:border-stone-800 px-3 py-1.5 rounded-lg">
                <span className="text-stone-600 dark:text-stone-300">
                  Stores matching <strong className="text-stone-900 dark:text-stone-100">“{searchQuery}”</strong> (
                  {filteredShops.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-amber-700 dark:text-amber-400 font-medium hover:underline"
                >
                  Show All
                </button>
              </div>
            )}
          </div>

          {/* Historic Bazaar Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {['All', 'Chandni Chowk', 'Lajpat Nagar', 'Karol Bagh', 'South Extension'].map((bazaar) => {
              const isSelected = selectedBazaarFilter === bazaar;
              return (
                <button
                  key={bazaar}
                  type="button"
                  onClick={() => setSelectedBazaarFilter(bazaar)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition border flex-shrink-0 ${
                    isSelected
                      ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                      : 'bg-transparent hover:bg-stone-200/50 dark:hover:bg-stone-800/70 text-stone-600 dark:text-stone-300 border-stone-300/70 dark:border-stone-800'
                  }`}
                >
                  {bazaar === 'All' ? `${t('allBazaars')} (${shops.length})` : bazaar}
                </button>
              );
            })}
          </div>

          {filteredShops.length === 0 ? (
            <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-2xl p-8 sm:p-12 text-center border border-stone-200 dark:border-stone-800 space-y-2">
              <Store size={32} className="text-stone-400 mx-auto" />
              <h4 className="font-medium text-stone-900 dark:text-stone-100">
                No stores found matching “{searchQuery || selectedBazaarFilter}”
              </h4>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Try Chandni Chowk, Lajpat Nagar, Karol Bagh, or South Extension.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedBazaarFilter('All');
                }}
                className="px-4 py-2 bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 font-medium rounded-lg text-xs"
              >
                {t('showAllBoutiques')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredShops.map((shop) => {
                const shopClothes = garments.filter((g) => g.shopId === shop.id);
                const sla = getDeliverySLA(selectedArea, shop.id, shop.marketArea);

                return (
                  <div
                    key={shop.id}
                    onClick={() => setSelectedShopDetail(shop)}
                    className="group cursor-pointer rounded-2xl border border-stone-200/80 dark:border-stone-800 bg-[#FCF9F4] dark:bg-[#25211E] overflow-hidden hover:border-amber-700/40 dark:hover:border-amber-500/40 hover:shadow-[0_10px_28px_-12px_rgba(68,51,34,0.16)] transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-48 overflow-hidden">
                        <img
                          src={shop.bannerImage}
                          alt={shop.name}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

                        <div className="absolute top-3 left-3 bg-[#FCF9F4]/95 dark:bg-[#1B1816]/95 backdrop-blur-sm text-stone-900 dark:text-stone-100 text-[10px] font-semibold tracking-wider uppercase px-2.5 py-1 rounded-full shadow-sm">
                          Est. {shop.estSince}
                        </div>

                        <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-1 rounded-lg flex items-center gap-1 tabular-nums">
                          <Star size={12} className="text-amber-300 fill-amber-300" />
                          {shop.rating} ({shop.reviewCount})
                        </div>

                        <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3">
                          <img
                            src={shop.avatarImage}
                            alt={shop.ownerName}
                            className="w-11 h-11 rounded-xl object-cover border border-white/50 flex-shrink-0"
                          />
                          <div className="text-white min-w-0">
                            <h3 className="font-medium font-serif text-lg leading-tight truncate">{shop.name}</h3>
                            <p className="text-xs text-stone-200 truncate">
                              Curated by {shop.ownerName} · Verified Atelier
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                          <span className="flex items-center gap-1 text-stone-700 dark:text-stone-300 font-medium">
                            <MapPin size={12} className="text-amber-700 dark:text-amber-400" /> {shop.marketArea}
                          </span>
                          <span className="font-medium text-emerald-700 dark:text-emerald-400 text-[11px]">
                            {sla.slaLabel}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {shop.category.slice(0, 3).map((catName) => (
                            <span
                              key={catName}
                              className="px-2 py-0.5 rounded-md bg-stone-200/60 dark:bg-stone-800 text-[10px] font-medium text-stone-700 dark:text-stone-300"
                            >
                              {catName}
                            </span>
                          ))}
                        </div>

                        <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1">
                          {shop.address} · {shop.salesCount.toLocaleString('en-IN')}+ Home Trials Served
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-stone-200/70 dark:border-stone-800 flex items-center justify-between">
                      <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                        {shopClothes.length} Signature Pieces Available
                      </span>
                      <span className="text-xs font-medium text-stone-900 dark:text-stone-100 flex items-center gap-1 group-hover:text-amber-800 dark:group-hover:text-amber-300">
                        <span>Explore Boutique</span>
                        <ChevronRight size={13} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. SINGLE BOUTIQUE CATALOG VIEW                          */}
      {/* ======================================================== */}
      {selectedShopDetail && (
        <div className="space-y-6 animate-fade-in">
          <button
            type="button"
            onClick={() => setSelectedShopDetail(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 transition"
          >
            <ArrowLeft size={14} />
            <span>Back to All Outfits</span>
          </button>

          {/* Boutique Banner */}
          <div className="relative rounded-2xl overflow-hidden bg-stone-900 text-stone-100 p-6 sm:p-8">
            <img
              src={selectedShopDetail.bannerImage}
              alt={selectedShopDetail.name}
              className="absolute inset-0 w-full h-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#211C18] via-[#211C18]/85 to-transparent" />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={selectedShopDetail.avatarImage}
                  alt={selectedShopDetail.ownerName}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-white/25"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    <span>Verified Generational Boutique</span>
                    <span>·</span>
                    <span>Est. {selectedShopDetail.estSince}</span>
                    <span>·</span>
                    <span>★ {selectedShopDetail.rating} ({selectedShopDetail.reviewCount} reviews)</span>
                  </div>
                  <h1 className="text-2xl font-medium font-serif text-stone-100">
                    {selectedShopDetail.name}
                  </h1>
                  <p className="text-xs text-stone-300">
                    {selectedShopDetail.ownerName} · {selectedShopDetail.address}
                  </p>
                </div>
              </div>

              {(() => {
                const sla = getDeliverySLA(selectedArea, selectedShopDetail.id, selectedShopDetail.marketArea);
                return (
                  <div className="bg-black/35 border border-white/15 px-3.5 py-2.5 rounded-xl text-xs space-y-0.5 tabular-nums flex-shrink-0">
                    <span className="text-stone-300 block">Distance: {sla.distanceKm.toFixed(1)} km</span>
                    <span className={`font-medium ${sla.isDelayed ? 'text-amber-300' : 'text-emerald-300'}`}>
                      {sla.slaLabel}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Boutique Outfit Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-6">
            {shopGarments.map((garment) => (
              <GarmentStoreCard
                key={garment.id}
                garment={garment}
                selectedArea={selectedArea}
                isInTrial={trialItems.some((item) => item.id === garment.id)}
                isFav={!!favorites[garment.id]}
                selectedSize={cardSizes[garment.id]}
                selectedColor={cardColors[garment.id]}
                onSelectSize={(size) => setCardSizes((prev) => ({ ...prev, [garment.id]: size }))}
                onSelectColor={(color) => setCardColors((prev) => ({ ...prev, [garment.id]: color }))}
                onToggleFavorite={(e) => toggleFavorite(garment.id, e)}
                onOpenDetails={() => onOpenDetailsModal(garment)}
                onAddToTrial={(size, color) => onAddToTrial(garment, size, color)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Live Bag Digital Invoice Modal */}
      {isBillModalOpen && latestSettlementEvent && trialItems.length > 0 && (
        <CustomerBillModal
          settlement={latestSettlementEvent}
          autoPrint={billAutoPrint}
          onClose={() => {
            setIsBillModalOpen(false);
            setBillAutoPrint(false);
          }}
        />
      )}
    </div>
  );
};
