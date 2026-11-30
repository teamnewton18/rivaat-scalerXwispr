import React from 'react';
import {
  MapPin,
  Mic,
  Moon,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Truck,
  ArrowUpRight,
} from 'lucide-react';
import { AREA_PIN_MAP } from '../data/deliveryEstimate';
import { useLanguage } from '../i18n/LanguageContext';
import { UserRole } from '../types';
import { CustomerTab, DeliveryStep, ShopTab } from './MobileBottomNav';

interface FooterProps {
  currentDashboard: UserRole;
  theme: 'light' | 'dark';
  selectedArea: string;
  customerCategory: string;
  onToggleTheme: () => void;
  onOpenVoice: () => void;
  onSelectCustomerCategory: (cat: string) => void;
  onSelectCustomerTab: (tab: CustomerTab) => void;
  onSelectShopTab: (tab: ShopTab) => void;
  onSelectDeliveryStep: (step: DeliveryStep) => void;
  onSelectArea: (area: string) => void;
}

const HUB_AREAS = [
  'Chandni Chowk',
  'Lajpat Nagar',
  'South Extension',
  'Karol Bagh',
  'Greater Kailash',
];

const CUSTOMER_COLLECTIONS = [
  { label: 'All Outfits', category: 'All' },
  { label: 'Banarasi & Silk Sarees', category: 'Sarees' },
  { label: 'Kurtas & Ethnic', category: 'Kurtas & Ethnic' },
  { label: 'Suits & Blazers', category: 'Suits & Blazers' },
  { label: 'Shirts & Casuals', category: 'Shirts & Casuals' },
  { label: 'Hand-Block Dresses', category: 'Dresses' },
];

