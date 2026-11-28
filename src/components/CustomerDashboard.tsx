import React, { useState, useMemo } from 'react';
import { Garment, Shop, TrialItem, TrialOrder, LiveSettlementEvent } from '../types';
import { getDeliverySLA, AREA_PIN_MAP } from '../data/deliveryEstimate';
import { CustomerBillModal } from './CustomerBillModal';
import { LucidIcon } from './LucidIcon';
import {
  Crown,
  Gem,
  Sparkles,
  MapPin,
  Search,
  RotateCcw,
  ShoppingBag,
  CheckCircle2,
  Bike,
  ShieldCheck,
  Star,
  Layers,
  Heart,
  ChevronRight,
  Eye,
  SlidersHorizontal,
  Clock,
  ArrowRight,
  Store,
  ArrowLeft,
  Phone,
  Calendar,
  Check,
  TrendingUp,
  Award,
  Users,
  ArrowUpRight,
  FileCheck,
  Scan,
  Truck,
  Shirt,
  Scissors,
  Flame,
  X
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
  activeTab?: 'shop' | 'sales_tracker' | 'dukaans';
  onTabChange?: (tab: 'shop' | 'sales_tracker' | 'dukaans') => void;
  isGuest?: boolean;
  onOpenLoginPage?: () => void;
}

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
  isGuest = false,
  onOpenLoginPage,
}) => {
  // Active Tab: 'shop' | 'sales_tracker' | 'dukaans'
  const [internalTab, setInternalTab] = useState<'shop' | 'sales_tracker' | 'dukaans'>('shop');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: 'shop' | 'sales_tracker' | 'dukaans') => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  
  // Instant Delivered Digital Bill Modal State
  const [isBillModalOpen, setIsBillModalOpen] = useState<boolean>(false);
  const [showBillBanner, setShowBillBanner] = useState<boolean>(true);
  
  // Specific shop opened to view its catalog
  const [selectedShopDetail, setSelectedShopDetail] = useState<Shop | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [salesSortBy, setSalesSortBy] = useState<'revenue' | 'units' | 'rating'>('revenue');

  // Categories
  const categories = [
    { id: 'All', label: 'All Collections', icon: Sparkles },
    { id: 'Sarees', label: 'Banarasi & Silk Sarees', icon: Gem },
    { id: 'Kurtas & Ethnic', label: 'Anarkalis & Kurtas', icon: Crown },
    { id: 'Suits & Blazers', label: 'Men\'s Sherwani & Suits', icon: Shirt },
    { id: 'Shirts & Casuals', label: 'Pure Linen & Casuals', icon: Scissors },
    { id: 'Dresses', label: 'Hand-Block Dresses', icon: Flame },
  ];

  const availableAreas = Object.keys(AREA_PIN_MAP);
  const currentPin = AREA_PIN_MAP[selectedArea]?.pin || '110024';

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filter garments for general view
  const filteredGarments = useMemo(() => {
    return garments.filter((g) => {
      const matchesCategory = selectedCategory === 'All' || g.category === selectedCategory;
      const matchesSearch =
        g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.fabric.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.shopName.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [garments, selectedCategory, searchQuery]);

  // Garments sorted by Product Sales Analytics
  const garmentsRankedBySales = useMemo(() => {
    return [...garments].sort((a, b) => {
      if (salesSortBy === 'revenue') {
        return (b.totalSalesGenerated || 0) - (a.totalSalesGenerated || 0);
      } else if (salesSortBy === 'units') {
        return (b.unitsSold || 0) - (a.unitsSold || 0);
      } else {
        return b.rating - a.rating;
      }
    });
  }, [garments, salesSortBy]);

  // Macro Sales Counters
  const grandTotalProductSales = useMemo(() => {
    return garments.reduce((acc, g) => acc + (g.totalSalesGenerated || 0), 0);
  }, [garments]);

  const grandTotalUnitsSold = useMemo(() => {
    return garments.reduce((acc, g) => acc + (g.unitsSold || 0), 0);
  }, [garments]);

  // Garments for specifically selected shop
  const shopGarments = selectedShopDetail
    ? garments.filter((g) => g.shopId === selectedShopDetail.id)
    : [];

  return (
    <div className="space-y-5 sm:space-y-6 pb-24 md:pb-12 animate-fade-in font-sans">
      
      {/* Guest Notice Strip */}
      {isGuest && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl px-3.5 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200">
            <Sparkles size={14} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span>
              <strong>Guest Customer View:</strong> Exploring local shops without login. Log in anytime to save trials or access Shopkeeper / Delivery portals.
            </span>
          </div>
          {onOpenLoginPage && (
            <button
              type="button"
              onClick={onOpenLoginPage}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs self-start sm:self-auto whitespace-nowrap transition active:scale-95"
            >
              Log In / Sign Up →
            </button>
          )}
        </div>
      )}
      
      {/* ======================================================== */}
      {/* 1. CLEAN LOCATION & SEARCH ROW                           */}
      {/* ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs pb-3 border-b border-stone-200/70 dark:border-stone-800/70">
        
        <div className="flex items-center gap-2.5 flex-wrap text-stone-600 dark:text-stone-400">
          <span className="flex items-center gap-1 font-medium text-stone-700 dark:text-stone-300">
            <MapPin size={13} className="text-stone-500 dark:text-stone-400" />
            <span>Area</span>
          </span>
          <select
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
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
            Same-day home trial within 10 km · 2 days beyond
          </span>
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-72">
          <Search size={13} className="text-stone-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search silk sarees, anarkalis, sherwanis..."
            className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-stone-300/80 dark:border-stone-700 bg-[#FCF9F4] dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-2 text-stone-400">
              <X size={12} />
            </button>
          )}
        </div>

      </div>

      {/* ======================================================== */}
      {/* 2. COMPACT DISMISSABLE SETTLEMENT INVOICE NOTIFICATION   */}
      {/* ======================================================== */}
      {latestSettlementEvent && showBillBanner && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] text-stone-800 dark:text-stone-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs border border-stone-200/90 dark:border-stone-800 animate-fade-in">
          <div className="flex items-center gap-2.5 truncate">
            <FileCheck size={14} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <span className="truncate">
              <strong className="font-medium text-stone-900 dark:text-stone-100">Receipt Ready:</strong> Order #{latestSettlementEvent.orderId} (₹{latestSettlementEvent.totalAmount.toLocaleString('en-IN')}) shared with you, your rider &amp; shops.
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => setIsBillModalOpen(true)}
              className="px-2.5 py-1 bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-stone-200 text-stone-50 dark:text-stone-900 font-medium rounded-md text-xs transition"
            >
              View Invoice
            </button>
            <button onClick={() => setShowBillBanner(false)} className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 px-1">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. UNDERLINED EDITORIAL NAVIGATION TABS                  */}
      {/* ======================================================== */}
      {!selectedShopDetail && (
        <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800/80 gap-4">
          <div className="flex items-center gap-5 sm:gap-7 text-xs sm:text-sm font-medium overflow-x-auto no-scrollbar flex-nowrap w-full md:w-auto">
            
            <button
              onClick={() => setActiveTab('shop')}
              className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
                activeTab === 'shop'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                  : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              Designer Outfits
            </button>

            <button
              onClick={() => setActiveTab('sales_tracker')}
              className={`pb-3 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
                activeTab === 'sales_tracker'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                  : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              <span>Product Sales Tracker</span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">· Live</span>
            </button>

            <button
              onClick={() => setActiveTab('dukaans')}
              className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
                activeTab === 'dukaans'
                  ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                  : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              Iconic Dukaans ({shops.length})
            </button>
          </div>

          <button
            onClick={onOpenTrialCart}
            className="hidden md:flex items-center gap-1.5 pb-2.5 text-xs font-medium text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 whitespace-nowrap flex-shrink-0 tabular-nums"
          >
            <ShoppingBag size={14} />
            <span>₹0 Trial Bag ({trialItems.length}/10)</span>
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. MAIN CLOTHING STOREFRONT (PRODUCTS FRONT AND CENTER)   */}
      {/* ======================================================== */}
      {activeTab === 'shop' && !selectedShopDetail && (
        <div className="space-y-8 animate-fade-in">
          
          {/* Section A: TOP-SELLING ENSEMBLES */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h3 className="text-lg sm:text-xl font-medium font-serif text-stone-900 dark:text-stone-100">
                  Most Tried &amp; Loved Nearby
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Outfits Delhi families kept most often after home trials
                </p>
              </div>
              <button
                onClick={() => setActiveTab('sales_tracker')}
                className="text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 flex items-center gap-1 flex-shrink-0 underline underline-offset-4"
              >
                <span className="hidden sm:inline">View leaderboard</span>
                <span className="sm:hidden">Leaderboard</span>
              </button>
            </div>

            {/* Top 3 Bestsellers Clean Horizontal Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {garmentsRankedBySales.slice(0, 3).map((bestseller, rankIdx) => {
                const sla = getDeliverySLA(selectedArea, bestseller.shopId, bestseller.shopArea);
                const isInTrial = trialItems.some((it) => it.id === bestseller.id);

                return (
                  <div
                    key={bestseller.id}
                    className="p-3 rounded-xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800/70 flex gap-3 items-center justify-between transition"
                  >
                    <div
                      onClick={() => onOpenDetailsModal(bestseller)}
                      className="relative w-16 h-20 rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-800 flex-shrink-0 cursor-pointer"
                    >
                      <img
                        src={bestseller.images[0]}
                        alt={bestseller.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        <span className="font-medium text-stone-400 tabular-nums">0{rankIdx + 1}</span>
                        <span>·</span>
                        <span className="truncate">{bestseller.shopName}</span>
                      </div>
                      <h4
                        onClick={() => onOpenDetailsModal(bestseller)}
                        className="font-medium text-xs text-stone-900 dark:text-stone-100 truncate cursor-pointer hover:underline"
                      >
                        {bestseller.title}
                      </h4>
                      <div className="flex items-baseline gap-1.5 tabular-nums pt-0.5">
                        <span className="font-semibold text-xs text-stone-900 dark:text-stone-100">₹{bestseller.price.toLocaleString('en-IN')}</span>
                        <span className="text-[11px] line-through text-stone-400 dark:text-stone-500">₹{bestseller.originalPrice.toLocaleString('en-IN')}</span>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400">· {bestseller.unitsSold} bika</span>
                      </div>
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        {sla.badgeText}
                      </div>
                    </div>

                    <button
                      onClick={() => onAddToTrial(bestseller)}
                      disabled={isInTrial}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex-shrink-0 transition ${
                        isInTrial
                          ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-stone-900 dark:bg-stone-800 hover:bg-stone-800 dark:hover:bg-stone-700 text-stone-50'
                      }`}
                    >
                      {isInTrial ? 'In bag' : 'Try ₹0'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section B: CLEAN CATEGORY FILTER BAR */}
          <div className="space-y-5">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition border flex-shrink-0 ${
                      isSelected
                        ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                        : 'bg-transparent hover:bg-stone-200/50 dark:hover:bg-stone-800/70 text-stone-600 dark:text-stone-300 border-stone-300/70 dark:border-stone-800'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Section C: CLEAN PHOTOGRAPHY-FIRST CLOTHING RACK */}
            {filteredGarments.length === 0 ? (
              <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl p-8 sm:p-12 text-center border border-stone-200 dark:border-stone-800 space-y-2">
                <ShoppingBag size={32} className="text-stone-400 mx-auto" />
                <h4 className="font-medium text-stone-900 dark:text-stone-100">No outfits found matching "{searchQuery}"</h4>
                <p className="text-xs text-stone-500 dark:text-stone-400">Try clearing your search or switching category.</p>
                <button
                  onClick={() => { setSelectedCategory('All'); setSearchQuery(''); }}
                  className="px-4 py-2 bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 font-medium rounded-lg text-xs"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-8">
                {filteredGarments.map((garment) => {
                  const isInTrial = trialItems.some((item) => item.id === garment.id);
                  const isFav = !!favorites[garment.id];
                  const sla = getDeliverySLA(selectedArea, garment.shopId, garment.shopArea);

                  return (
                    <div
                      key={garment.id}
                      className="group flex flex-col justify-between"
                    >
                      <div>
                        {/* Clean Unobstructed Photograph */}
                        <div
                          onClick={() => onOpenDetailsModal(garment)}
                          className="relative aspect-[3/4] rounded-xl overflow-hidden bg-stone-200/60 dark:bg-stone-800 cursor-pointer"
                        >
                          <img
                            src={garment.images[0]}
                            alt={garment.title}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                          />

                          <button
                            onClick={(e) => toggleFavorite(garment.id, e)}
                            aria-label="Save outfit"
                            className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-sm transition ${
                              isFav
                                ? 'bg-rose-600 text-white'
                                : 'bg-[#FCF9F4]/80 dark:bg-[#1B1816]/70 text-stone-700 dark:text-stone-200 hover:bg-[#FCF9F4]'
                            }`}
                          >
                            <Heart size={14} className={isFav ? 'fill-white' : ''} />
                          </button>
                        </div>

                        {/* Editorial Info Block Below Photo */}
                        <div className="pt-3 space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                            <span className="truncate pr-2">{garment.shopName} · {garment.shopArea}</span>
                            <span className="flex items-center gap-0.5 text-stone-600 dark:text-stone-300 flex-shrink-0 tabular-nums">
                              ★ {garment.rating}
                            </span>
                          </div>

                          <h3
                            onClick={() => onOpenDetailsModal(garment)}
                            className="font-medium text-sm text-stone-900 dark:text-stone-100 leading-snug line-clamp-1 cursor-pointer hover:underline"
                          >
                            {garment.title}
                          </h3>

                          <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                            {garment.fabric} · {sla.badgeText}
                          </p>

                          <div className="flex items-baseline justify-between pt-1 tabular-nums">
                            <div className="flex items-baseline gap-2">
                              <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                                ₹{garment.price.toLocaleString('en-IN')}
                              </span>
                              <span className="text-xs line-through text-stone-400 dark:text-stone-500">
                                ₹{garment.originalPrice.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <span className="text-[11px] text-stone-500 dark:text-stone-400">
                              {garment.unitsSold} bika
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Subtle Actions */}
                      <div className="pt-3 flex items-center gap-2">
                        <button
                          onClick={() => onAddToTrial(garment)}
                          disabled={isInTrial}
                          className={`flex-1 py-2 px-3 rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 transition ${
                            isInTrial
                              ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/30'
                              : 'bg-stone-900 dark:bg-stone-800 hover:bg-amber-700 dark:hover:bg-amber-700 text-stone-50 border border-transparent dark:border-stone-700/80'
                          }`}
                        >
                          {isInTrial ? (
                            <>
                              <CheckCircle2 size={13} />
                              <span>In Bag ✓</span>
                            </>
                          ) : (
                            <span>Try at Home — ₹0</span>
                          )}
                        </button>
                        <button
                          onClick={() => onOpenDetailsModal(garment)}
                          className="py-2 px-3 rounded-lg border border-stone-300/80 dark:border-stone-700 hover:bg-stone-200/50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-medium transition"
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* 5. FULL PRODUCT SALES & REVENUE LEADERBOARD TAB          */}
      {/* (Dedicated Table: "Kaun sa product bika & kitni sales aayi") */}
      {/* ======================================================== */}
      {activeTab === 'sales_tracker' && !selectedShopDetail && (
        <div className="space-y-6 animate-fade-in">
          
          {/* Summary Header Strip */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-200/80 dark:border-stone-800">
            <div>
              <h2 className="text-2xl font-medium font-serif text-stone-900 dark:text-stone-100">
                Kaun Sa Product Bika &amp; Kitni Sales Aayi
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 max-w-xl mt-1">
                Every outfit purchased after a doorstep trial across Delhi, with verified units sold and direct revenue to local boutiques.
              </p>
            </div>

            <div className="flex items-center divide-x divide-stone-200 dark:divide-stone-800 bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800 rounded-xl">
              <div className="px-4 py-2.5">
                <span className="text-[11px] text-stone-500 dark:text-stone-400 block">Total Pieces Bika</span>
                <span className="text-lg font-semibold text-stone-900 dark:text-stone-100 tabular-nums">{grandTotalUnitsSold} Units</span>
              </div>
              <div className="px-4 py-2.5">
                <span className="text-[11px] text-stone-500 dark:text-stone-400 block">Total Sales Generated</span>
                <span className="text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">₹{grandTotalProductSales.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Sorter Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-stone-500 dark:text-stone-400">Sort outfits by:</span>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <button
                onClick={() => setSalesSortBy('revenue')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap flex-shrink-0 border ${
                  salesSortBy === 'revenue'
                    ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                    : 'border-stone-300/70 dark:border-stone-800 text-stone-600 dark:text-stone-300'
                }`}
              >
                Highest Sales (₹)
              </button>
              <button
                onClick={() => setSalesSortBy('units')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap flex-shrink-0 border ${
                  salesSortBy === 'units'
                    ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                    : 'border-stone-300/70 dark:border-stone-800 text-stone-600 dark:text-stone-300'
                }`}
              >
                Most Pieces Bika
              </button>
              <button
                onClick={() => setSalesSortBy('rating')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap flex-shrink-0 border ${
                  salesSortBy === 'rating'
                    ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 border-stone-900 dark:border-stone-100'
                    : 'border-stone-300/70 dark:border-stone-800 text-stone-600 dark:text-stone-300'
                }`}
              >
                Top Rated
              </button>
            </div>
          </div>

          {/* Product Sales Leaderboard Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {garmentsRankedBySales.map((garment, idx) => {
              const isInTrial = trialItems.some((item) => item.id === garment.id);
              const sla = getDeliverySLA(selectedArea, garment.shopId, garment.shopArea);

              return (
                <div
                  key={garment.id}
                  className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl border border-stone-200/80 dark:border-stone-800 p-4 flex flex-col sm:flex-row gap-4 justify-between"
                >
                  <div className="flex gap-3.5 min-w-0">
                    <div className="relative w-20 h-28 rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-800 flex-shrink-0">
                      <img
                        src={garment.images[0]}
                        alt={garment.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="space-y-1 min-w-0">
                      <span className="text-[11px] text-stone-500 dark:text-stone-400 block">
                        #{idx + 1} · {garment.shopName} ({garment.shopArea})
                      </span>
                      <h4 className="font-medium text-sm text-stone-900 dark:text-stone-100 leading-snug line-clamp-2">
                        {garment.title}
                      </h4>
                      <div className="flex items-baseline gap-2 pt-0.5 tabular-nums">
                        <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          ₹{garment.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs line-through text-stone-400 dark:text-stone-500">
                          ₹{garment.originalPrice.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        {sla.badgeText}
                      </div>
                    </div>
                  </div>

                  <div className="sm:border-l sm:border-stone-200/80 dark:sm:border-stone-800 sm:pl-4 flex sm:flex-col justify-between sm:justify-center items-center sm:items-start gap-2 tabular-nums">
                    <div>
                      <span className="text-[11px] text-stone-500 dark:text-stone-400 block">Pieces sold</span>
                      <div className="text-base font-semibold text-stone-900 dark:text-stone-100">
                        {garment.unitsSold} bika
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] text-stone-500 dark:text-stone-400 block">Total sales</span>
                      <div className="text-base font-semibold text-emerald-700 dark:text-emerald-400">
                        ₹{garment.totalSalesGenerated.toLocaleString('en-IN')}
                      </div>
                    </div>

                    <button
                      onClick={() => onAddToTrial(garment)}
                      disabled={isInTrial}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                        isInTrial ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300' : 'bg-stone-900 dark:bg-stone-800 hover:bg-amber-700 text-stone-50'
                      }`}
                    >
                      {isInTrial ? 'In Bag ✓' : 'Try at Home — ₹0'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* 6. SHOPS DIRECTORY                                       */}
      {/* ======================================================== */}
      {activeTab === 'dukaans' && !selectedShopDetail && (
        <div className="space-y-6 animate-fade-in">
          <div>
            <h2 className="text-xl sm:text-2xl font-medium font-serif text-stone-900 dark:text-stone-100">
              Iconic Generational Dukaans of Delhi
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Browse directly from generational master weavers and boutique tailors.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {shops.map((shop) => {
              const shopClothes = garments.filter((g) => g.shopId === shop.id);
              const sla = getDeliverySLA(selectedArea, shop.id, shop.marketArea);

              return (
                <div
                  key={shop.id}
                  onClick={() => setSelectedShopDetail(shop)}
                  className="group cursor-pointer rounded-xl border border-stone-200/80 dark:border-stone-800 bg-[#FCF9F4] dark:bg-[#25211E] overflow-hidden hover:border-stone-400 dark:hover:border-stone-700 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-44 overflow-hidden">
                      <img
                        src={shop.bannerImage}
                        alt={shop.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                      
                      <div className="absolute top-3 right-3 bg-black/55 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-1 rounded-lg flex items-center gap-1 tabular-nums">
                        <Star size={12} className="text-amber-300 fill-amber-300" />
                        {shop.rating} ({shop.reviewCount})
                      </div>

                      <div className="absolute bottom-3 left-3 flex items-center gap-3">
                        <img
                          src={shop.avatarImage}
                          alt={shop.ownerName}
                          className="w-11 h-11 rounded-lg object-cover border border-white/40"
                        />
                        <div className="text-white">
                          <h3 className="font-medium font-serif text-lg leading-tight">{shop.name}</h3>
                          <p className="text-xs text-stone-200">Owner: {shop.ownerName}</p>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                        <span className="flex items-center gap-1 text-stone-600 dark:text-stone-300">
                          <MapPin size={12} className="text-stone-400" /> {shop.marketArea}
                        </span>
                        <span className="font-medium text-emerald-700 dark:text-emerald-400 text-[11px]">
                          {sla.slaLabel}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2">
                        {shop.address} · Est. {shop.estSince}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-stone-200/70 dark:border-stone-800 flex items-center justify-between">
                    <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      {shopClothes.length} Outfits Available
                    </span>
                    <span className="text-xs font-medium text-stone-900 dark:text-stone-100 flex items-center gap-1 group-hover:underline">
                      <span>Browse Rack</span>
                      <ChevronRight size={13} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 7. SINGLE SHOP DETAILS CATALOG VIEW                      */}
      {/* ======================================================== */}
      {selectedShopDetail && (
        <div className="space-y-6 animate-fade-in">
          <button
            onClick={() => setSelectedShopDetail(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 transition"
          >
            <ArrowLeft size={14} />
            <span>Back to All Outfits</span>
          </button>

          {/* Shop Header */}
          <div className="relative rounded-xl overflow-hidden bg-stone-900 text-stone-100 p-6 sm:p-7">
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
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg object-cover border border-white/25"
                />
                <div>
                  <h1 className="text-2xl font-medium font-serif text-stone-100">
                    {selectedShopDetail.name}
                  </h1>
                  <p className="text-xs text-stone-300 mt-1">
                    {selectedShopDetail.ownerName} · {selectedShopDetail.address}
                  </p>
                </div>
              </div>

              {(() => {
                const sla = getDeliverySLA(selectedArea, selectedShopDetail.id, selectedShopDetail.marketArea);
                return (
                  <div className="bg-black/30 border border-white/15 px-3.5 py-2.5 rounded-lg text-xs space-y-0.5 tabular-nums">
                    <span className="text-stone-300 block">Distance: {sla.distanceKm.toFixed(1)} km</span>
                    <span className={`font-medium ${sla.isDelayed ? "text-amber-300" : "text-emerald-300"}`}>
                      {sla.slaLabel}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Clothes grid for this shop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-8">
            {shopGarments.map((garment) => {
              const isInTrial = trialItems.some((item) => item.id === garment.id);
              return (
                <div
                  key={garment.id}
                  className="group flex flex-col justify-between"
                >
                  <div>
                    <div
                      onClick={() => onOpenDetailsModal(garment)}
                      className="relative aspect-[3/4] rounded-xl overflow-hidden bg-stone-200/60 dark:bg-stone-800 cursor-pointer"
                    >
                      <img
                        src={garment.images[0]}
                        alt={garment.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                      />
                    </div>

                    <div className="pt-3 space-y-1">
                      <h3
                        onClick={() => onOpenDetailsModal(garment)}
                        className="font-medium text-sm text-stone-900 dark:text-stone-100 line-clamp-1 cursor-pointer hover:underline"
                      >
                        {garment.title}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {garment.fabric} · {garment.unitsSold} bika
                      </p>
                      <div className="flex items-baseline gap-2 tabular-nums pt-0.5">
                        <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          ₹{garment.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs line-through text-stone-400 dark:text-stone-500">
                          ₹{garment.originalPrice.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3">
                    <button
                      onClick={() => onAddToTrial(garment)}
                      disabled={isInTrial}
                      className={`w-full py-2 rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 transition ${
                        isInTrial ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/30' : 'bg-stone-900 dark:bg-stone-800 hover:bg-amber-700 text-stone-50'
                      }`}
                    >
                      {isInTrial ? 'In Bag ✓' : 'Try at Home — ₹0'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Instant Digital Bill Modal */}
      {isBillModalOpen && latestSettlementEvent && (
        <CustomerBillModal
          settlement={latestSettlementEvent}
          onClose={() => setIsBillModalOpen(false)}
        />
      )}

    </div>
  );
};
