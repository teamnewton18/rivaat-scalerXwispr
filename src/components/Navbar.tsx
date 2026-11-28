import React from 'react';
import {
  ShoppingBag,
  Sparkles,
  MapPin,
  Store,
  Bike,
  LogOut,
  LogIn,
  Sun,
  Moon,
  UserCheck
} from 'lucide-react';
import { UserRole, UserProfile, Shop } from '../types';

interface NavbarProps {
  currentDashboard: UserRole;
  trialItemsCount: number;
  onOpenTrialCart: () => void;
  selectedArea: string;
  onOpenLiveTrialModal: () => void;
  currentUser: UserProfile | null;
  isGuest?: boolean;
  currentShop?: Shop;
  onLogout: () => void;
  onOpenLoginPage?: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentDashboard,
  trialItemsCount,
  onOpenTrialCart,
  selectedArea,
  currentUser,
  isGuest = false,
  currentShop,
  onLogout,
  onOpenLoginPage,
  theme = 'light',
  onToggleTheme,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-[#FCF9F4]/95 dark:bg-[#1F1B18]/95 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800/70 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
        
        {/* Left: Brand Identity with Official Rivaat Brand Crest */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <img
            src="./rivaat-crest.svg"
            alt="Rivaat Crest Logo"
            className="w-10 h-10 sm:w-12 sm:h-12 object-contain flex-shrink-0"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-lg sm:text-2xl font-extrabold font-serif tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap">
                Rivaat
              </span>
              <span className="hidden sm:flex text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100/80 dark:bg-stone-800 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-stone-700 items-center gap-1 font-serif flex-shrink-0">
                <span>रिवात</span>
              </span>
            </div>
            <p className="text-[9px] sm:text-[10px] text-stone-500 dark:text-stone-400 tracking-wide font-medium hidden sm:block truncate">
              Aapki Local Dukaan, Ab Ghar Par • ₹0 Doorstep Trial
            </p>
          </div>
        </div>

        {/* Center: Dedicated Context for Active User (Desktop & Tablet) */}
        <div className="hidden lg:flex items-center">
          {currentDashboard === 'customer' ? (
            <div className="flex items-center gap-2 bg-stone-100/80 dark:bg-stone-900/70 px-3.5 py-1.5 rounded-2xl border border-stone-200/80 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300">
              <div className="w-5 h-5 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-700 dark:text-amber-400">
                <MapPin className="w-3.5 h-3.5" />
              </div>
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                Delivering to {selectedArea || 'Lajpat Nagar'}
              </span>
              <span className="text-stone-400 dark:text-stone-600">•</span>
              <span className="text-stone-500 dark:text-stone-400 text-[11px]">
                {isGuest ? 'Guest Browsing (Customer Only)' : 'Same-Day ₹0 Home Trial (8–10 km)'}
              </span>
            </div>
          ) : currentDashboard === 'shopkeeper' ? (
            <div className="flex items-center gap-2.5 bg-stone-100/90 dark:bg-stone-900/80 text-stone-800 dark:text-stone-200 px-3.5 py-1.5 rounded-2xl border border-stone-200/90 dark:border-stone-800 text-xs font-medium">
              {currentShop?.avatarImage ? (
                <img
                  src={currentShop.avatarImage}
                  alt={currentShop.name}
                  className="w-5 h-5 rounded-lg object-cover border border-amber-400/50 flex-shrink-0"
                />
              ) : (
                <Store className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
              )}
              <span className="font-bold text-stone-900 dark:text-amber-200 font-serif">
                {currentShop?.name || currentUser?.shopName || 'Meena Vastra & Handlooms'}
              </span>
              <span className="text-stone-400 dark:text-stone-600">•</span>
              <span className="text-stone-500 dark:text-stone-400 text-[11px]">94.5% Direct Merchant Payout</span>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 px-3.5 py-1.5 rounded-2xl text-xs font-semibold border border-sky-200/80 dark:border-sky-800/60">
              <div className="w-5 h-5 rounded-lg bg-sky-500/15 flex items-center justify-center">
                <Bike className="w-3.5 h-3.5 text-sky-700 dark:text-sky-300" />
              </div>
              <span>{currentUser?.name || 'Vikram Yadav'}</span>
              <span className="text-sky-400">•</span>
              <span className="text-sky-700 dark:text-sky-300 text-[11px]">Active Shift ({currentUser?.riderId || 'RIDER-104'})</span>
            </div>
          )}
        </div>

        {/* Right Actions: Theme Toggle, User / Guest Pill & Customer Bag */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          
          {/* Dark / Light Theme Toggle Button */}
          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-stone-100 hover:bg-stone-200 dark:bg-stone-800/80 dark:hover:bg-stone-800 text-stone-700 dark:text-amber-300 border border-stone-200/80 dark:border-stone-700/70 transition flex items-center justify-center active:scale-95"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Theme'}
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-stone-700 dark:text-stone-300" />
              )}
            </button>
          )}

          {/* Logged in User Pill OR Guest Login CTA */}
          {currentUser ? (
            <div className="flex items-center gap-1.5 sm:gap-2.5 bg-[#F8F5EE] dark:bg-stone-900/80 border border-stone-200/90 dark:border-stone-800 p-1 sm:p-1.5 rounded-xl sm:rounded-2xl">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-xs font-bold text-amber-800 dark:text-amber-300 overflow-hidden flex-shrink-0 border border-amber-200 dark:border-amber-800/50">
                {currentUser.avatar ? (
                  <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                ) : (
                  currentUser.name[0]
                )}
              </div>
              <div className="hidden md:block text-left pr-1.5">
                <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block leading-tight truncate max-w-[120px]">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold capitalize">
                  {currentUser.role === 'shopkeeper'
                    ? 'Shopkeeper'
                    : currentUser.role === 'delivery'
                    ? 'Delivery Partner'
                    : 'Customer'}
                </span>
              </div>
              <button
                onClick={onLogout}
                className="px-2 sm:px-2.5 py-1.5 text-stone-600 dark:text-stone-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg sm:rounded-xl transition text-xs font-semibold flex items-center gap-1"
                title="Log Out / Switch Portal"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 text-[11px] font-semibold">
                <UserCheck className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                Guest
              </span>
              {onOpenLoginPage && (
                <button
                  onClick={onOpenLoginPage}
                  className="px-3 sm:px-4 py-2 rounded-xl sm:rounded-2xl bg-amber-600 hover:bg-amber-700 text-stone-50 font-bold text-xs flex items-center gap-1.5 transition shadow-sm active:scale-95"
                >
                  <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>Log In</span>
                </button>
              )}
            </div>
          )}

          {/* Trial Wardrobe Bag Button (STRICTLY Customer Dashboard Only) */}
          {currentDashboard === 'customer' && (
            <button
              onClick={onOpenTrialCart}
              data-cursor="trial"
              className="relative px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl bg-stone-900 dark:bg-stone-800 hover:bg-amber-700 dark:hover:bg-amber-700 text-stone-50 font-bold text-xs flex items-center gap-1.5 sm:gap-2 shadow-sm transition active:scale-95 border border-stone-800/40 dark:border-stone-700"
              aria-label="Open Trial Bag"
            >
              <ShoppingBag className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">Trial Bag</span>
              <span className="w-5 h-5 rounded-full bg-amber-600 text-stone-50 text-[10px] sm:text-[11px] font-bold flex items-center justify-center">
                {trialItemsCount}
              </span>
            </button>
          )}
        </div>

      </div>
    </header>
  );
};