export const Footer: React.FC<FooterProps> = ({
  currentDashboard,
  theme,
  selectedArea,
  customerCategory,
  onToggleTheme,
  onOpenVoice,
  onSelectCustomerCategory,
  onSelectCustomerTab,
  onSelectShopTab,
  onSelectDeliveryStep,
  onSelectArea,
}) => {
  const { appLang, t } = useLanguage();

  const scrollTopSmooth = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative overflow-hidden bg-[#171310] dark:bg-[#0E0B09] text-stone-300 border-t border-amber-800/30 mt-14 pt-10 pb-24 md:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Service Pillars Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              icon: Sparkles,
              title: 'Zero Upfront Lock-In',
              desc: 'Order up to 10 boutique garments home with zero advance.',
              accent: 'text-amber-400',
            },
            {
              icon: Truck,
              title: 'Same-Day Within 10 km',
              desc: 'Dedicated Rivaat Saathi rider delivers and collects returns.',
              accent: 'text-emerald-400',
            },
            {
              icon: Store,
              title: '92% Direct Atelier Share',
              desc: 'Chandni Chowk & neighborhood ateliers keep 92% of every sale.',
              accent: 'text-amber-300',
            },
            {
              icon: ShieldCheck,
              title: 'Spot POS, UPI & Digital Bill',
              desc: 'Settle cleanly at your doorstep with synchronized GST-free slips.',
              accent: 'text-sky-400',
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl bg-[#221D19] dark:bg-[#161310] border border-stone-800/80 px-4 py-3.5 flex items-start gap-3"
              >
                <div className={`p-2 rounded-xl bg-stone-900/80 border border-stone-800 ${pillar.accent} flex-shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold text-stone-100">{pillar.title}</h3>
                  <p className="text-[11px] text-stone-400 mt-0.5 leading-relaxed">{pillar.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Main 3-Column Architectural Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pt-2">
          {/* Column 1: Brand & Quick Controls */}
          <div className="sm:col-span-2 lg:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="./rivaat-crest.svg"
                alt="Rivaat Crest Logo"
                className="w-10 h-10 object-contain flex-shrink-0"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-stone-100 font-serif font-bold text-lg tracking-tight">
                    {t('brandName')}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-900/40 text-amber-300 border border-amber-700/40">
                    {appLang === 'en-IN' ? 'Delhi Ateliers' : 'रिवात'}
                  </span>
                </div>
                <p className="text-xs text-stone-400">{t('footerSubtitle')}</p>
              </div>
            </div>

            <p className="text-xs text-stone-400 leading-relaxed max-w-sm">
              Connecting Delhi’s generational craft boutiques directly to neighborhood households for private
              living-room trials and instant doorstep settlement.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenVoice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-600 text-stone-50 text-xs font-semibold transition cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Push-to-Talk AI</span>
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-800/90 hover:bg-stone-700 text-stone-200 border border-stone-700/80 text-xs font-medium transition cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-amber-300" />}
                <span>{theme === 'dark' ? 'Light Surface' : 'Dark Surface'}</span>
              </button>
            </div>
          </div>

          {/* Column 2: Collections or Role Quick Links */}
          <div className="lg:col-span-4 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400/90">
              {currentDashboard === 'customer'
                ? 'Curated Collections'
                : currentDashboard === 'shopkeeper'
                ? 'Boutique Workspace'
                : 'Saathi Route Stages'}
            </h4>
            <ul className="space-y-2 text-xs">
              {currentDashboard === 'customer' ? (
                <>
                  {CUSTOMER_COLLECTIONS.map((item) => {
                    const active = customerCategory === item.category;
                    return (
                      <li key={item.category}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCustomerTab('shop');
                            onSelectCustomerCategory(item.category);
                            scrollTopSmooth();
                          }}
                          className={`group inline-flex items-center gap-1.5 transition cursor-pointer ${
                            active ? 'text-amber-300 font-semibold' : 'text-stone-400 hover:text-stone-100'
                          }`}
                        >
                          <span>{item.label}</span>
                          <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition" />
                        </button>
                      </li>
                    );
                  })}
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCustomerTab('dukaans');
                        scrollTopSmooth();
                      }}
                      className="group inline-flex items-center gap-1.5 text-stone-400 hover:text-stone-100 transition cursor-pointer"
                    >
                      <span>Iconic Neighbourhood Boutiques</span>
                      <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition" />
                    </button>
                  </li>
                </>
              ) : currentDashboard === 'shopkeeper' ? (
                [
                  { id: 'sales_tracker' as ShopTab, label: 'Sales & 92% Payout Ledger' },
                  { id: 'orders' as ShopTab, label: 'Customer Home Bookings' },
                  { id: 'upload' as ShopTab, label: 'Add & Publish Outfit' },
                  { id: 'inventory' as ShopTab, label: 'Live Store Catalog' },
                  { id: 'benefits' as ShopTab, label: 'Local Growth Insights' },
                ].map((tabItem) => (
                  <li key={tabItem.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectShopTab(tabItem.id);
                        scrollTopSmooth();
                      }}
                      className="text-stone-400 hover:text-amber-300 transition cursor-pointer"
                    >
                      {tabItem.label}
                    </button>
                  </li>
                ))
              ) : (
                [
                  { id: 'pickup' as DeliveryStep, label: 'Step 1 · Multi-Shop Pickup' },
                  { id: 'transit' as DeliveryStep, label: 'Step 2 · Customer Transit' },
                  { id: 'doorstep_decision' as DeliveryStep, label: 'Step 3 · Spot POS & Bill' },
                  { id: 'return_to_shop' as DeliveryStep, label: 'Step 4 · Shop Return Settlement' },
                ].map((stepItem) => (
                  <li key={stepItem.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDeliveryStep(stepItem.id);
                        scrollTopSmooth();
                      }}
                      className="text-stone-400 hover:text-amber-300 transition cursor-pointer"
                    >
                      {stepItem.label}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          {/* Column 3: Heritage Bazaar Hubs */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400/90">
              Delhi Bazaar Network
            </h4>
            <ul className="space-y-2 text-xs">
              {HUB_AREAS.map((area) => {
                const pin = AREA_PIN_MAP[area]?.pin || '';
                const isSelected = selectedArea === area;
                return (
                  <li key={area}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectArea(area);
                        scrollTopSmooth();
                      }}
                      className={`inline-flex items-center gap-2 transition cursor-pointer ${
                        isSelected ? 'text-amber-300 font-semibold' : 'text-stone-400 hover:text-stone-100'
                      }`}
                    >
                      <MapPin className={`w-3.5 h-3.5 ${isSelected ? 'text-amber-400' : 'text-stone-500'}`} />
                      <span>
                        {area} {pin && <span className="text-stone-500">· {pin}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Bottom Signature Row */}
        <div className="pt-6 border-t border-stone-800/90 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-stone-500">
          <div className="text-center sm:text-left">
            © {new Date().getFullYear()} Rivaat Technologies · {t('footerEmpowering')}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-stone-400">
            <span>Push-to-Talk Voice</span>
            <span className="text-stone-700">•</span>
            <span>Doorstep Spot POS</span>
            <span className="text-stone-700">•</span>
            <span>8% Platform Fee</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
