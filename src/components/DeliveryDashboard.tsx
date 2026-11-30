import React, { useState, useMemo } from 'react';
import { TrialOrder, TrialItem, UserProfile } from '../types';
import { CustomerBillModal } from './CustomerBillModal';
import { buildSettlementEventFromItems } from '../utils/settlementBill';
import { sanitizePhoneTelHref } from '../utils/security';
import { useLanguage } from '../i18n/LanguageContext';
import confetti from 'canvas-confetti';
import {
  Bike,
  MapPin,
  Phone,
  Store,
  CheckCircle,
  Clock,
  QrCode,
  Banknote,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  ChevronRight,
  Package,
  AlertCircle,
  CreditCard,
  Printer,
  Receipt,
  FileText,
  Check,
  Wifi,
  Tag,
  ArrowRight,
  Truck,
  Crown,
  ShoppingBag,
  DollarSign
} from 'lucide-react';

interface DeliveryDashboardProps {
  order: TrialOrder;
  onUpdateOrderDecision: (
    orderId: string,
    keptItems: TrialItem[],
    returnedItems: TrialItem[],
    totalAmount: number,
    shopSettlements?: any[]
  ) => void;
  currentUser?: UserProfile | null;
  deliveryStep?: 'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop' | 'completed';
  onStepChange?: (step: 'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop' | 'completed') => void;
  voiceSignal?: {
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
  } | null;
}

