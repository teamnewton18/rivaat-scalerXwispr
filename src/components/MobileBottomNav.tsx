import React from 'react';
import {
  Sparkles,
  TrendingUp,
  Store,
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
  trialItemsCount?: number;
  customerTab: CustomerTab;
  setCustomerTab: (tab: CustomerTab) => void;
  shopTab: ShopTab;
  setShopTab: (tab: ShopTab) => void;
  deliveryStep: DeliveryStep;
  setDeliveryStep: (step: DeliveryStep) => void;
  onOpenTrialCart?: () => void;
  onOpenLoginPage: () => void;
  onLogout: () => void;
}

const CUSTOMER_ACTIVE_PILL =
  'bg-amber-900/10 text-amber-950 border-amber-800/15 dark:bg-amber-400/15 dark:text-amber-200 dark:border-amber-400/20';
const CUSTOMER_INACTIVE_PILL =
  'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200';

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentDashboard,
  currentUser,
  customerTab,
  setCustomerTab,
  shopTab,
  setShopTab,
  deliveryStep,
  setDeliveryStep,
  onOpenLoginPage,
  onLogout,
}) => {
  const { t } = useLanguage();
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF6EE]/95 dark:bg-[#1E1A17]/95 backdrop-blur-md border-t border-stone-200/90 dark:border-stone-800 shadow-[0_-6px_18px_rgba(68,51,34,0.07)] dark:shadow-[0_-6px_18px_rgba(0,0,0,0.45)] pb-safe transition-colors"
    >
      {currentDashboard === 'customer' && (
        <div className="grid grid-cols-3 h-[62px] px-2 items-center">
          <button
            type="button"
            onClick={() => setCustomerTab('shop')}
            className="flex items-center justify-center h-full"
          >
            <span
              className={`flex flex-col items-center justify-center gap-0.5 px-4 py-1 rounded-xl border text-[10px] font-semibold transition ${
                customerTab === 'shop' ? CUSTOMER_ACTIVE_PILL : CUSTOMER_INACTIVE_PILL
              }`}
            >
              <Sparkles className="w-[18px] h-[18px]" />
              <span>{t('explore')}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCustomerTab('dukaans')}
            className="flex items-center justify-center h-full"
          >
            <span
              className={`flex flex-col items-center justify-center gap-0.5 px-4 py-1 rounded-xl border text-[10px] font-semibold transition ${
                customerTab === 'dukaans' ? CUSTOMER_ACTIVE_PILL : CUSTOMER_INACTIVE_PILL
              }`}
            >
              <Store className="w-[18px] h-[18px]" />
              <span>{t('boutiques')}</span>
            </span>
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center h-full"
            >
              <span className="flex flex-col items-center justify-center gap-0.5 px-4 py-1 rounded-xl border border-transparent text-[10px] font-semibold text-stone-600 dark:text-stone-400 hover:text-rose-700 dark:hover:text-rose-400 transition">
                <LogOut className="w-[18px] h-[18px]" />
                <span>{t('logOut')}</span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLoginPage}
              className="flex items-center justify-center h-full"
            >
              <span className="flex flex-col items-center justify-center gap-0.5 px-4 py-1 rounded-xl border border-transparent text-[10px] font-semibold text-amber-800 dark:text-amber-300 transition">
                <LogIn className="w-[18px] h-[18px]" />
                <span>{t('logIn')}</span>
              </span>
            </button>
          )}
        </div>
      )}

      {currentDashboard === 'shopkeeper' && (
        <div className="grid grid-cols-5 h-[62px] px-1 items-center">
          <button
            type="button"
            onClick={() => setShopTab('sales_tracker')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 mx-0.5 rounded-xl border text-[10px] font-semibold transition ${
              shopTab === 'sales_tracker' ? CUSTOMER_ACTIVE_PILL : CUSTOMER_INACTIVE_PILL
            }`}
          >
            <TrendingUp className="w-[18px] h-[18px]" />
            <span>{t('sales')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShopTab('orders')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 mx-0.5 rounded-xl border text-[10px] font-semibold transition ${
              shopTab === 'orders' ? CUSTOMER_ACTIVE_PILL : CUSTOMER_INACTIVE_PILL
            }`}
          >
            <Package className="w-[18px] h-[18px]" />
            <span>{t('orders')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShopTab('upload')}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-amber-900 dark:text-amber-300"
          >
            <div className="p-1.5 rounded-xl bg-amber-700 dark:bg-amber-500 text-amber-50 dark:text-stone-950 shadow-sm border border-[#FAF6EE] dark:border-[#1E1A17]">
              <PlusCircle className="w-[18px] h-[18px]" />
            </div>
            <span>{t('addPiece')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShopTab('inventory')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 mx-0.5 rounded-xl border text-[10px] font-semibold transition ${
              shopTab === 'inventory' ? CUSTOMER_ACTIVE_PILL : CUSTOMER_INACTIVE_PILL
            }`}
          >
            <Store className="w-[18px] h-[18px]" />
            <span>{t('catalog')}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-stone-600 dark:text-stone-400 hover:text-rose-700 dark:hover:text-rose-400"
          >
            <LogOut className="w-[18px] h-[18px]" />
            <span>{t('logOut')}</span>
          </button>
        </div>
      )}

      {currentDashboard === 'delivery' && (
        <div className="grid grid-cols-5 h-[62px] px-1 items-center">
          <button
            type="button"
            onClick={() => setDeliveryStep('pickup')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 mx-0.5 rounded-xl border text-[10px] font-semibold transition ${
              deliveryStep === 'pickup'
                ? 'bg-sky-900/10 text-sky-900 border-sky-800/15 dark:bg-sky-400/15 dark:text-sky-200 dark:border-sky-400/20'
                : CUSTOMER_INACTIVE_PILL
            }`}
          >
            <MapPin className="w-[18px] h-[18px]" />
            <span>{t('pickups')}</span>
          </button>

          <button
            type="button"
            onClick={() => setDeliveryStep('transit')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 mx-0.5 rounded-xl border text-[10px] font-semibold transition ${
              deliveryStep === 'transit'
                ? 'bg-sky-900/10 text-sky-900 border-sky-800/15 dark:bg-sky-400/15 dark:text-sky-200 dark:border-sky-400/20'
                : CUSTOMER_INACTIVE_PILL
            }`}
          >
            <Bike className="w-[18px] h-[18px]" />
            <span>{t('transit')}</span>
          </button>

          <button
            type="button"
            onClick={() => setDeliveryStep('doorstep_decision')}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-sky-800 dark:text-sky-300"
          >
            <div className="p-1.5 rounded-xl bg-sky-700 dark:bg-sky-500 text-sky-50 dark:text-stone-950 shadow-sm border border-[#FAF6EE] dark:border-[#1E1A17]">
              <Printer className="w-[18px] h-[18px]" />
            </div>
            <span>{t('spotPos')}</span>
          </button>

          <button
            type="button"
            onClick={() => setDeliveryStep('return_to_shop')}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 mx-0.5 rounded-xl border text-[10px] font-semibold transition ${
              deliveryStep === 'return_to_shop'
                ? 'bg-sky-900/10 text-sky-900 border-sky-800/15 dark:bg-sky-400/15 dark:text-sky-200 dark:border-sky-400/20'
                : CUSTOMER_INACTIVE_PILL
            }`}
          >
            <RotateCcw className="w-[18px] h-[18px]" />
            <span>{t('returns')}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold text-stone-600 dark:text-stone-400 hover:text-rose-700 dark:hover:text-rose-400"
          >
            <LogOut className="w-[18px] h-[18px]" />
            <span>{t('logOut')}</span>
          </button>
        </div>
      )}
    </nav>
  );
};
