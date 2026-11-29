import React from 'react';
import {
  Sparkles,
  TrendingUp,
  Store,
  ShoppingBag,
  LogIn,
  LogOut,
  Package,
  PlusCircle,
  MapPin,
  Bike,
  Printer,
  RotateCcw
} from 'lucide-react';
import { UserRole, UserProfile } from '../types';
import { useLanguage } from '../i18n/LanguageContext';

export type CustomerTab = 'shop' | 'dukaans';
export type ShopTab = 'sales_tracker' | 'orders' | 'inventory' | 'upload' | 'benefits';
export type DeliveryStep = 'pickup' | 'transit' | 'doorstep_decision' | 'return_to_shop' | 'completed';

interface MobileBottomNavProps {
  currentDashboard: UserRole;
  currentUser: UserProfile | null;
  trialItemsCount: number;
  customerTab: CustomerTab;
  setCustomerTab: (tab: CustomerTab) => void;
  shopTab: ShopTab;
  setShopTab: (tab: ShopTab) => void;
  deliveryStep: DeliveryStep;
  setDeliveryStep: (step: DeliveryStep) => void;
  onOpenTrialCart: () => void;
  onOpenLoginPage: () => void;
  onLogout: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentDashboard,
  currentUser,
  trialItemsCount,
  customerTab,
  setCustomerTab,
  shopTab,
  setShopTab,
  deliveryStep,
  setDeliveryStep,
  onOpenTrialCart,
  onOpenLoginPage,
  onLogout,
}) => {
  const { t } = useLanguage();
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FCF9F4]/95 dark:bg-[#1F1B18]/95 backdrop-blur-lg border-t border-stone-200 dark:border-stone-800 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-safe">
      {currentDashboard === 'customer' && (
        <div className="grid grid-cols-4 h-16 px-1">
          <button
            type="button"
            onClick={() => setCustomerTab('shop')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
              customerTab === 'shop'
                ? 'text-stone-900 dark:text-amber-300'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{t('explore')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenTrialCart}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-stone-900 dark:text-stone-100 relative"
          >
            <div className="relative p-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900">
              <ShoppingBag className="w-4 h-4" />
              {trialItemsCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-amber-600 text-stone-50 text-[10px] font-semibold flex items-center justify-center">
                  {trialItemsCount}
                </span>
              )}
            </div>
            <span>{t('bag')}</span>
          </button>

          <button
            type="button"
            onClick={() => setCustomerTab('dukaans')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
              customerTab === 'dukaans'
                ? 'text-stone-900 dark:text-amber-300'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>{t('boutiques')}</span>
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={onLogout}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-stone-500 dark:text-stone-400 hover:text-rose-600"
            >
              <LogOut className="w-5 h-5" />
              <span>{t('logOut')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLoginPage}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400"
            >
              <LogIn className="w-5 h-5" />
              <span>{t('logIn')}</span>
            </button>
          )}
        </div>
      )}

      {currentDashboard === 'shopkeeper' && (
        <div className="grid grid-cols-5 h-16 px-1">
          <button
            type="button"
            onClick={() => setShopTab('sales_tracker')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
              shopTab === 'sales_tracker'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <TrendingUp className="w-5 h-5" />
            <span>{t('sales')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShopTab('orders')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
              shopTab === 'orders'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Package className="w-5 h-5" />
            <span>{t('orders')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShopTab('upload')}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300"
          >
            <div className="p-1.5 rounded-xl bg-amber-600 text-white shadow-md -mt-3 border-2 border-[#FCF9F4] dark:border-[#1F1B18]">
              <PlusCircle className="w-5 h-5" />
            </div>
            <span>{t('addPiece')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShopTab('inventory')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
              shopTab === 'inventory'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Store className="w-5 h-5" />
            <span>{t('catalog')}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-stone-500 dark:text-stone-400 hover:text-rose-600"
          >
            <LogOut className="w-5 h-5" />
            <span>{t('logOut')}</span>
          </button>
        </div>
      )}

      {currentDashboard === 'delivery' && (
        <div className="grid grid-cols-5 h-16 px-1">
          <button
            type="button"
            onClick={() => setDeliveryStep('pickup')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
              deliveryStep === 'pickup'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <MapPin className="w-5 h-5" />
            <span>{t('pickups')}</span>
          </button>

          <button
            type="button"
            onClick={() => setDeliveryStep('transit')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
              deliveryStep === 'transit'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Bike className="w-5 h-5" />
            <span>{t('transit')}</span>
          </button>

          <button
            type="button"
            onClick={() => setDeliveryStep('doorstep_decision')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
              deliveryStep === 'doorstep_decision'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <div className="p-1.5 rounded-xl bg-sky-600 text-white shadow-md -mt-3 border-2 border-[#FCF9F4] dark:border-[#1F1B18]">
              <Printer className="w-5 h-5" />
            </div>
            <span>{t('spotPos')}</span>
          </button>

          <button
            type="button"
            onClick={() => setDeliveryStep('return_to_shop')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
              deliveryStep === 'return_to_shop'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <RotateCcw className="w-5 h-5" />
            <span>{t('returns')}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-stone-500 dark:text-stone-400 hover:text-rose-600"
          >
            <LogOut className="w-5 h-5" />
            <span>{t('logOut')}</span>
          </button>
        </div>
      )}
    </nav>
  );
};