export const DeliveryDashboard: React.FC<DeliveryDashboardProps> = ({
  order,
  onUpdateOrderDecision,
  currentUser,
  deliveryStep: controlledStep,
  onStepChange,
  voiceSignal,
}) => {
  const { t } = useLanguage();
  // Step in delivery: 'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop' | 'completed'
  const [internalStep, setInternalStep] = useState<'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop' | 'completed'>(
    order.riderPickupConfirmed ? 'doorstep_decision' : 'pickup'
  );
  const deliveryStep = controlledStep ?? internalStep;
  const setDeliveryStep = (step: 'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop' | 'completed') => {
    setInternalStep(step);
    onStepChange?.(step);
  };

  // Checked items picked from shop
  const [pickedItemIds, setPickedItemIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    order.items.forEach((item) => {
      init[item.id] = true;
    });
    return init;
  });

  // Doorstep decisions by rider: 'keep' | 'return' (all items start as kept until changed)
  const [doorstepDecisions, setDoorstepDecisions] = useState<Record<string, 'keep' | 'return'>>(() => {
    const init: Record<string, 'keep' | 'return'> = {};
    order.items.forEach((item) => {
      init[item.id] = item.trialDecision === 'return' ? 'return' : 'keep';
    });
    return init;
  });

  React.useEffect(() => {
    setDoorstepDecisions((prev) => {
      const next: Record<string, 'keep' | 'return'> = {};
      order.items.forEach((item) => {
        next[item.id] = prev[item.id] ?? (item.trialDecision === 'return' ? 'return' : 'keep');
      });
      return next;
    });
  }, [order.id, order.items]);

  // Payment State: 'cash' (Main) | 'pos_machine' | 'upi' | 'card_web'
  const [paymentMode, setPaymentMode] = useState<'cash' | 'pos_machine' | 'upi' | 'card_web'>('cash');
  const [paymentReceived, setPaymentReceived] = useState<boolean>(false);
  const [showThermalReceipt, setShowThermalReceipt] = useState<boolean>(true);
  const [isBillModalOpen, setIsBillModalOpen] = useState<boolean>(false);
  const [billAutoPrint, setBillAutoPrint] = useState<boolean>(false);

  const lastHandledVoiceNonce = React.useRef<number>(0);
  React.useEffect(() => {
    if (!voiceSignal || voiceSignal.nonce === lastHandledVoiceNonce.current) return;
    lastHandledVoiceNonce.current = voiceSignal.nonce;
    if (voiceSignal.type === 'payment_mode' && voiceSignal.value) {
      setPaymentMode(voiceSignal.value as 'cash' | 'pos_machine' | 'upi' | 'card_web');
      setDeliveryStep('doorstep_decision');
    } else if (voiceSignal.type === 'show_receipt') {
      setShowThermalReceipt(true);
      setDeliveryStep('doorstep_decision');
    } else if (voiceSignal.type === 'hide_receipt') {
      setShowThermalReceipt(false);
    } else if (voiceSignal.type === 'print_bill') {
      if (deliveryStep === 'doorstep_decision') {
        if (!showThermalReceipt) {
          setShowThermalReceipt(true);
          window.requestAnimationFrame(() => window.setTimeout(() => window.print(), 60));
        } else {
          window.print();
        }
      } else {
        setBillAutoPrint(true);
        setIsBillModalOpen(true);
      }
    } else if (voiceSignal.type === 'set_decision' && voiceSignal.decision) {
      if (voiceSignal.applyAll) {
        setDoorstepDecisions((prev) => {
          const next = { ...prev };
          order.items.forEach((item) => {
            if (pickedItemIds[item.id]) {
              next[item.id] = voiceSignal.decision!;
            }
          });
          return next;
        });
      } else if (voiceSignal.garmentId) {
        setItemDecision(voiceSignal.garmentId, voiceSignal.decision);
      }
      setDeliveryStep('doorstep_decision');
    } else if (voiceSignal.type === 'confirm_payment') {
      setPaymentReceived(Boolean(voiceSignal.received ?? true));
      setDeliveryStep('doorstep_decision');
    } else if (voiceSignal.type === 'advance_step') {
      if (deliveryStep === 'pickup') setDeliveryStep('transit');
      else if (deliveryStep === 'transit') setDeliveryStep('doorstep_decision');
      else if (deliveryStep === 'doorstep_decision') handleFinishDoorstepCollection();
      else if (deliveryStep === 'return_to_shop') handleCompleteReturnToShop();
    } else if (voiceSignal.type === 'reset') {
      setDeliveryStep('pickup');
      setIsBillModalOpen(false);
      setBillAutoPrint(false);
    }
  });

  // Compute all scheduled shops in original order (for Step 1 pickup itinerary)
  const shopsInOrder = useMemo(() => {
    const map: Record<string, { shopId: string; shopName: string; shopArea: string; items: TrialItem[] }> = {};
    order.items.forEach((item) => {
      const sId = item.shopId || 'shop-default';
      if (!map[sId]) {
        map[sId] = {
          shopId: sId,
          shopName: item.shopName || 'Local Partner Store',
          shopArea: item.shopArea || 'Delhi NCR',
          items: [],
        };
      }
      map[sId].items.push(item);
    });
    return Object.values(map);
  }, [order.items]);

  // Only items that the rider ACTUALLY picked up from shops in Step 1
  const actuallyPickedItems = useMemo(() => {
    return order.items.filter((item) => !!pickedItemIds[item.id]);
  }, [order.items, pickedItemIds]);

  // Items that were NOT picked up (remained at shop)
  const unpickedItems = useMemo(() => {
    return order.items.filter((item) => !pickedItemIds[item.id]);
  }, [order.items, pickedItemIds]);

  // Multi-shop groups containing ONLY actually picked items (for Step 3 Doorstep & Step 4 Returns)
  const shopsInPickedOrder = useMemo(() => {
    const map: Record<string, { shopId: string; shopName: string; shopArea: string; items: TrialItem[] }> = {};
    actuallyPickedItems.forEach((item) => {
      const sId = item.shopId || 'shop-default';
      if (!map[sId]) {
        map[sId] = {
          shopId: sId,
          shopName: item.shopName || 'Local Partner Store',
          shopArea: item.shopArea || 'Delhi NCR',
          items: [],
        };
      }
      map[sId].items.push(item);
    });
    return Object.values(map);
  }, [actuallyPickedItems]);

  // Compute segregated returns & payouts by shop for ACTUALLY PICKED items only
  const returnsByShop = useMemo(() => {
    const map: Record<
      string,
      {
        shopId: string;
        shopName: string;
        shopArea: string;
        returnedItems: TrialItem[];
        keptItems: TrialItem[];
        shopSubtotal: number;
        payoutDue: number;
      }
    > = {};

    actuallyPickedItems.forEach((item) => {
      const sId = item.shopId || 'shop-default';
      if (!map[sId]) {
        map[sId] = {
          shopId: sId,
          shopName: item.shopName || 'Local Partner Store',
          shopArea: item.shopArea || 'Delhi NCR',
          returnedItems: [],
          keptItems: [],
          shopSubtotal: 0,
          payoutDue: 0,
        };
      }
      if (doorstepDecisions[item.id] === 'return') {
        map[sId].returnedItems.push(item);
      } else {
        map[sId].keptItems.push(item);
        map[sId].shopSubtotal += item.price;
        map[sId].payoutDue += item.price * 0.92; // 92% merchant payout (8% Rivaat commission)
      }
    });
    return Object.values(map);
  }, [actuallyPickedItems, doorstepDecisions]);

  const togglePicked = (id: string) => {
    setPickedItemIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setItemDecision = (id: string, decision: 'keep' | 'return') => {
    setDoorstepDecisions((prev) => ({ ...prev, [id]: decision }));
  };

  // Only actually picked items can be kept or returned by customer
  const keptItems = useMemo(() => {
    return actuallyPickedItems.filter((item) => doorstepDecisions[item.id] === 'keep');
  }, [actuallyPickedItems, doorstepDecisions]);

  const returnedItems = useMemo(() => {
    return actuallyPickedItems.filter((item) => doorstepDecisions[item.id] === 'return');
  }, [actuallyPickedItems, doorstepDecisions]);

  const totalKeptAmount = useMemo(() => {
    return keptItems.reduce((acc, curr) => acc + curr.price, 0);
  }, [keptItems]);

  // Actions
  const handleConfirmPickup = () => {
    setDeliveryStep('transit');
  };

  const handleArrivedAtDoorstep = () => {
    setDeliveryStep('doorstep_decision');
  };

  const handleFinishDoorstepCollection = () => {
    if (keptItems.length > 0 && !paymentReceived) {
      alert('Please confirm payment received before proceeding!');
      return;
    }
    const shopBreakdowns = returnsByShop.map((rb) => ({
      shopId: rb.shopId,
      shopName: rb.shopName,
      shopArea: rb.shopArea,
      keptItems: rb.keptItems,
      returnedItems: rb.returnedItems,
      shopBillAmount: rb.shopSubtotal,
      payoutAmount: Math.round(rb.payoutDue),
    }));

    onUpdateOrderDecision(order.id, keptItems, returnedItems, totalKeptAmount, shopBreakdowns);
    setDeliveryStep('return_to_shop');
  };

  const handleCompleteReturnToShop = () => {
    setDeliveryStep('completed');
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });
  };

  return (
    <div className="space-y-5 sm:space-y-6 pb-24 md:pb-12 animate-fade-in font-sans">
      
      {/* ======================================================== */}
      {/* 1. CLEAN RIDER HEADER                                    */}
      {/* ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-stone-200/80 dark:border-stone-800/80">
        <div className="flex items-start sm:items-center gap-3.5">
          <img
            src={currentUser?.avatar || 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80'}
            alt={currentUser?.name || 'Vikram Yadav'}
            className="w-11 h-11 rounded-xl object-cover border border-stone-200 dark:border-stone-800 flex-shrink-0 bg-stone-100 dark:bg-stone-800"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-medium font-serif text-stone-900 dark:text-stone-100 leading-tight">
                {currentUser?.name || 'Vikram Yadav'}
              </h1>
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                · {t('shiftActive')} ({currentUser?.riderId || 'Partner #104'})
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
              {currentUser?.zone || 'South Delhi Hub'} · POS ready · Float ₹2,500
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-stone-600 dark:text-stone-300 font-medium tabular-nums">
            Order #{order.id} · {order.customerName}
          </span>
          <a
            href={sanitizePhoneTelHref(order.customerPhone)}
            className="px-3.5 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-stone-200 text-stone-50 dark:text-stone-900 font-medium text-xs transition flex items-center gap-1.5"
          >
            <Phone size={13} />
            <span>{t('callCustomer')}</span>
          </a>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. UNIFIED 4-COLUMN SHIFT SUMMARY STRIP                  */}
      {/* ======================================================== */}
      <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-xl border border-stone-200/80 dark:border-stone-800/80 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-stone-200/80 dark:divide-stone-800/80 tabular-nums">
        <div className="p-4 sm:p-5">
          <span className="text-xs text-stone-500 dark:text-stone-400 block">{t('shopsOnRoute')}</span>
          <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            {shopsInOrder.length} {t('localBoutiquesCountLabel')}
          </div>
          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mt-0.5">
            Chandni Chowk, Lajpat &amp; South Ex
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <span className="text-xs text-stone-500 dark:text-stone-400 block">{t('clothesInBag')}</span>
          <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            {actuallyPickedItems.length} of {order.items.length} Picked
          </div>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block mt-0.5">
            {unpickedItems.length > 0 ? `${unpickedItems.length} left safely at shop` : 'All items in bag'}
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <span className="text-xs text-stone-500 dark:text-stone-400 block">{t('doorstepTrialValue')}</span>
          <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            ₹{order.items.reduce((acc, curr) => acc + curr.price, 0).toLocaleString('en-IN')}
          </div>
          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mt-0.5">
            ₹0 advance · Spot billing
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <span className="text-xs text-stone-500 dark:text-stone-400 block">{t('deliveryTarget')}</span>
          <div className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            Same-Day (8–10 km)
          </div>
          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mt-0.5 truncate">
            {order.slot}
          </span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. UNDERLINED STEPPER TABS                               */}
      {/* ======================================================== */}
      <div className="flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800/80 gap-3">
        <div className="flex items-center gap-5 sm:gap-7 text-xs sm:text-sm font-medium overflow-x-auto no-scrollbar flex-nowrap w-full md:w-auto">
          
          <button
            onClick={() => setDeliveryStep('pickup')}
            className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
              deliveryStep === 'pickup'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            1. {t('step1Tab')} ({shopsInOrder.length})
          </button>

          <button
            onClick={() => setDeliveryStep('transit')}
            className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
              deliveryStep === 'transit'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            2. {t('step2Tab')}
          </button>

          <button
            onClick={() => setDeliveryStep('doorstep_decision')}
            className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
              deliveryStep === 'doorstep_decision'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            3. {t('step3Tab')}
          </button>

          <button
            onClick={() => setDeliveryStep('return_to_shop')}
            className={`pb-3 border-b-2 transition whitespace-nowrap flex-shrink-0 ${
              deliveryStep === 'return_to_shop'
                ? 'border-stone-900 dark:border-amber-400 text-stone-900 dark:text-stone-100'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            4. {t('step4Tab')}
          </button>

        </div>

        <span className="text-xs text-stone-500 dark:text-stone-400 font-semibold hidden xl:inline whitespace-nowrap">
          Order #{order.id} • {order.customerName}
        </span>
      </div>

      {/* ======================================================== */}
      {/* STEP 1: MULTI-SHOP PICKUP ITINERARY                      */}
      {/* ======================================================== */}
      {deliveryStep === 'pickup' && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-xs space-y-6 animate-fade-in">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider font-serif">
              <Store className="w-4 h-4" /> Step 1: Multi-Shop Pickup Itinerary
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-950 dark:text-stone-100 mt-1">
              Collect {order.items.length} Clothes across {shopsInOrder.length} Local Shops
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Customer ordered from multiple shops in one trial order. Visit each shop, verify the tagged garments, and pack into the Rivaat bag. If any item is not available, leave it unchecked so it won't be returned later!
            </p>
          </div>

          {/* Shop by Shop Pickup Cards with Real Shop Logos */}
          <div className="space-y-6">
            {shopsInOrder.map((shopGroup, shopIdx) => {
              const allShopItemsPicked = shopGroup.items.every((it) => pickedItemIds[it.id]);
              return (
                <div
                  key={shopGroup.shopId}
                  className="rounded-3xl border border-stone-200 dark:border-stone-800 overflow-hidden bg-stone-50/50 dark:bg-stone-900/40 space-y-4 p-5"
                >
                  {/* Shop Stop Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-3">
                    <div className="flex items-center gap-3">
                      {/* Shop Avatar Logo Thumbnail */}
                      <div className="relative w-9 h-9 rounded-xl overflow-hidden border-2 border-amber-500/80 shadow-xs flex-shrink-0 bg-stone-100 dark:bg-stone-800">
                        <img
                          src={shopGroup.items[0]?.images[0] || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80'}
                          alt={shopGroup.shopName}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-600 text-white font-extrabold flex items-center justify-center text-[9px] border border-white dark:border-stone-900">
                          {shopIdx + 1}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-stone-900 dark:text-stone-100 font-serif">{shopGroup.shopName}</span>
                          <span className="text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800/60">
                            {shopGroup.items.length} Clothes
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-stone-400" /> {shopGroup.shopArea}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href="tel:+919811245890"
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-xs font-bold flex items-center gap-1.5 hover:bg-stone-50 dark:hover:bg-stone-700"
                      >
                        <Phone className="w-3 h-3 text-emerald-600" /> Call Shop
                      </a>
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-xl flex items-center gap-1 ${
                        allShopItemsPicked ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60' : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                      }`}>
                        {allShopItemsPicked ? '✓ Shop Packed' : 'Pending Pickup'}
                      </span>
                    </div>
                  </div>

                  {/* Clothes for this specific shop */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {shopGroup.items.map((item) => {
                      const isChecked = !!pickedItemIds[item.id];
                      return (
                        <div
                          key={item.id}
                          onClick={() => togglePicked(item.id)}
                          className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex gap-3.5 items-center ${
                            isChecked
                              ? 'border-emerald-500 bg-white dark:bg-stone-900 shadow-sm'
                              : 'border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-950/60 opacity-70'
                          }`}
                        >
                          <img
                            src={item.images[0]}
                            alt={item.title}
                            className="w-14 h-18 object-cover rounded-xl shadow-sm border border-stone-200 dark:border-stone-700"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800/60">
                                TAG: {shopGroup.shopName.slice(0, 4).toUpperCase()}-{item.id.slice(-2)}
                              </span>
                            </div>
                            <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate mt-1 font-serif">{item.title}</h4>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400">
                              Size: <strong>{item.selectedSize}</strong> • ₹{item.price.toLocaleString('en-IN')}
                            </p>
                            {!isChecked && (
                              <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400 block mt-0.5">
                                Left at shop (Will NOT be brought to customer)
                              </span>
                            )}
                          </div>
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 border ${
                            isChecked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900'
                          }`}>
                            {isChecked && <CheckCircle className="w-4 h-4" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Total <strong className="text-stone-900 dark:text-stone-100 font-extrabold">{actuallyPickedItems.length}</strong> of {order.items.length} clothes collected across {shopsInPickedOrder.length} shops.
              {unpickedItems.length > 0 && (
                <span className="text-amber-800 dark:text-amber-300 font-semibold ml-1.5 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800 inline-block">
                  ⚠️ {unpickedItems.length} uncollected items stay at store
                </span>
              )}
            </span>
            <button
              onClick={handleConfirmPickup}
              disabled={actuallyPickedItems.length === 0}
              className={`px-6 py-3.5 sm:py-3 rounded-2xl font-semibold text-xs shadow-sm flex items-center justify-center gap-2 transition ${
                actuallyPickedItems.length > 0
                  ? 'bg-amber-600 hover:bg-amber-700 text-stone-50'
                  : 'bg-stone-300 dark:bg-stone-800 text-stone-500 cursor-not-allowed'
              }`}
            >
              <span>
                {actuallyPickedItems.length > 0
                  ? `Confirm ${actuallyPickedItems.length} Picked Clothes & Ride`
                  : 'Select At Least 1 Item'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* STEP 2: TRANSIT TO CUSTOMER                              */}
      {/* ======================================================== */}
      {deliveryStep === 'transit' && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-xs space-y-6 animate-fade-in text-center max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto border border-amber-200/70 dark:border-amber-800/40">
            <Bike className="w-8 h-8" />
          </div>

          <div>
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 font-serif">
              Multi-Shop Wardrobe in Transit
            </span>
            <h2 className="text-2xl font-bold font-serif text-stone-900 dark:text-stone-100 mt-1">
              Heading to {order.customerName}’s Home
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-400 mt-1">
              {order.deliveryAddress}
            </p>
          </div>

          <div className="bg-amber-50/70 dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 p-4 rounded-2xl text-left text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <span className="font-bold block font-serif">Customer Note for Trial:</span>
            <p className="italic text-stone-700 dark:text-stone-300">"{order.familyNote || 'Family checking quality and fit'}"</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <a
              href={sanitizePhoneTelHref(order.customerPhone)}
              className="px-4 py-3 sm:py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <Phone className="w-3.5 h-3.5 text-stone-600 dark:text-stone-300" /> Call Customer
            </a>
            <button
              onClick={handleArrivedAtDoorstep}
              className="px-6 py-3 sm:py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-stone-50 text-xs font-semibold shadow-xs flex items-center justify-center gap-2"
            >
              <span>Mark Arrived at Doorstep</span>
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* STEP 3: DOORSTEP DECISION & SHOP-BRANDED THERMAL BILL   */}
      {/* ======================================================== */}
      {deliveryStep === 'doorstep_decision' && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-3xl p-4 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-xs space-y-6 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider font-serif">
                <Printer className="w-4 h-4" /> {t('spotBillHeadline')}
              </div>
              <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100 mt-1">
                Mark Choices &amp; Print Bill for {order.customerName}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Customer is trying clothes at home. Mark Keep or Return. The bill prominently lists the shop name for each item so customer remembers and can reorder!
              </p>
            </div>

            <div className="flex items-center justify-around sm:justify-start gap-3 bg-stone-100 dark:bg-stone-900 p-2.5 rounded-2xl border border-stone-200 dark:border-stone-800 text-xs flex-shrink-0">
              <div>
                <span className="text-stone-400 block text-[10px]">Kept by Customer</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">{keptItems.length} Clothes</span>
              </div>
              <div className="w-[1px] h-6 bg-stone-300 dark:bg-stone-700" />
              <div>
                <span className="text-stone-400 block text-[10px]">Returning to Shops</span>
                <span className="font-bold text-amber-600 dark:text-amber-400 text-sm">{returnedItems.length} Clothes</span>
              </div>
              {unpickedItems.length > 0 && (
                <>
                  <div className="w-[1px] h-6 bg-stone-300 dark:bg-stone-700" />
                  <div>
                    <span className="text-stone-400 block text-[10px]">At Stores</span>
                    <span className="font-bold text-stone-500 text-sm">{unpickedItems.length}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Garments List Grouped by Shop (STRICTLY Picked Items Only) */}
          <div className="space-y-6">
            {shopsInPickedOrder.map((shopGroup) => (
              <div key={shopGroup.shopId} className="space-y-3">
                <div className="flex items-center justify-between bg-stone-100 dark:bg-stone-900 px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <Store className="w-4 h-4 text-amber-700 dark:text-amber-400 flex-shrink-0" />
                    <span className="text-xs font-bold text-stone-900 dark:text-stone-100 font-serif truncate">
                      From: {shopGroup.shopName} ({shopGroup.shopArea})
                    </span>
                  </div>
                  <span className="text-[10px] text-stone-600 dark:text-stone-300 font-bold bg-white dark:bg-stone-800 px-2 py-0.5 rounded-md border border-stone-200 dark:border-stone-700 flex-shrink-0">
                    {shopGroup.items.length} in Bag
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {shopGroup.items.map((item) => {
                    const isKept = doorstepDecisions[item.id] === 'keep';
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 sm:p-4 rounded-2xl border-2 transition flex gap-3.5 items-center ${
                          isKept
                            ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                            : 'border-amber-300 dark:border-amber-700/70 bg-amber-50/30 dark:bg-amber-950/20'
                        }`}
                      >
                        <img
                          src={item.images[0]}
                          alt={item.title}
                          className="w-16 h-20 object-cover rounded-xl shadow-sm border border-stone-200 dark:border-stone-700"
                        />

                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-bold text-stone-700 dark:text-stone-300 bg-white dark:bg-stone-900 px-2 py-0.5 rounded border border-stone-200 dark:border-stone-700">
                            TAG: {shopGroup.shopName.slice(0, 4).toUpperCase()}-{item.id.slice(-2)}
                          </span>
                          <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate mt-1 font-serif">{item.title}</h4>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400">
                            Size: {item.selectedSize} • Fabric: {item.fabric}
                          </p>
                          <p className="text-sm font-extrabold text-stone-900 dark:text-stone-100 mt-1 font-serif">
                            ₹{item.price.toLocaleString('en-IN')}
                          </p>

                          {/* Decision buttons (Mobile-friendly height) */}
                          <div className="mt-2.5 flex gap-2">
                            <button
                              type="button"
                              onClick={() => setItemDecision(item.id, 'keep')}
                              className={`flex-1 py-2 sm:py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                                isKept
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-emerald-500'
                              }`}
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Kept
                            </button>

                            <button
                              type="button"
                              onClick={() => setItemDecision(item.id, 'return')}
                              className={`flex-1 py-2 sm:py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                                !isKept
                                  ? 'bg-amber-600 text-white shadow-sm'
                                  : 'bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-amber-500'
                              }`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Return
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Banner clarifying unpicked items stayed at stores */}
          {unpickedItems.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>
                  <strong>{unpickedItems.length} uncollected garment(s)</strong> were not picked up in Step 1 and remained at store inventory. They are excluded from trial and returns.
                </span>
              </div>
              <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-2.5 py-1 rounded-full border border-amber-200 self-start sm:self-auto">
                Not In Bag ✓
              </span>
            </div>
          )}

          {/* Spot Bill Generator Action & Thermal Receipt Display */}
          <div className="no-print p-4 bg-stone-50 dark:bg-stone-900/70 rounded-2xl border border-stone-300 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center flex-shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-xs text-stone-900 dark:text-stone-100 block font-serif">
                  Rivaat Multi-Shop Thermal Bill Generator (Machine #POS-104)
                </span>
                <span className="text-[11px] text-stone-500 dark:text-stone-400">
                  Itemized by local shop names so customer knows where each cloth was bought.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowThermalReceipt(!showThermalReceipt)}
                className="px-3.5 py-2 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 rounded-xl text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 transition flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                {showThermalReceipt ? 'Hide Receipt' : 'View Multi-Shop Receipt'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!showThermalReceipt) {
                    setShowThermalReceipt(true);
                    window.requestAnimationFrame(() => window.setTimeout(() => window.print(), 60));
                  } else {
                    window.print();
                  }
                }}
                className="px-4 py-2 bg-stone-900 dark:bg-amber-600 text-white rounded-xl text-xs font-bold hover:bg-stone-800 dark:hover:bg-amber-700 transition flex items-center gap-1.5 whitespace-nowrap shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('printBill')}</span>
              </button>
            </div>
          </div>

          {/* OFFICIAL THERMAL PRINTED RECEIPT WITH SHOP BRANDING */}
          {showThermalReceipt && (
            <div className="printable-bill p-6 bg-stone-100 text-stone-900 rounded-3xl border-2 border-dashed border-stone-400 max-w-lg mx-auto font-mono text-xs space-y-3 shadow-inner">
              <div className="text-center border-b border-stone-300 pb-2">
                <h3 className="font-black text-sm text-stone-900">RIVAAT TECHNOLOGIES</h3>
                <p className="text-[10px] text-stone-600">{t('receiptSubtitle')}</p>
                <p className="text-[10px] text-stone-600">INVOICE: #{order.id}-POS • GSTIN: 07AAACR9214L1Z3</p>
                <p className="text-[10px] text-stone-500">Date: {new Date().toLocaleDateString('en-IN')} {new Date().toLocaleTimeString('en-IN')}</p>
              </div>

              <div className="text-[11px] text-stone-800 space-y-0.5 border-b border-stone-300 pb-2">
                <p><strong>Customer:</strong> {order.customerName}</p>
                <p><strong>Address:</strong> {order.deliveryAddress}</p>
                <p><strong>Rider Agent:</strong> {order.riderName}</p>
              </div>

              {/* Shop by Shop Breakdown on Receipt */}
              <div className="space-y-3 py-1">
                {returnsByShop.map((shopData) => (
                  <div key={shopData.shopId} className="space-y-1">
                    <div className="bg-stone-200/80 p-1 font-bold text-[11px] text-stone-900 flex justify-between">
                      <span>🏪 {shopData.shopName.toUpperCase()}</span>
                      <span className="text-[10px] text-stone-600">({shopData.shopArea})</span>
                    </div>

                    {shopData.keptItems.length > 0 ? (
                      shopData.keptItems.map((item, i) => (
                        <div key={item.id} className="flex justify-between text-[11px] text-stone-800 pl-2">
                          <span className="truncate max-w-[260px]">{i + 1}. {item.title} ({item.selectedSize})</span>
                          <span>₹{item.price}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[10px] text-stone-500 italic pl-2">No items kept from this store</p>
                    )}

                    <div className="text-right text-[10px] font-bold text-stone-700 pr-1">
                      Shop Subtotal: ₹{shopData.shopSubtotal.toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-b border-stone-300 py-2 space-y-1 text-[11px] text-stone-800">
                <div className="flex justify-between">
                  <span>Total Clothes Kept:</span>
                  <span className="font-bold">{keptItems.length} items</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Total Clothes Returned:</span>
                  <span>{returnedItems.length} items (Routing back to shops)</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-stone-900 pt-1 border-t border-stone-300">
                  <span>TOTAL AMOUNT PAYABLE:</span>
                  <span>₹{totalKeptAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="text-center pt-2 text-[10px] text-stone-600 leading-relaxed">
                *** THANK YOU FOR SUPPORTING LOCAL MERCHANTS! ***
                <br />
                <strong>Did you love this fabric?</strong>
                <br />
                Open Rivaat app & search for these shops to order directly from them again!
              </div>
            </div>
          )}

          {/* Payment Collection Section */}
          <div className="p-5 sm:p-6 rounded-3xl bg-stone-900 text-white space-y-4">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-stone-800 pb-3">
              <div>
                <span className="text-xs text-stone-400">Total Clothes Kept: {keptItems.length} across {shopsInOrder.length} shops</span>
                <div className="text-base font-bold text-white font-serif">
                  Payment Collection by Delivery Partner
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl sm:text-3xl font-extrabold text-amber-400 font-serif">
                  ₹{totalKeptAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Payment Options */}
            <div>
              <label className="text-xs font-semibold text-stone-300 block mb-2">
                Select Doorstep Payment Method (Mainly Cash & Portable Card Machine)
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                
                {/* 1. Cash */}
                <button
                  type="button"
                  onClick={() => setPaymentMode('cash')}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 transition text-left ${
                    paymentMode === 'cash'
                      ? 'border-emerald-500 bg-emerald-600/20 text-white ring-1 ring-emerald-500'
                      : 'border-stone-700 bg-stone-800/40 text-stone-400 hover:border-stone-600'
                  }`}
                >
                  <Banknote className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block">💵 Cash in Hand (Main Mode)</span>
                    <span className="text-[11px] text-stone-400 block mt-0.5">
                      Customer pays cash. Rider provides change from cash float.
                    </span>
                  </div>
                </button>

                {/* 2. Portable POS Card Machine */}
                <button
                  type="button"
                  onClick={() => setPaymentMode('pos_machine')}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 transition text-left ${
                    paymentMode === 'pos_machine'
                      ? 'border-sky-500 bg-sky-600/20 text-white ring-1 ring-sky-500'
                      : 'border-stone-700 bg-stone-800/40 text-stone-400 hover:border-stone-600'
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-sky-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block">💳 Portable Card Machine (POS)</span>
                    <span className="text-[11px] text-stone-400 block mt-0.5">
                      Tap / swipe Debit/Credit Card on Rider’s portable wireless POS.
                    </span>
                  </div>
                </button>

                {/* 3. Inbuilt UPI Dashboard */}
                <button
                  type="button"
                  onClick={() => setPaymentMode('upi')}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 transition text-left ${
                    paymentMode === 'upi'
                      ? 'border-amber-500 bg-amber-600/20 text-white ring-1 ring-amber-500'
                      : 'border-stone-700 bg-stone-800/40 text-stone-400 hover:border-stone-600'
                  }`}
                >
                  <QrCode className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block">📱 Inbuilt UPI QR (Dashboard)</span>
                    <span className="text-[11px] text-stone-400 block mt-0.5">
                      Customer scans UPI QR code from rider dashboard.
                    </span>
                  </div>
                </button>

                {/* 4. Inbuilt Website Card Backup */}
                <button
                  type="button"
                  onClick={() => setPaymentMode('card_web')}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 transition text-left ${
                    paymentMode === 'card_web'
                      ? 'border-purple-500 bg-purple-600/20 text-white ring-1 ring-purple-500'
                      : 'border-stone-700 bg-stone-800/40 text-stone-400 hover:border-stone-600'
                  }`}
                >
                  <Wifi className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block">🌐 Website Card Backup Terminal</span>
                    <span className="text-[11px] text-stone-400 block mt-0.5">
                      Fallback: Charge card via website if card machine has no signal.
                    </span>
                  </div>
                </button>

              </div>
            </div>

            {/* Checkbox */}
            <label className="flex items-center gap-3 p-3 bg-stone-800/80 rounded-xl cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={paymentReceived}
                onChange={(e) => setPaymentReceived(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span className="text-stone-200">
                I have printed the shop-branded bill, collected <strong>₹{totalKeptAmount.toLocaleString('en-IN')}</strong>, and placed the <strong>{returnedItems.length} returned garments</strong> into their respective shop tags safely.
              </span>
            </label>

            <button
              onClick={handleFinishDoorstepCollection}
              disabled={keptItems.length > 0 && !paymentReceived}
              className="w-full py-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-stone-50 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-40"
            >
              <span>Hand Over Bill to Customer &amp; Start Multi-Shop Return Route</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* STEP 4: MULTI-SHOP RETURN ROUTING & SEGREGATED PAYOUTS    */}
      {/* ======================================================== */}
      {deliveryStep === 'return_to_shop' && (
        <div className="bg-[#FCF9F4] dark:bg-[#25211E] rounded-3xl p-4 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-xs space-y-6 animate-fade-in">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300 font-serif">
              <RotateCcw className="w-4 h-4" /> Step 4: Multi-Shop Return Routing &amp; Payouts
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-900 dark:text-stone-100 mt-1">
              Return Items to Respective Stores &amp; Hand Over Payouts
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Each store receives only its own returned garments and exact payout — zero confusion between shops.
            </p>
          </div>

          {/* 3-WAY INSTANT BILL DISPATCH CONFIRMATION */}
          <div className="p-4 sm:p-5 rounded-2xl bg-stone-900 dark:bg-[#1D1916] border border-emerald-500/40 text-stone-100 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-xs font-semibold text-emerald-300">
                  3-Way Receipt Shared Across Rider, Customer &amp; Boutiques
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-emerald-500/15 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30">
                  Receipt Confirmed ✓
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBillAutoPrint(true);
                    setIsBillModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold transition flex items-center gap-1"
                >
                  <Printer className="w-3 h-3" />
                  <span>Print Bill</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-stone-800/70 p-3 rounded-xl border border-stone-700/70 space-y-1">
                <span className="text-[10px] font-medium text-stone-400 block">1. Delivery Partner POS</span>
                <span className="font-semibold text-stone-100 block">Receipt Printed &amp; Saved</span>
                <span className="text-[10px] text-emerald-300">Logged in Machine #POS-104 ✓</span>
              </div>

              <div className="bg-stone-800/70 p-3 rounded-xl border border-stone-700/70 space-y-1">
                <span className="text-[10px] font-medium text-stone-400 block">2. Customer Device</span>
                <span className="font-semibold text-stone-100 block">Digital Receipt Delivered</span>
                <span className="text-[10px] text-emerald-300">Sent to {order.customerName} ({order.customerPhone}) ✓</span>
              </div>

              <div className="bg-stone-800/70 p-3 rounded-xl border border-stone-700/70 space-y-1">
                <span className="text-[10px] font-medium text-stone-400 block">3. Participating Shops</span>
                <span className="font-semibold text-stone-100 block">Updated Sales Ledgers</span>
                <span className="text-[10px] text-emerald-300">Shared with {shopsInPickedOrder.length} local shops ✓</span>
              </div>
            </div>
          </div>

          {/* Shop-by-Shop Segregated Return Cards */}
          <div className="space-y-4">
            {returnsByShop.map((shopReturn, idx) => (
              <div
                key={shopReturn.shopId}
                className="p-4 sm:p-5 rounded-3xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/60 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-xl bg-stone-900 dark:bg-amber-600 text-white font-bold flex items-center justify-center text-xs">
                      {idx + 1}
                    </span>
                    <div>
                      <h3 className="font-bold text-sm text-stone-900 dark:text-stone-100 font-serif">{shopReturn.shopName}</h3>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">{shopReturn.shopArea}</p>
                    </div>
                  </div>

                  <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-xl text-xs text-right">
                    <span className="text-stone-500 dark:text-stone-400 text-[10px] block">Shop Payout Due (92%):</span>
                    <span className="font-extrabold text-emerald-700 dark:text-emerald-400 text-sm font-serif">
                      ₹{Math.round(shopReturn.payoutDue).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Returned Clothes for this shop */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-stone-700 dark:text-stone-300 block">
                    Garments Returning to this Shop ({shopReturn.returnedItems.length}):
                  </span>

                  {shopReturn.returnedItems.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {shopReturn.returnedItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex gap-2.5 items-center"
                        >
                          <img
                            src={item.images[0]}
                            alt={item.title}
                            className="w-10 h-14 object-cover rounded-lg border border-stone-200 dark:border-stone-700"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="text-[9px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">
                              TAG: {shopReturn.shopName.slice(0, 4).toUpperCase()}-{item.id.slice(-2)}
                            </span>
                            <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate mt-0.5 font-serif">{item.title}</h4>
                            <p className="text-[10px] text-stone-500 dark:text-stone-400">Size: {item.selectedSize} • ₹{item.price}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>All items from this store were kept by customer! Only payout handover required.</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Banner clarifying unpicked items stayed at stores */}
          {unpickedItems.length > 0 && (
            <div className="p-4 rounded-2xl bg-stone-100 border border-stone-200 text-xs text-stone-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Store className="w-4 h-4 text-stone-500 flex-shrink-0" />
                <span>
                  <strong>{unpickedItems.length} uncollected garment(s)</strong> remained at shop inventory in Step 1 (not collected by rider, no return trip needed).
                </span>
              </span>
              <span className="text-[10px] font-bold text-stone-700 bg-stone-200 px-2 py-0.5 rounded-full self-start sm:self-auto">
                No Return Needed ✓
              </span>
            </div>
          )}

          <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Each store owner scans digital OTP to acknowledge receipt of returned stock &amp; funds.
            </span>
            <button
              onClick={handleCompleteReturnToShop}
              className="px-6 py-3.5 sm:py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-stone-50 font-semibold text-xs shadow-sm flex items-center justify-center gap-2 transition"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Confirm All Shops Restocked &amp; Complete</span>
            </button>
          </div>
        </div>
      )}

      {/* COMPLETED SUCCESS STATE */}
      {deliveryStep === 'completed' && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-3xl p-6 sm:p-8 text-center space-y-4 animate-fade-in max-w-xl mx-auto">
          <div className="w-16 h-16 bg-emerald-600 text-stone-50 rounded-full flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle className="w-8 h-8" />
          </div>

          <h2 className="text-2xl font-bold font-serif text-emerald-950 dark:text-emerald-100">
            Multi-Shop Order Successfully Closed!
          </h2>
          <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
            Customer kept {keptItems.length} clothes across {shopsInPickedOrder.length} local shops (Total paid ₹{totalKeptAmount.toLocaleString('en-IN')}). All {returnedItems.length} unsold clothes returned to their respective shop racks with zero mix-up!
          </p>

          <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-sm text-xs space-y-1 text-left">
            <div className="flex justify-between">
              <span className="text-stone-500 dark:text-stone-400">Your Multi-Stop Delivery Earning:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">₹120 (Multi-shop bonus included)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500 dark:text-stone-400">Shops Visited &amp; Handed Over:</span>
              <span className="font-semibold text-stone-700 dark:text-stone-200">{shopsInOrder.length} Local Shops</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setBillAutoPrint(true);
                setIsBillModalOpen(true);
              }}
              className="px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Bill</span>
            </button>
            <button
              onClick={() => setDeliveryStep('pickup')}
              className="px-6 py-3 rounded-xl bg-stone-900 dark:bg-stone-800 text-white font-bold text-xs hover:bg-stone-800 transition"
            >
              Reset / Simulate Next Order
            </button>
          </div>
        </div>
      )}

      {/* Printable Rider Bill Modal (Step 4 & Completed) */}
      {isBillModalOpen && (
        <CustomerBillModal
          settlement={buildSettlementEventFromItems({
            orderId: order.id,
            customerName: order.customerName,
            paymentMethod: paymentMode.toUpperCase(),
            keptItems,
            returnedItems,
          })}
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
