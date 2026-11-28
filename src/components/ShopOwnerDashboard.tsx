import React, { useState, useMemo } from 'react';
import { Garment, Shop, TrialOrder, LiveSettlementEvent } from '../types';
import { TOTAL_LOCAL_ECONOMY_STATS } from '../data/impactDatabase';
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
  Banknote
} from 'lucide-react';

interface ShopOwnerDashboardProps {
  currentShop: Shop;
  garments: Garment[];
  onAddGarment: (newGarment: Garment) => void;
  activeOrders: TrialOrder[];
  latestSettlementEvent?: LiveSettlementEvent | null;
  activeTab?: 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits';
  onTabChange?: (tab: 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits') => void;
}

export const ShopOwnerDashboard: React.FC<ShopOwnerDashboardProps> = ({
  currentShop,
  garments,
  onAddGarment,
  activeOrders,
  latestSettlementEvent,
  activeTab: controlledTab,
  onTabChange,
}) => {
  // Tabs: 'sales_tracker' (PRIMARY: Kitna Samaan Bika & Sales Aayi) | 'orders' | 'inventory' | 'upload' | 'benefits'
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

  // Upload Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Garment['category']>('Sarees');
  const [price, setPrice] = useState('2999');
  const [originalPrice, setOriginalPrice] = useState('4999');
  const [fabric, setFabric] = useState('Pure Handloom Silk');
  const [sizes, setSizes] = useState('M, L, XL');
  const [colors, setColors] = useState('#800020, #047857');
  const [uploadedImage, setUploadedImage] = useState<string>('https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80');
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [lastSyncDuration, setLastSyncDuration] = useState<string | null>(null);
  const uploadLockRef = React.useRef<boolean>(false);

  // Filter garments belonging to this specific shop
  const shopGarments = useMemo(() => {
    return garments.filter((g) => g.shopId === currentShop.id);
  }, [garments, currentShop.id]);

  // Macro Sales Metrics computed for this shop
  const totalUnitsSold = useMemo(() => {
    return shopGarments.reduce((acc, g) => acc + (g.unitsSold || 0), 0);
  }, [shopGarments]);

  const totalSalesRevenue = useMemo(() => {
    return shopGarments.reduce((acc, g) => acc + (g.totalSalesGenerated || 0), 0);
  }, [shopGarments]);

  const totalNetPayout = useMemo(() => {
    return Math.round(totalSalesRevenue * 0.945); // 94.5% direct payout to merchant (Only 5.5% Rivaat commission)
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

  // Handle Photo Upload Simulation
  const handlePhotoUploadSim = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setUploadedImage(url);
    }
  };

  // 1-Click Instant Sub-0.1ms Live Sync Demo
  const handleQuickUploadTest = () => {
    if (uploadLockRef.current) return;
    uploadLockRef.current = true;
    setTimeout(() => {
      uploadLockRef.current = false;
    }, 400);

    const start = performance.now();
    const demoGarment: Garment = {
      id: `g-live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      shopId: currentShop.id,
      shopName: currentShop.name,
      shopArea: currentShop.marketArea.split(',')[0],
      title: `Pure Chanderi Royal Festive Kurta (Live Sync #${Math.floor(100 + Math.random() * 900)})`,
      category: 'Kurtas & Ethnic',
      price: 2899,
      originalPrice: 4500,
      fabric: 'Handwoven Chanderi Cotton Silk',
      colors: ['#047857', '#B45309', '#800020'],
      sizes: ['M', 'L', 'XL'],
      images: ['https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80'],
      model3dType: 'kurta',
      description: `Instant digitized piece from ${currentShop.name}. Freshly uploaded directly from shop rack.`,
      rating: 5.0,
      inStock: true,
      trialAvailable: true,
      unitsSold: 18,
      totalSalesGenerated: 52182,
      isNewUpload: true,
      fabricDetails: {
        weave: 'Authentic Chanderi Handloom',
        care: 'Gentle Handwash',
        feel: 'Featherlight & Royal'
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

  // Submit New Garment Form
  const handleCreateGarment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || uploadLockRef.current) return;
    uploadLockRef.current = true;
    setTimeout(() => {
      uploadLockRef.current = false;
    }, 400);

    const parsedSizes = sizes.split(',').map((s) => s.trim()).filter(Boolean);
    const parsedColors = colors.split(',').map((c) => c.trim()).filter(Boolean);

    const start = performance.now();
    const newGarment: Garment = {
      id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      shopId: currentShop.id,
      shopName: currentShop.name,
      shopArea: currentShop.marketArea.split(',')[0],
      title: trimmedTitle,
      category: category,
      price: Number(price),
      originalPrice: Number(originalPrice) || Number(price) * 1.5,
      fabric: fabric,
      colors: parsedColors.length > 0 ? parsedColors : ['#800020'],
      sizes: parsedSizes.length > 0 ? parsedSizes : ['Free Size'],
      images: [uploadedImage],
      model3dType: category === 'Sarees' ? 'saree' : category === 'Suits & Blazers' ? 'suit' : 'kurta',
      description: `Authentic piece from ${currentShop.name}. Inspected & guaranteed by ${currentShop.ownerName}.`,
      rating: 5.0,
      inStock: true,
      trialAvailable: true,
      unitsSold: 0,
      totalSalesGenerated: 0,
      isNewUpload: true,
      fabricDetails: {
        weave: fabric,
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
    setActiveTab('inventory');
  };

  return (
    <div className="space-y-5 sm:space-y-6 pb-24 md:pb-12 animate-fade-in font-sans">
      
      {/* ======================================================== */}
      {/* 1. TOP BOUTIQUE CONTROL BAR WITH AUTHENTIC SHOP LOGO     */}
      {/* ======================================================== */}
      <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-2xl border border-stone-200/80 dark:border-stone-800/70 px-4 py-2.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs transition-colors duration-200">
        
        {/* Left: Dukaan Identity with Real Shop Avatar Logo */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-amber-500/40 flex-shrink-0 bg-stone-100 dark:bg-stone-800">
              <img
                src={currentShop.avatarImage}
                alt={currentShop.name}
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-[#FCF9F4] dark:ring-[#25211E]" />
            </div>
            <div>
              <span className="font-bold font-serif text-stone-900 dark:text-stone-100 text-xs sm:text-sm block leading-tight">
                {currentShop.name}
              </span>
              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1">
                <span>Verified Local Dukaan</span> • <span>Est. {currentShop.estSince}</span>
              </span>
            </div>
          </div>

          <span className="text-stone-300 dark:text-stone-700 hidden sm:inline">•</span>
          <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1">
            <MapPin size={12} className="text-stone-400" />
            <span>{currentShop.address}</span>
          </span>
          <span className="text-stone-300 dark:text-stone-700 hidden sm:inline">•</span>
          
          {/* Status Tag */}
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/50 font-medium text-[11px]">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Storefront Open • ₹0 Doorstep Trial</span>
          </span>
        </div>

        {/* Right: Dynamic SLA & Sync Badge */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-stone-900 text-stone-700 dark:text-stone-300 border border-stone-200/80 dark:border-stone-800 font-medium text-[11px]">
            <Truck size={12} className="text-amber-700 dark:text-amber-400" />
            <span>Same-Day Doorstep Trials (8–10 km)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50/70 dark:bg-stone-900 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-stone-800 font-medium text-[11px]">
            <Sparkles size={12} className="text-amber-700 dark:text-amber-400" />
            <span>Instant Catalog Sync</span>
          </span>
        </div>

      </div>

      {/* ======================================================== */}
      {/* 2. COMPACT DISMISSABLE SETTLEMENT ALERT                  */}
      {/* ======================================================== */}
      {latestSettlementEvent && showSettlementAlert && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] text-stone-800 dark:text-stone-200 rounded-2xl px-4 py-2.5 shadow-xs flex items-center justify-between gap-3 text-xs border border-stone-200/90 dark:border-stone-700/70 animate-fade-in">
          <div className="flex items-center gap-2.5 truncate">
            <Crown size={15} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span className="truncate">
              <strong className="text-stone-900 dark:text-stone-100">Doorstep Sale Settled:</strong> Order #{latestSettlementEvent.orderId} • Net Payout: <strong className="text-emerald-700 dark:text-emerald-400">₹{Math.round(latestSettlementEvent.totalAmount * 0.945).toLocaleString('en-IN')}</strong> credited to your shop account.
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-[10px] text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50 font-semibold">
              94.5% Direct Payout
            </span>
            <button onClick={() => setShowSettlementAlert(false)} className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 px-1">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Instant Sync Toast */}
      {showSuccessToast && (
        <div className="fixed top-20 right-6 z-50 bg-[#FCF9F4] dark:bg-[#25211E] border border-emerald-500/60 text-stone-900 dark:text-stone-100 px-5 py-3 rounded-2xl shadow-lg flex items-center gap-3 animate-fade-in">
          <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-stone-50 flex-shrink-0">
            <CheckCircle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <span>Added to Live Catalog</span>
              {lastSyncDuration && (
                <span className="bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.2 rounded text-[10px] text-emerald-700 dark:text-emerald-300">
                  Synced
                </span>
              )}
            </div>
            <div className="text-[11px] text-stone-600 dark:text-stone-300">
              Shoppers nearby can see this outfit right away.
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. HERO SHOWCASE BANNER                                  */}
      {/* ======================================================== */}
      <div className="bg-gradient-to-r from-[#28221D] to-[#211C18] rounded-3xl p-6 sm:p-8 text-stone-100 border border-stone-700/60 shadow-sm relative overflow-hidden">
        
        {/* Subtle decorative royal crest watermark */}
        <Crown className="w-44 h-44 text-amber-400/[0.04] absolute -bottom-10 -right-10 pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-200">
                <Crown size={14} />
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-200 border border-amber-400/25 font-serif">
                Merchant Sales &amp; Catalog
              </span>
              <span className="text-xs text-stone-400 font-serif">Owner: {currentShop.ownerName}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold font-serif tracking-tight text-stone-100 leading-tight">
              Dukaan Sales &amp; Samaan Tracker
            </h1>

            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              See which outfits are selling, how much revenue comes from home trials, and your direct bank payouts (94.5% kept per order).
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 flex-shrink-0">
            <button
              onClick={() => setActiveTab('sales_tracker')}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-stone-50 font-semibold text-xs shadow-xs transition flex items-center justify-center gap-2"
            >
              <TrendingUp size={14} />
              <span>Samaan Bika &amp; Sales Tracker</span>
            </button>
            <button
              onClick={handleQuickUploadTest}
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-stone-100 font-semibold text-xs border border-white/15 transition flex items-center justify-center gap-2"
            >
              <Sparkles size={14} className="text-amber-300" />
              <span>Quick Demo Upload</span>
            </button>
          </div>
        </div>

      </div>

      {/* ======================================================== */}
      {/* 4. UNIFIED 4-METRIC KPI GRID                             */}
      {/* ======================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Metric 1: Total Pieces Sold */}
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800/70 shadow-xs transition flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Kul Samaan Bika (Units Sold)
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-stone-800 text-amber-700 dark:text-amber-300 flex items-center justify-center border border-amber-200/70 dark:border-stone-700">
              <ShoppingBag size={15} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
              {totalUnitsSold} Pieces
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
              <span>{shopGarments.length} Active Product Lines</span>
            </div>
          </div>
        </div>

        {/* Metric 2: Total Sales Generated */}
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800/70 shadow-xs transition flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Gross Sales Revenue
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center border border-emerald-200/70 dark:border-emerald-800/50">
              <DollarSign size={15} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
              ₹{totalSalesRevenue.toLocaleString('en-IN')}
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              <span>+38% from Doorstep Trials</span>
            </div>
          </div>
        </div>

        {/* Metric 3: Net Bank Payout (94.5%) */}
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800/70 shadow-xs transition flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Net Dukaan Payout (94.5%)
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 flex items-center justify-center border border-sky-200/70 dark:border-sky-800/50">
              <Crown size={15} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
              ₹{totalNetPayout.toLocaleString('en-IN')}
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] font-medium text-sky-700 dark:text-sky-300">
              <span>Direct UPI / Bank (5.5% platform fee)</span>
            </div>
          </div>
        </div>

        {/* Metric 4: Active Home Trials */}
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800/70 shadow-xs transition flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Home Trials in Transit
            </span>
            <div className="w-8 h-8 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center border border-stone-200 dark:border-stone-700">
              <Bike size={15} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
              {activeOrders.length} Order Active
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] font-medium text-stone-600 dark:text-stone-400">
              <span>Rider Vikram Yadav assigned</span>
            </div>
          </div>
        </div>

      </div>

      {/* ======================================================== */}
      {/* 5. UNIFIED STORE NAVIGATION TABS                         */}
      {/* ======================================================== */}
      <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800/70 pb-2.5 gap-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold overflow-x-auto no-scrollbar flex-nowrap w-full md:w-auto pb-0.5">
          
          {/* PRIMARY TAB: Samaan Bika & Sales Tracker */}
          <button
            onClick={() => setActiveTab('sales_tracker')}
            className={`px-3.5 sm:px-4 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
              activeTab === 'sales_tracker'
                ? 'bg-stone-900 dark:bg-amber-600 text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800'
            }`}
          >
            <TrendingUp size={14} className={activeTab === 'sales_tracker' ? 'text-amber-200 dark:text-stone-100' : 'text-amber-700 dark:text-amber-400'} />
            <span>Samaan Bika &amp; Sales</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
              activeTab === 'sales_tracker'
                ? 'bg-stone-50/20 text-stone-50'
                : 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
            }`}>
              Primary
            </span>
          </button>

          {/* TAB 2: Live Doorstep Trial Orders Queue */}
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
              activeTab === 'orders'
                ? 'bg-stone-900 dark:bg-amber-600 text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800'
            }`}
          >
            <Package size={14} />
            <span>Trial Orders ({activeOrders.length})</span>
          </button>

          {/* TAB 3: Dukaan Catalog & Stock */}
          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
              activeTab === 'inventory'
                ? 'bg-stone-900 dark:bg-amber-600 text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800'
            }`}
          >
            <Store size={14} />
            <span>Catalog ({shopGarments.length})</span>
          </button>

          {/* TAB 4: Upload Clothes & Live Sync */}
          <button
            onClick={() => setActiveTab('upload')}
            className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
              activeTab === 'upload'
                ? 'bg-stone-900 dark:bg-amber-600 text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800'
            }`}
          >
            <PlusCircle size={14} />
            <span>Upload &amp; Live Sync</span>
          </button>

          {/* TAB 5: Growth & Insights */}
          <button
            onClick={() => setActiveTab('benefits')}
            className={`px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
              activeTab === 'benefits'
                ? 'bg-stone-900 dark:bg-amber-600 text-stone-50 shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800'
            }`}
          >
            <BarChart3 size={14} />
            <span>Growth Insights</span>
          </button>

        </div>

        {/* Quick Add Button (Desktop) */}
        <button
          onClick={() => setActiveTab('upload')}
          className="hidden md:flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-stone-50 text-xs font-semibold shadow-xs transition active:scale-95 whitespace-nowrap flex-shrink-0"
        >
          <Camera size={14} />
          <span>Upload New Piece</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: SAMAAN BIKA & SALES TRACKER (THE CORE DELIVERABLE) */}
      {/* ======================================================== */}
      {activeTab === 'sales_tracker' && (
        <div className="space-y-6 animate-fade-in">
          
          {/* Header & Filter Controls */}
          <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-2xl border border-stone-200/80 dark:border-stone-800/70 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 font-serif flex items-center gap-1">
                  <Flame size={14} className="text-amber-600 dark:text-amber-400" /> Itemized Sales Ledger
                </span>
              </div>
              <h3 className="text-lg font-bold font-serif text-stone-950 dark:text-stone-100 mt-0.5">
                Kaun Sa Samaan Kitna Bika & Kitni Sales Aayi
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Detailed real-time breakdown of each garment sold from {currentShop.name}, units bought by customers, and net revenue.
              </p>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
              <div className="relative w-full sm:w-60">
                <Search size={13} className="text-stone-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by fabric or title..."
                  className="w-full pl-8 pr-3 py-2 sm:py-1.5 text-sm sm:text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-900 p-1 rounded-xl border border-stone-200 dark:border-stone-800 text-xs overflow-x-auto no-scrollbar">
                <span className="text-stone-500 dark:text-stone-400 text-[11px] px-1.5 font-bold whitespace-nowrap">Sort:</span>
                <button
                  onClick={() => setSortBy('revenue')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition text-[11px] whitespace-nowrap ${
                    sortBy === 'revenue' ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-amber-300 shadow-xs' : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  Sales Revenue (₹)
                </button>
                <button
                  onClick={() => setSortBy('units')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition text-[11px] whitespace-nowrap ${
                    sortBy === 'units' ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-amber-300 shadow-xs' : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  Units Bika
                </button>
                <button
                  onClick={() => setSortBy('price')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition text-[11px] whitespace-nowrap ${
                    sortBy === 'price' ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-amber-300 shadow-xs' : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  Unit Price
                </button>
              </div>
            </div>
          </div>

          {/* ITEM-BY-ITEM DETAILED SALES CARDS */}
          <div className="space-y-4">
            {sortedShopGarments.map((garment, idx) => {
              const netPayout = Math.round((garment.totalSalesGenerated || 0) * 0.945);
              const keepRate = 82 + (idx % 3) * 4; // realistic keep rate (82%, 86%, 90%)

              return (
                <div
                  key={garment.id}
                  className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-3xl border border-stone-200/80 dark:border-stone-800/70 p-5 shadow-xs transition flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  {/* Left: Garment Image + Basic Info */}
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="relative w-24 h-32 rounded-2xl overflow-hidden bg-stone-100 dark:bg-stone-800 flex-shrink-0 shadow-sm border border-stone-200 dark:border-stone-700">
                      <img
                        src={garment.images[0]}
                        alt={garment.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-stone-950/85 text-amber-300 text-[9px] font-black font-serif border border-amber-400/40">
                        Rank #{idx + 1}
                      </div>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                          {garment.category}
                        </span>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                          Weave: <strong className="text-stone-800 dark:text-stone-200">{garment.fabric}</strong>
                        </span>
                      </div>

                      <h4 className="text-base font-bold font-serif text-stone-950 dark:text-stone-100 truncate max-w-md">
                        {garment.title}
                      </h4>

                      <div className="flex items-baseline gap-2">
                        <span className="font-bold text-base text-stone-900 dark:text-stone-100 font-serif">
                          ₹{garment.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs line-through text-stone-400 dark:text-stone-500">
                          ₹{garment.originalPrice.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                          In Stock ({garment.sizes.join(', ')})
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400 pt-0.5">
                        <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
                          <CheckCircle size={13} />
                          <span>{keepRate}% Doorstep Keep Rate</span>
                        </span>
                        <span className="text-stone-300 dark:text-stone-700">•</span>
                        <span>Rating: ★ {garment.rating}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: EXPLICIT METRICS - BIKA HUA SAMAAN & SALES AAYI */}
                  <div className="grid grid-cols-3 sm:flex items-center gap-2 sm:gap-4 border-t md:border-t-0 pt-4 md:pt-0 border-stone-100 dark:border-stone-800">
                    
                    {/* Stat A: Kitna Samaan Bika */}
                    <div className="bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/60 p-2.5 sm:p-3.5 rounded-2xl sm:min-w-[130px] text-center">
                      <span className="text-[9px] sm:text-[10px] uppercase font-bold text-amber-900 dark:text-amber-300 block tracking-wider">
                        Samaan Bika
                      </span>
                      <div className="text-sm sm:text-xl font-black font-serif text-amber-950 dark:text-amber-200 mt-0.5 flex items-center justify-center gap-1">
                        <Flame size={14} className="text-amber-600 fill-amber-500 hidden sm:inline" />
                        <span>{garment.unitsSold || 0} Pcs</span>
                      </div>
                      <span className="text-[9px] sm:text-[10px] text-amber-800 dark:text-amber-400 font-medium block mt-0.5">
                        Units Sold
                      </span>
                    </div>

                    {/* Stat B: Is Product Ki Sales */}
                    <div className="bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-300/80 dark:border-emerald-800/60 p-2.5 sm:p-3.5 rounded-2xl sm:min-w-[140px] text-center">
                      <span className="text-[9px] sm:text-[10px] uppercase font-bold text-emerald-900 dark:text-emerald-300 block tracking-wider">
                        Sales Aayi
                      </span>
                      <div className="text-sm sm:text-xl font-black font-serif text-emerald-950 dark:text-emerald-200 mt-0.5">
                        ₹{(garment.totalSalesGenerated || 0).toLocaleString('en-IN')}
                      </div>
                      <span className="text-[9px] sm:text-[10px] text-emerald-700 dark:text-emerald-400 font-bold block mt-0.5">
                        Gross Revenue
                      </span>
                    </div>

                    {/* Stat C: Net Dukaan Payout */}
                    <div className="bg-stone-900 dark:bg-stone-950 text-white p-2.5 sm:p-3.5 rounded-2xl sm:min-w-[140px] text-center border border-transparent dark:border-stone-800">
                      <span className="text-[9px] sm:text-[10px] uppercase font-bold text-amber-400 block tracking-wider">
                        Net Payout
                      </span>
                      <div className="text-sm sm:text-xl font-black font-serif text-white mt-0.5">
                        ₹{netPayout.toLocaleString('en-IN')}
                      </div>
                      <span className="text-[9px] sm:text-[10px] text-stone-400 font-medium block mt-0.5">
                        94.5% Direct
                      </span>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>

          {/* RECENT SETTLED DOORSTEP INVOICES FEED */}
          <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-3xl border border-stone-200/80 dark:border-stone-800/70 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 font-serif">
                  <Receipt size={14} /> Doorstep Settlement Ledger
                </div>
                <h3 className="text-base font-bold font-serif text-stone-950 dark:text-stone-100 mt-0.5">
                  Recent Settled Orders by Local Customers
                </h3>
              </div>
              <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                Live Multi-Shop Doorstep Trial Sync
              </span>
            </div>

            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-stone-900 dark:text-stone-100">Order #RVT-89241</span>
                    <span className="px-2 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                      ✓ Kept & Paid
                    </span>
                    <span className="text-stone-400 text-[11px]">Today, 4:15 PM</span>
                  </div>
                  <p className="text-stone-600 dark:text-stone-400">
                    Customer: <strong className="text-stone-900 dark:text-stone-200">Aarav Sharma & Family</strong> • Lajpat Nagar III
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Kept: <strong className="text-stone-800 dark:text-stone-200">Banarasi Katan Silk Saree with Zari Border</strong> (Free Size)
                  </p>
                </div>
                <div className="text-right sm:text-right">
                  <div className="text-sm font-black font-serif text-emerald-700 dark:text-emerald-400">
                    +₹3,307 Payout Credited
                  </div>
                  <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
                    Customer Paid ₹3,499 (94.5% Direct • 5.5% Cut)
                  </span>
                </div>
              </div>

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
                    Kept: <strong className="text-stone-800 dark:text-stone-200">Tussar Silk Kurti with Kantha Hand-Stitch</strong> (Size L)
                  </p>
                </div>
                <div className="text-right sm:text-right">
                  <div className="text-sm font-black font-serif text-emerald-700 dark:text-emerald-400">
                    +₹1,606 Payout Credited
                  </div>
                  <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
                    Customer Paid ₹1,699 via UPI (94.5% Direct)
                  </span>
                </div>
              </div>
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
              Local customers requesting clothes for doorstep trial. Hand over packed clothes to the arriving Rivaat rider.
            </p>
          </div>

          <div className="space-y-3">
            {activeOrders.map((order) => (
              <div
                key={order.id}
                className="p-5 rounded-3xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800/70 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-stone-800 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-stone-700">
                      Order #{order.id}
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
                    Handed to Rider (In Trial)
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: DUKAAN CATALOG & STOCK                            */}
      {/* ======================================================== */}
      {activeTab === 'inventory' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
                {currentShop.name} Catalog ({shopGarments.length} Outfits)
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                All garments live in local neighborhood catalog and available for Same-Day home trial (within 8-10 km radius).
              </p>
            </div>
            <button
              onClick={() => setActiveTab('upload')}
              className="px-4 py-2 rounded-xl bg-amber-600 text-white font-bold text-xs flex items-center gap-1.5 hover:bg-amber-700 shadow-sm"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add More Clothes
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shopGarments.map((garment) => (
              <div
                key={garment.id}
                className="p-4 rounded-2xl bg-[#FCF9F4] dark:bg-[#25211E] border border-stone-200/80 dark:border-stone-800/70 shadow-xs transition flex gap-3.5 items-center"
              >
                <img
                  src={garment.images[0]}
                  alt={garment.title}
                  className="w-20 h-24 object-cover rounded-xl border border-stone-200 dark:border-stone-700"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded">
                      Live in Catalog ✓
                    </span>
                    <span className="text-[10px] text-stone-400">{garment.category}</span>
                  </div>
                  <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate mt-1 font-serif">{garment.title}</h4>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">{garment.fabric}</p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      ₹{garment.price.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-stone-900 px-1.5 py-0.2 rounded">
                      {garment.unitsSold} bika
                    </span>
                  </div>
                  <div className="flex gap-1 mt-1 text-[10px] text-stone-400">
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
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-3xl border border-stone-200 dark:border-stone-800 p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100/80 dark:bg-stone-800 text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Camera className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                Rack Photos &amp; Neighborhood Sync
              </span>
            </div>
            <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 mt-1">
              Add New Garment to Shop Catalog
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Snap clear photos directly from your shop rack or mannequin — shoppers nearby can request it right away.
            </p>
          </div>

          {/* Instant Sync Callout & Demo Piece Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-100/80 dark:bg-stone-900/70 p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800">
            <div>
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Instant Neighborhood Sync Ready</span>
              </div>
              <p className="text-[11px] text-stone-600 dark:text-stone-400 mt-0.5">
                New clothes appear directly on customer phones with no page reload required.
              </p>
            </div>
            <button
              type="button"
              onClick={handleQuickUploadTest}
              className="px-4 py-2.5 bg-stone-900 dark:bg-amber-600 hover:bg-amber-700 text-stone-50 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-xs whitespace-nowrap self-start sm:self-auto active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-200 dark:text-stone-100" />
              <span>Quick Demo Upload</span>
            </button>
          </div>

          <form onSubmit={handleCreateGarment} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Left Column: Photo Upload */}
              <div className="space-y-4">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                  Garment Photos (Rack / Mannequin)
                </label>
                
                <div className="border-2 border-dashed border-stone-300 dark:border-stone-700 rounded-2xl p-6 text-center hover:border-amber-500 transition relative bg-stone-50 dark:bg-stone-900 flex flex-col items-center justify-center min-h-[220px]">
                  {uploadedImage ? (
                    <div className="relative w-full h-48 rounded-xl overflow-hidden shadow-sm">
                      <img
                        src={uploadedImage}
                        alt="Garment Preview"
                        className="w-full h-full object-cover"
                      />
                      <label className="absolute bottom-2 right-2 bg-black/70 hover:bg-black text-white text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer flex items-center gap-1">
                        <Camera className="w-3 h-3" /> Change Photo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUploadSim}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">Click to upload photos</p>
                      <p className="text-[11px] text-stone-400 mt-1">Take photo directly from your shop rack</p>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUploadSim}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>
                  )}
                </div>

                {/* Fabric Guarantee & Instant Doorstep Trial Ready Badge */}
                <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-stone-900 dark:text-stone-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-amber-600 fill-amber-200 dark:fill-amber-900/60" /> 100% Genuine Fabric Verified
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-emerald-600" /> Ready for Home Trial
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                    Uploaded photos will be used for customer fabric zoom inspection and Same-Day doorstep trial delivery (within 8-10 km radius).
                  </p>
                </div>
              </div>

              {/* Right Column: Garment Details */}
              <div className="space-y-4 text-xs">
                <div>
                  <label className="text-stone-700 dark:text-stone-300 font-bold block mb-1">Garment Title / Description</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Pure Zari Banarasi Silk Saree"
                    className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-700 dark:text-stone-300 font-bold block mb-1">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as Garment['category'])}
                      className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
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
                    <label className="text-stone-700 dark:text-stone-300 font-bold block mb-1">Fabric Type</label>
                    <input
                      type="text"
                      value={fabric}
                      onChange={(e) => setFabric(e.target.value)}
                      placeholder="e.g. Mulberry Silk, Cotton"
                      className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-700 dark:text-stone-300 font-bold block mb-1">Selling Price (₹)</label>
                    <input
                      type="number"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-stone-700 dark:text-stone-300 font-bold block mb-1">Original Tag Price (₹)</label>
                    <input
                      type="number"
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-stone-700 dark:text-stone-300 font-bold block mb-1">Available Sizes (comma separated)</label>
                  <input
                    type="text"
                    value={sizes}
                    onChange={(e) => setSizes(e.target.value)}
                    placeholder="S, M, L, XL or Free Size"
                    className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="text-stone-700 dark:text-stone-300 font-bold block mb-1">Hex Colors / Variations</label>
                  <input
                    type="text"
                    value={colors}
                    onChange={(e) => setColors(e.target.value)}
                    placeholder="#800020, #047857"
                    className="w-full p-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('inventory')}
                className="px-5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 font-bold text-xs hover:bg-stone-50 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md shadow-amber-600/30 flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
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
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-900 dark:text-stone-100">
              Local Clothing Shops Sales &amp; Growth Index
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Verified merchant metrics showing how local clothing boutiques grow on Rivaat (5.5% commission • 94.5% kept).
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-4 sm:p-5 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">Total Sales via Rivaat</span>
              <div className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 font-serif">
                ₹{TOTAL_LOCAL_ECONOMY_STATS.totalSalesGenerated.toLocaleString('en-IN')}
              </div>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <TrendingUp size={13} /> +{TOTAL_LOCAL_ECONOMY_STATS.averageGrowthPct}% Surge
              </p>
            </div>

            <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-4 sm:p-5 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">Dead-Stock Reduced</span>
              <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-serif">
                {TOTAL_LOCAL_ECONOMY_STATS.averageDeadStockReduction}%
              </div>
            </div>

            <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-4 sm:p-5 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">Craft Families</span>
              <div className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 font-serif">
                {TOTAL_LOCAL_ECONOMY_STATS.totalArtisansSupported} Families
              </div>
            </div>

            <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-4 sm:p-5 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">Repeat Trial Rate</span>
              <div className="text-xl sm:text-2xl font-bold text-amber-700 dark:text-amber-300 font-serif">
                {TOTAL_LOCAL_ECONOMY_STATS.customerRetentionPct}%
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#28221D] to-[#211C18] text-stone-100 space-y-4 border border-stone-700/60">
            <div className="flex items-center gap-2 text-amber-300 font-semibold text-xs font-serif">
              <Sparkles className="w-4 h-4" /> Why Local Boutiques Grow with Rivaat
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif leading-snug">
              Built Around Real Neighborhood Shopping
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-stone-300 pt-2">
              <div className="bg-white/5 p-5 rounded-2xl border border-white/10">
                <span className="font-bold text-amber-200 block mb-1.5 font-serif text-sm">1. Zero Damage, Zero Return Cost</span>
                In normal e-commerce, returns take 7 days and clothes get rumpled in boxes. On Rivaat, the rider waits briefly at the door and brings unsold pieces right back.
              </div>
              <div className="bg-white/5 p-5 rounded-2xl border border-white/10">
                <span className="font-bold text-amber-200 block mb-1.5 font-serif text-sm">2. Family Approval at Home</span>
                Shoppers hesitate to buy silk sarees or wedding wear without showing family elders. Home trial lets the whole family feel the weave before buying.
              </div>
              <div className="bg-white/5 p-5 rounded-2xl border border-white/10">
                <span className="font-bold text-amber-200 block mb-1.5 font-serif text-sm">3. Phone Photo to Live Catalog</span>
                No studio setup required — just click a photo from your rack and nearby customers can book it for trial right away.
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
