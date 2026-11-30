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
  Mic,
  UserCheck
} from 'lucide-react';
import { UserRole, UserProfile, Shop } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { AppLanguageCode } from '../i18n/appTranslations';
import { LanguageSelector } from './LanguageSelector';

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
  isVoiceListening?: boolean;
  isVoiceBarOpen?: boolean;
  onToggleVoiceAssistant?: () => void;
  onAppLanguageChange?: (lang: AppLanguageCode) => void;
  onBrandHomeClick?: () => void;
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
  isVoiceListening = false,
  isVoiceBarOpen = false,
  onToggleVoiceAssistant,
  onAppLanguageChange,
  onBrandHomeClick,
}) => {
  const { appLang, t } = useLanguage();
  return (
    <header className="sticky top-0 z-40 bg-[#F6F2EA]/95 dark:bg-[#1B1816]/95 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800/80 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
        
        {/* Left: Brand Wordmark (redirects to Home & clears all filters) */}
        <button
          type="button"
          onClick={onBrandHomeClick}
          title="Rivaat Home — clear all filters"
          aria-label="Rivaat Home — clear all filters"
          className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0 text-left cursor-pointer rounded-lg hover:opacity-85 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/60 transition"
        >
          <img
            src="./rivaat-crest.svg"
            alt="Rivaat Crest Logo"
            className="w-9 h-9 object-contain rounded-lg ring-1 ring-amber-800/15 dark:ring-amber-400/25 shadow-xs flex-shrink-0"
          />

          <div className="flex items-baseline gap-1.5 flex-shrink-0">
            <span className="text-[19px] sm:text-xl font-semibold font-serif tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap">
              {appLang === 'en-IN' ? 'Rivaat' : `${t('brandName')}`}
            </span>
            {appLang !== 'en-IN' && appLang !== 'hinglish' && (
              <span className="hidden sm:inline text-xs text-stone-400 dark:text-stone-500 font-serif">
                Rivaat
              </span>
            )}
            {appLang === 'hinglish' && (
              <span className="hidden sm:inline text-xs text-stone-400 dark:text-stone-500 font-serif">
                रिवात
              </span>
            )}
          </div>
        </button>

        {/* Center: Plain Context Line (Desktop) */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
          {currentDashboard === 'customer' ? (
            <>
              <MapPin className="w-3.5 h-3.5 text-stone-400 dark:text-stone-500" />
              <span>
                {t('deliveringTo')} <strong className="font-medium text-stone-800 dark:text-stone-200">{selectedArea || 'Lajpat Nagar'}</strong>
              </span>
              <span className="text-stone-300 dark:text-stone-700">·</span>
              <span>{t('homeTrialSla')}</span>
            </>
          ) : currentDashboard === 'shopkeeper' ? (
            <>
              {currentShop?.avatarImage ? (
                <img
                  src={currentShop.avatarImage}
                  alt={currentShop.name}
                  className="w-4 h-4 rounded object-cover flex-shrink-0"
                />
              ) : (
                <Store className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
              )}
              <span className="font-medium text-stone-800 dark:text-stone-200">
                {currentShop?.name || currentUser?.shopName || 'Meena Vastra & Handlooms'}
              </span>
              <span className="text-stone-300 dark:text-stone-700">·</span>
              <span>{t('directPayout')}</span>
            </>
          ) : (
            <>
              <Bike className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="font-medium text-stone-800 dark:text-stone-200">{currentUser?.name || 'Vikram Yadav'}</span>
              <span className="text-stone-300 dark:text-stone-700">·</span>
              <span>{t('shiftActive')} ({currentUser?.riderId || 'RIDER-104'})</span>
            </>
          )}
        </div>

        {/* Right Actions: Language, Voice, Theme, User & Bag */}
        <div className="flex items-center gap-1 sm:gap-2.5 flex-shrink-0">
          <LanguageSelector compact onLanguageChange={onAppLanguageChange} />

          {onToggleVoiceAssistant && (
            <button
              type="button"
              onClick={onToggleVoiceAssistant}
              className={`p-1.5 sm:p-2 rounded-lg transition flex items-center gap-1.5 text-xs font-medium ${
                isVoiceListening
                  ? 'bg-emerald-600 text-white ring-2 ring-emerald-400/50 animate-pulse'
                  : isVoiceBarOpen
                  ? 'bg-stone-900 dark:bg-amber-600 text-white'
                  : 'hover:bg-stone-200/70 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
              }`}
              title={t('voiceTitle')}
              aria-label="Voice Assistant"
            >
              <Mic className="w-4 h-4" />
              <span className="hidden xl:inline">{t('voice')}</span>
            </button>
          )}

          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              className="p-1.5 sm:p-2 rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition flex items-center justify-center"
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

          {currentUser ? (
            <div className="flex items-center gap-1.5 sm:gap-3 pl-1 sm:pl-2 border-l border-stone-200 dark:border-stone-800">
              <div
                className="w-7 h-7 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center text-xs font-medium text-stone-700 dark:text-stone-200 overflow-hidden flex-shrink-0"
                title={currentUser.name}
              >
                {currentUser.avatar ? (
                  <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                ) : (
                  currentUser.name[0]
                )}
              </div>
              <div className="hidden md:block text-left">
                <span className="text-xs font-medium text-stone-900 dark:text-stone-100 block leading-tight truncate max-w-[120px]">
                  {currentUser.name}
                </span>
                <span className="text-[11px] text-stone-500 dark:text-stone-400 block leading-tight">
                  {currentUser.role === 'shopkeeper'
                    ? t('roleShopkeeper')
                    : currentUser.role === 'delivery'
                    ? t('roleDelivery')
                    : t('roleCustomer')}
                </span>
              </div>
              <button
                onClick={onLogout}
                className="hidden sm:flex px-2 py-1 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 rounded-lg transition text-xs font-medium items-center gap-1"
                title={t('logOutSwitch')}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('logOut')}</span>
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5 sm:gap-2">
              {onOpenLoginPage && (
                <button
                  onClick={onOpenLoginPage}
                  className="px-2 sm:px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-200/50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium text-xs flex items-center gap-1 transition"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t('logIn')}</span>
                </button>
              )}
            </div>
          )}

          {currentDashboard === 'customer' && (
            <button
              onClick={onOpenTrialCart}
              className="px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-stone-200 text-stone-50 dark:text-stone-900 font-medium text-xs flex items-center gap-1 sm:gap-1.5 transition tabular-nums"
              aria-label="Open Bag"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('bag')}</span>
              <span className="text-[11px] opacity-85">({trialItemsCount})</span>
            </button>
          )}
        </div>

      </div>
    </header>
  );
};
