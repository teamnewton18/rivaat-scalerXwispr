import React, { useState } from 'react';
import { UserRole, UserProfile } from '../types';
import { AREA_PIN_MAP } from '../data/deliveryEstimate';
import { useLanguage } from '../i18n/LanguageContext';
import { AppLanguageCode } from '../i18n/appTranslations';
import { LanguageSelector } from './LanguageSelector';
import {
  hashCredentialSync,
  isValidUserProfile,
  safeJsonParse,
  stripSensitiveUserFields,
  stripUnsafeText,
  verifyCredentialSync,
} from '../utils/security';
import {
  User,
  Store,
  Bike,
  ArrowRight,
  Sparkles,
  Phone,
  Mail,
  Key,
  Lock,
  Sun,
  Moon,
  MapPin,
  AlertCircle,
  CheckCircle2,
  UserPlus,
  LogIn,
  ShieldCheck,
  SkipForward,
  Truck
} from 'lucide-react';

interface LoginPageProps {
  onLogin: (user: UserProfile) => void;
  onSkip: () => void;
  onClose?: () => void;
  initialRole?: UserRole;
  isModal?: boolean;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onAppLanguageChange?: (lang: AppLanguageCode) => void;
}

const STORAGE_USERS_KEY = 'rivaat_registered_users';

// Pre-seeded realistic accounts across all 3 roles
const DEFAULT_ACCOUNTS: UserProfile[] = [
  {
    id: 'cust-1',
    name: 'Aarav Sharma',
    role: 'customer',
    phone: '+91 98201 55432',
    email: 'aarav@rivaat.in',
    area: 'Lajpat Nagar',
    address: 'Flat 402, Sunshine Heights, Lajpat Nagar III, New Delhi',
    password: '4829',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'shop-1',
    name: 'Shri Rameshwar Lal',
    role: 'shopkeeper',
    shopId: 'shop-1',
    shopName: 'Meena Vastra & Handlooms',
    shopArea: 'Chandni Chowk, Old Delhi',
    shopCategory: 'Sarees & Ethnic Silk',
    phone: '+91 98112 45890',
    email: 'meena@rivaat.in',
    password: 'rivaat',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'shop-2',
    name: 'Gurpreet Singh',
    role: 'shopkeeper',
    shopId: 'shop-2',
    shopName: 'Royal Heritage Menswear',
    shopArea: 'South Extension Part 1',
    shopCategory: 'Suits & Blazers',
    phone: '+91 98765 12340',
    email: 'royal@rivaat.in',
    password: 'rivaat',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'shop-3',
    name: 'Sunita & Priya Mittal',
    role: 'shopkeeper',
    shopId: 'shop-3',
    shopName: 'Kashish Boutique & Pret',
    shopArea: 'Lajpat Nagar Central Market',
    shopCategory: 'Kurtas & Dresses',
    phone: '+91 99100 88231',
    email: 'kashish@rivaat.in',
    password: 'rivaat',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'shop-4',
    name: 'Subramanian Iyer',
    role: 'shopkeeper',
    shopId: 'shop-4',
    shopName: 'Silk Sutra Kanchipuram Store',
    shopArea: 'Karol Bagh, Ajmal Khan Road',
    shopCategory: 'Sarees & Ethnic Silk',
    phone: '+91 98188 77654',
    email: 'silk@rivaat.in',
    password: 'rivaat',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80',
  },
  {
    id: 'rider-104',
    name: 'Vikram Yadav',
    role: 'delivery',
    riderId: 'RIDER-104',
    phone: '+91 98100 23456',
    email: 'vikram@rivaat.in',
    vehicleNumber: 'DL 3S CW 8921',
    zone: 'South Delhi & Chandni Chowk Hub',
    password: '1234',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80',
  },
];

const normalizePhone = (raw: string) => raw.replace(/\D/g, '').slice(-10);

const DEFAULT_ACCOUNT_IDS = new Set(DEFAULT_ACCOUNTS.map((u) => u.id));

function getSavedAccounts(): UserProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY);
    if (!raw) return DEFAULT_ACCOUNTS;
    const parsed = safeJsonParse<unknown[]>(raw, (v): v is unknown[] => Array.isArray(v));
    if (!parsed) return DEFAULT_ACCOUNTS;

    const customUsers = parsed.filter(
      (u): u is UserProfile => isValidUserProfile(u) && !DEFAULT_ACCOUNT_IDS.has(u.id)
    );
    return [...customUsers, ...DEFAULT_ACCOUNTS];
  } catch {
    return DEFAULT_ACCOUNTS;
  }
}

function saveRegisteredUser(newUser: UserProfile) {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY);
    const parsed = raw
      ? safeJsonParse<unknown[]>(raw, (v): v is unknown[] => Array.isArray(v)) || []
      : [];
    const customExisting = parsed.filter(
      (u): u is UserProfile =>
        isValidUserProfile(u) && !DEFAULT_ACCOUNT_IDS.has(u.id) && u.id !== newUser.id
    );
    const persistedUser: UserProfile = {
      ...newUser,
      password: newUser.password ? hashCredentialSync(newUser.password, newUser.id) : undefined,
    };
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify([persistedUser, ...customExisting]));
  } catch {
    // ignore storage quota failures
  }
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLogin,
  onSkip,
  onClose,
  initialRole = 'customer',
  isModal = false,
  theme = 'light',
  onToggleTheme,
  onAppLanguageChange,
}) => {
  const { appLang, t } = useLanguage();
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const areas = Object.keys(AREA_PIN_MAP);

  // ---------------- CUSTOMER FORM STATE ----------------
  const [custPhone, setCustPhone] = useState('+91 98201 55432');
  const [custPassword, setCustPassword] = useState('4829');
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [signupCustPhone, setSignupCustPhone] = useState('');
  const [signupCustPassword, setSignupCustPassword] = useState('');
  const [custArea, setCustArea] = useState('Lajpat Nagar');
  const [custAddress, setCustAddress] = useState('');

  // ---------------- SHOPKEEPER FORM STATE ----------------
  const [shopIdentifier, setShopIdentifier] = useState('98112 45890');
  const [shopPassword, setShopPassword] = useState('rivaat');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [shopEmail, setShopEmail] = useState('');
  const [signupShopPhone, setSignupShopPhone] = useState('');
  const [signupShopPassword, setSignupShopPassword] = useState('');
  const [shopMarketArea, setShopMarketArea] = useState('Chandni Chowk');
  const [shopCategory, setShopCategory] = useState('Sarees & Ethnic Silk');

  // ---------------- DELIVERY PARTNER FORM STATE ----------------
  const [riderIdentifier, setRiderIdentifier] = useState('RIDER-104');
  const [riderPin, setRiderPin] = useState('1234');
  const [riderName, setRiderName] = useState('');
  const [riderEmail, setRiderEmail] = useState('');
  const [riderPhone, setRiderPhone] = useState('');
  const [signupRiderPin, setSignupRiderPin] = useState('');
  const [riderVehicle, setRiderVehicle] = useState('');
  const [riderZone, setRiderZone] = useState('South Delhi & Central Hub');

  const clearFeedback = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    clearFeedback();
  };

  const handleModeSwitch = (mode: 'login' | 'signup') => {
    setAuthMode(mode);
    clearFeedback();
  };

  // ==================== LOGIN SUBMIT ====================
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const accounts = getSavedAccounts();

    if (selectedRole === 'customer') {
      const query = custPhone.trim().toLowerCase();
      const digits = normalizePhone(custPhone);
      const isEmailLogin = query.includes('@');

      if (!isEmailLogin && digits.length < 10) {
        setErrorMsg('Please enter a valid 10-digit mobile number or Email address (e.g. aarav@rivaat.in).');
        return;
      }
      if (!custPassword.trim()) {
        setErrorMsg('Please enter your 4-digit PIN or password.');
        return;
      }

      const matched = accounts.find(
        (u) =>
          u.role === 'customer' &&
          ((isEmailLogin && u.email?.toLowerCase() === query) ||
            (!isEmailLogin && normalizePhone(u.phone || '') === digits))
      );

      if (matched) {
        if (!verifyCredentialSync(custPassword.trim(), matched.password, matched.id)) {
          setErrorMsg('Incorrect PIN/Password. Please enter the password set for this account.');
          return;
        }
        onLogin(stripSensitiveUserFields(matched));
      } else {
        setErrorMsg('No customer account found with this Email/Phone. Switch to "Sign Up" to create your free account!');
      }
      return;
    }

    if (selectedRole === 'shopkeeper') {
      const query = shopIdentifier.trim().toLowerCase();
      const digits = normalizePhone(shopIdentifier);
      if (!query) {
        setErrorMsg('Please enter your registered Email, Phone, or Store ID (e.g. meena@rivaat.in or shop-1).');
        return;
      }
      if (!shopPassword.trim()) {
        setErrorMsg('Please enter your merchant password.');
        return;
      }

      const matched = accounts.find(
        (u) =>
          u.role === 'shopkeeper' &&
          ((u.email && u.email.toLowerCase() === query) ||
            (digits.length >= 10 && normalizePhone(u.phone || '') === digits) ||
            (u.shopId && u.shopId.toLowerCase() === query) ||
            (u.shopName && u.shopName.toLowerCase().includes(query)) ||
            (query === 'store-meena-01' && u.shopId === 'shop-1'))
      );

      if (matched) {
        if (!verifyCredentialSync(shopPassword.trim(), matched.password, matched.id)) {
          setErrorMsg('Incorrect password. Please enter the password set for this boutique account.');
          return;
        }
        onLogin(stripSensitiveUserFields(matched));
      } else {
        setErrorMsg('Shop account not found. Check your Email / Phone / Partner ID or click "Sign Up" to register.');
      }
      return;
    }

    if (selectedRole === 'delivery') {
      const query = riderIdentifier.trim().toLowerCase();
      const digits = normalizePhone(riderIdentifier);
      if (!query) {
        setErrorMsg('Please enter your Email, Rider ID (e.g. RIDER-104), or phone number.');
        return;
      }
      if (!riderPin.trim()) {
        setErrorMsg('Please enter your 4-digit Rider Device PIN.');
        return;
      }

      const matched = accounts.find(
        (u) =>
          u.role === 'delivery' &&
          ((u.email && u.email.toLowerCase() === query) ||
            (u.riderId && u.riderId.toLowerCase() === query) ||
            (digits.length >= 10 && normalizePhone(u.phone || '') === digits))
      );

      if (matched) {
        if (!verifyCredentialSync(riderPin.trim(), matched.password, matched.id)) {
          setErrorMsg('Incorrect Device PIN. Please enter the PIN registered for this rider.');
          return;
        }
        onLogin(stripSensitiveUserFields(matched));
      } else {
        setErrorMsg('Delivery partner not found. Switch to "Sign Up" to register as a Rivaat delivery partner.');
      }
    }
  };

  // ==================== SIGN UP SUBMIT ====================
  const handleSignupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    if (selectedRole === 'customer') {
      const digits = normalizePhone(signupCustPhone);
      const cleanName = stripUnsafeText(custName, 80);
      if (!cleanName || (digits.length < 10 && !custEmail.includes('@')) || signupCustPassword.trim().length < 4) {
        setErrorMsg('Please fill Full Name, valid Mobile or Email, and a 4+ character PIN/Password.');
        return;
      }

      const newUser: UserProfile = {
        id: `cust-${Date.now()}`,
        name: cleanName,
        role: 'customer',
        phone: digits.length >= 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : undefined,
        email: stripUnsafeText(custEmail, 100) || undefined,
        area: stripUnsafeText(custArea, 60) || 'Lajpat Nagar',
        address: stripUnsafeText(custAddress, 180) || `${custArea}, New Delhi`,
        password: signupCustPassword.trim(),
        isNewUser: true,
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
      };

      saveRegisteredUser(newUser);
      setSuccessMsg(`Welcome to Rivaat, ${newUser.name}! Opening Customer Storefront...`);
      setTimeout(() => onLogin(stripSensitiveUserFields(newUser)), 350);
      return;
    }

    if (selectedRole === 'shopkeeper') {
      const digits = normalizePhone(signupShopPhone);
      const cleanShop = stripUnsafeText(shopName, 80);
      const cleanOwner = stripUnsafeText(ownerName, 80);
      if (!cleanShop || !cleanOwner || (digits.length < 10 && !shopEmail.includes('@')) || signupShopPassword.trim().length < 4) {
        setErrorMsg('Please fill Shop Name, Owner Name, Mobile or Email, and Password (min 4 chars).');
        return;
      }

      const newShopId = `shop-${Date.now()}`;
      const newMerchant: UserProfile = {
        id: newShopId,
        name: cleanOwner,
        role: 'shopkeeper',
        shopId: newShopId,
        shopName: cleanShop,
        shopArea: stripUnsafeText(shopMarketArea, 60) || 'Chandni Chowk',
        shopCategory: stripUnsafeText(shopCategory, 60) || 'Sarees & Ethnic Silk',
        phone: digits.length >= 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : undefined,
        email: stripUnsafeText(shopEmail, 100) || undefined,
        password: signupShopPassword.trim(),
        isNewUser: true,
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
      };

      saveRegisteredUser(newMerchant);
      setSuccessMsg(`${newMerchant.shopName} registered! Entering Shopkeeper Portal...`);
      setTimeout(() => onLogin(stripSensitiveUserFields(newMerchant)), 350);
      return;
    }

    if (selectedRole === 'delivery') {
      const digits = normalizePhone(riderPhone);
      const cleanRider = stripUnsafeText(riderName, 80);
      if (!cleanRider || (digits.length < 10 && !riderEmail.includes('@')) || signupRiderPin.trim().length < 4) {
        setErrorMsg('Please fill Rider Name, valid Mobile or Email, and a 4-digit Device PIN.');
        return;
      }

      const riderCode = `RIDER-${Math.floor(200 + Math.random() * 799)}`;
      const newRider: UserProfile = {
        id: `rider-${Date.now()}`,
        name: cleanRider,
        role: 'delivery',
        riderId: riderCode,
        phone: digits.length >= 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : undefined,
        email: stripUnsafeText(riderEmail, 100) || undefined,
        vehicleNumber: stripUnsafeText(riderVehicle, 30) || 'DL 3S RT 4102',
        zone: stripUnsafeText(riderZone, 80) || 'South Delhi Hub',
        password: signupRiderPin.trim(),
        isNewUser: true,
        avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80',
      };

      saveRegisteredUser(newRider);
      setSuccessMsg(`Registered as ${riderCode}! Entering Delivery Partner Hub...`);
      setTimeout(() => onLogin(stripSensitiveUserFields(newRider)), 350);
    }
  };

  // ==================== 1-CLICK DEMO LOGIN ====================
  const handleQuickDemo = (role: UserRole) => {
    const found = DEFAULT_ACCOUNTS.find((u) => u.role === role);
    if (found) onLogin(stripSensitiveUserFields(found));
  };

  const roleMeta = {
    customer: {
      title: t('roleCustomer'),
      subtitle: t('subCustomer'),
      icon: User,
      accentRing: 'ring-amber-600/60 border-amber-600/70 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200',
      btnBg: 'bg-amber-600 hover:bg-amber-700 text-stone-50 shadow-sm',
    },
    shopkeeper: {
      title: t('roleShopkeeper'),
      subtitle: t('subShopkeeper'),
      icon: Store,
      accentRing: 'ring-stone-700/60 dark:ring-amber-500/60 border-stone-800 dark:border-amber-500/70 bg-stone-900 text-stone-50',
      btnBg: 'bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700 text-stone-50 shadow-sm',
    },
    delivery: {
      title: t('roleDelivery'),
      subtitle: t('subDelivery'),
      icon: Bike,
      accentRing: 'ring-sky-600/60 border-sky-600 bg-sky-600 text-stone-50',
      btnBg: 'bg-sky-600 hover:bg-sky-700 text-stone-50 shadow-sm',
    },
  };

  return (
    <div
      className={`${
        isModal
          ? 'w-full'
          : 'min-h-screen bg-[#F6F2EA] dark:bg-[#1B1816] flex flex-col justify-between'
      } text-stone-900 dark:text-stone-100 transition-colors duration-200`}
    >
      {/* Top Bar (Standalone First Page Only) */}
      {!isModal && (
        <header className="w-full px-4 sm:px-8 py-4 flex items-center justify-between gap-2 max-w-6xl mx-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./rivaat-crest.svg"
              alt="Rivaat Crest Logo"
              className="w-10 h-10 sm:w-11 sm:h-11 object-contain drop-shadow-md flex-shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black font-serif tracking-tight text-stone-900 dark:text-amber-100">
                  {t('brandName')}
                </span>
                {appLang === 'hinglish' && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 font-serif">
                    रिवात
                  </span>
                )}
              </div>
              <p className="text-[10px] text-stone-500 dark:text-stone-400 hidden sm:block truncate">
                {t('brandTagline')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            <LanguageSelector compact onLanguageChange={onAppLanguageChange} />

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="p-2.5 rounded-xl bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-amber-300 border border-stone-200 dark:border-stone-800 transition shadow-xs active:scale-95"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Theme'}
                aria-label="Toggle Theme"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-stone-700" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onSkip}
              className="px-3 sm:px-4 py-2 rounded-xl bg-white dark:bg-stone-900 hover:bg-amber-50 dark:hover:bg-stone-800 text-stone-800 dark:text-amber-200 border border-stone-300 dark:border-stone-700 font-bold text-xs flex items-center gap-1.5 shadow-xs transition active:scale-95 whitespace-nowrap"
            >
              <span className="hidden sm:inline">{t('skipToCustomerShort')}</span>
              <SkipForward className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            </button>
          </div>
        </header>
      )}

      {/* Main Content Container */}
      <div className="flex-1 flex flex-col justify-center px-4 py-4 sm:py-8">
        <div className="w-full max-w-lg mx-auto">
          {/* Welcome Headline */}
          <div className="text-center space-y-1.5 mb-5 sm:mb-6">
            <img
              src="./rivaat-crest.svg"
              alt="Rivaat Official Crest"
              className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-2 object-contain"
            />
            <h1 className="text-2xl sm:text-3xl font-medium font-serif text-stone-900 dark:text-stone-100 tracking-tight">
              {t('loginWelcomeTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
              {t('loginWelcomeSubtitle')}
            </p>
          </div>

          {/* Auth Card */}
          <div className="bg-[#FCF9F4] dark:bg-[#25211E] p-5 sm:p-7 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 space-y-5 relative transition-colors">
            {isModal && (
              <div className="flex items-center justify-between gap-2 pb-1">
                <LanguageSelector compact onLanguageChange={onAppLanguageChange} />
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 text-xs font-bold px-2.5 py-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                  >
                    ✕ Close
                  </button>
                )}
              </div>
            )}

            {/* 1. ROLE SELECTOR (3 PORTALS) */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-stone-500 dark:text-stone-400 block">
                {t('continueAs')}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['customer', 'shopkeeper', 'delivery'] as UserRole[]).map((role) => {
                  const meta = roleMeta[role];
                  const IconComp = meta.icon;
                  const active = selectedRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => handleRoleSwitch(role)}
                      className={`p-2.5 sm:p-3 rounded-xl border text-center transition flex flex-col items-center justify-center gap-1.5 min-h-[68px] ${
                        active
                          ? 'border-stone-900 dark:border-stone-200 bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900'
                          : 'bg-stone-50 dark:bg-stone-900/70 border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:border-stone-400'
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                      <span className="text-xs font-medium leading-tight">
                        {meta.title}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-center text-stone-500 dark:text-stone-400 pt-0.5">
                {roleMeta[selectedRole].subtitle}
              </p>
            </div>

            {/* 2. LOGIN vs SIGN UP MODE SWITCHER */}
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
              <button
                type="button"
                onClick={() => handleModeSwitch('login')}
                className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  authMode === 'login'
                    ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-amber-300 shadow-sm'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t('logIn')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('signup')}
                className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  authMode === 'signup'
                    ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-amber-300 shadow-sm'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{t('signUpTab')}</span>
              </button>
            </div>

            {/* Feedback Alerts */}
            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2 animate-fade-in">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-start gap-2 animate-fade-in">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* ==================== FORM BODY ==================== */}
            <form
              onSubmit={authMode === 'login' ? handleLoginSubmit : handleSignupSubmit}
              className="space-y-3.5"
            >
              {/* -------- CUSTOMER FORMS -------- */}
              {selectedRole === 'customer' && authMode === 'login' && (
                <>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                        Email Address or Mobile Number
                      </label>
                      <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                        e.g. aarav@rivaat.in
                      </span>
                    </div>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        value={custPhone}
                        onChange={(e) => setCustPhone(e.target.value)}
                        placeholder="aarav@rivaat.in or +91 98201 55432"
                        className="w-full pl-10 pr-4 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                        4-Digit OTP / PIN
                      </label>
                      <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                        Demo PIN: 4829
                      </span>
                    </div>
                    <div className="relative">
                      <Key className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                      <input
                        type="password"
                        value={custPassword}
                        onChange={(e) => setCustPassword(e.target.value)}
                        placeholder="••••"
                        className="w-full pl-10 pr-4 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono tracking-widest"
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              {selectedRole === 'customer' && authMode === 'signup' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Your Full Name
                      </label>
                      <input
                        type="text"
                        value={custName}
                        onChange={(e) => setCustName(e.target.value)}
                        placeholder="e.g. Priya Verma"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={custEmail}
                        onChange={(e) => setCustEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Mobile Number
                      </label>
                      <input
                        type="tel"
                        value={signupCustPhone}
                        onChange={(e) => setSignupCustPhone(e.target.value)}
                        placeholder="98XXXXXXXX"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Locality / Area
                      </label>
                      <select
                        value={custArea}
                        onChange={(e) => setCustArea(e.target.value)}
                        className="w-full px-3 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        {areas.map((a) => (
                          <option key={a} value={a}>
                            {a} ({AREA_PIN_MAP[a].pin})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                      Home Delivery Address (for ₹0 Trials)
                    </label>
                    <input
                      type="text"
                      value={custAddress}
                      onChange={(e) => setCustAddress(e.target.value)}
                      placeholder="House/Flat No, Street, Landmark"
                      className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                      Create 4-Digit PIN / Password
                    </label>
                    <input
                      type="password"
                      value={signupCustPassword}
                      onChange={(e) => setSignupCustPassword(e.target.value)}
                      placeholder="Enter min 4 chars"
                      className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                      required
                    />
                  </div>
                </>
              )}

              {/* -------- SHOPKEEPER FORMS -------- */}
              {selectedRole === 'shopkeeper' && authMode === 'login' && (
                <>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                        Business Email, Phone, or Store ID
                      </label>
                      <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                        e.g. meena@rivaat.in
                      </span>
                    </div>
                    <div className="relative">
                      <Store className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        value={shopIdentifier}
                        onChange={(e) => setShopIdentifier(e.target.value)}
                        placeholder="meena@rivaat.in, 98112 45890, or shop-1"
                        className="w-full pl-10 pr-4 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                        Merchant Password
                      </label>
                      <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                        Demo Pass: rivaat
                      </span>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                      <input
                        type="password"
                        value={shopPassword}
                        onChange={(e) => setShopPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-4 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              {selectedRole === 'shopkeeper' && authMode === 'signup' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        {t('boutiqueShopLabel')}
                      </label>
                      <input
                        type="text"
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder="e.g. Banaras Emporium"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Owner Full Name
                      </label>
                      <input
                        type="text"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="e.g. Rajesh Gupta"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                      Business Email Address
                    </label>
                    <input
                      type="email"
                      value={shopEmail}
                      onChange={(e) => setShopEmail(e.target.value)}
                      placeholder="boutique@example.com"
                      className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Market Area
                      </label>
                      <select
                        value={shopMarketArea}
                        onChange={(e) => setShopMarketArea(e.target.value)}
                        className="w-full px-3 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="Chandni Chowk">Chandni Chowk</option>
                        <option value="Lajpat Nagar">Lajpat Nagar</option>
                        <option value="South Extension">South Extension</option>
                        <option value="Karol Bagh">Karol Bagh</option>
                        <option value="Sarojini Nagar">Sarojini Nagar</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Specialty Category
                      </label>
                      <select
                        value={shopCategory}
                        onChange={(e) => setShopCategory(e.target.value)}
                        className="w-full px-3 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="Sarees & Ethnic Silk">Sarees & Ethnic Silk</option>
                        <option value="Kurtas & Anarkalis">Kurtas & Anarkalis</option>
                        <option value="Suits & Sherwanis">Suits & Sherwanis</option>
                        <option value="Bridal & Lehengas">Bridal & Lehengas</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Business Mobile
                      </label>
                      <input
                        type="tel"
                        value={signupShopPhone}
                        onChange={(e) => setSignupShopPhone(e.target.value)}
                        placeholder="98XXXXXXXX"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Create Password
                      </label>
                      <input
                        type="password"
                        value={signupShopPassword}
                        onChange={(e) => setSignupShopPassword(e.target.value)}
                        placeholder="Min 4 chars"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              {/* -------- DELIVERY PARTNER FORMS -------- */}
              {selectedRole === 'delivery' && authMode === 'login' && (
                <>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                        Email, Rider ID, or Mobile
                      </label>
                      <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                        e.g. vikram@rivaat.in
                      </span>
                    </div>
                    <div className="relative">
                      <Bike className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        value={riderIdentifier}
                        onChange={(e) => setRiderIdentifier(e.target.value)}
                        placeholder="vikram@rivaat.in, RIDER-104, or 9810023456"
                        className="w-full pl-10 pr-4 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                        4-Digit Device PIN
                      </label>
                      <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                        Demo PIN: 1234
                      </span>
                    </div>
                    <div className="relative">
                      <Key className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                      <input
                        type="password"
                        value={riderPin}
                        onChange={(e) => setRiderPin(e.target.value)}
                        placeholder="••••"
                        className="w-full pl-10 pr-4 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono tracking-widest"
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              {selectedRole === 'delivery' && authMode === 'signup' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Rider Full Name
                      </label>
                      <input
                        type="text"
                        value={riderName}
                        onChange={(e) => setRiderName(e.target.value)}
                        placeholder="e.g. Suresh Kumar"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={riderEmail}
                        onChange={(e) => setRiderEmail(e.target.value)}
                        placeholder="rider@example.com"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Mobile Number
                      </label>
                      <input
                        type="tel"
                        value={riderPhone}
                        onChange={(e) => setRiderPhone(e.target.value)}
                        placeholder="98XXXXXXXX"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Vehicle Number
                      </label>
                      <input
                        type="text"
                        value={riderVehicle}
                        onChange={(e) => setRiderVehicle(e.target.value)}
                        placeholder="DL 3S XX 1234"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono uppercase"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Operational Zone
                      </label>
                      <input
                        type="text"
                        value={riderZone}
                        onChange={(e) => setRiderZone(e.target.value)}
                        placeholder="Chandni Chowk / South Delhi"
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Create 4-Digit Device PIN
                      </label>
                      <input
                        type="password"
                        value={signupRiderPin}
                        onChange={(e) => setSignupRiderPin(e.target.value)}
                        placeholder="4-digit PIN"
                        maxLength={6}
                        className="w-full px-3.5 py-3 text-base sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Primary Form Submit CTA */}
              <button
                type="submit"
                className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 transition active:scale-[0.98] ${roleMeta[selectedRole].btnBg}`}
              >
                <span>
                  {authMode === 'login'
                    ? selectedRole === 'customer'
                      ? t('logInAsCustomer')
                      : selectedRole === 'shopkeeper'
                      ? t('logInAsShopkeeper')
                      : t('logInAsDelivery')
                    : selectedRole === 'customer'
                    ? t('createCustomerAccount')
                    : selectedRole === 'shopkeeper'
                    ? t('createShopkeeperAccount')
                    : t('createDeliveryAccount')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Demo Login Shortcut & Guest Browse */}
            <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2.5">
              <button
                type="button"
                onClick={() => handleQuickDemo(selectedRole)}
                className="w-full py-2.5 px-3 rounded-xl bg-stone-100 dark:bg-stone-900/70 hover:bg-stone-200/70 dark:hover:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 font-medium text-xs flex items-center justify-center gap-2 transition"
              >
                <span>
                  {selectedRole === 'customer'
                    ? t('demoCustomerBtn')
                    : selectedRole === 'shopkeeper'
                    ? t('demoShopkeeperBtn')
                    : t('demoDeliveryBtn')}
                </span>
              </button>

              {selectedRole === 'shopkeeper' && (
                <div className="space-y-1.5">
                  <span className="text-[11px] text-stone-500 dark:text-stone-400 block text-center">
                    Switch partner store directly:
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {DEFAULT_ACCOUNTS.filter((u) => u.role === 'shopkeeper').map((shopAcc) => (
                      <button
                        key={shopAcc.id}
                        type="button"
                        onClick={() => onLogin(stripSensitiveUserFields(shopAcc))}
                        className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-[11px] font-medium text-stone-700 dark:text-stone-300 truncate transition text-left"
                        title={`Demo login: ${shopAcc.shopName}`}
                      >
                        {shopAcc.shopName}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Prominent Skip Option (Guest Browse Customer Page Only) */}
              <button
                type="button"
                onClick={onSkip}
                className="w-full py-2.5 px-4 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-900 text-stone-700 dark:text-stone-300 text-xs flex flex-col items-center justify-center gap-0.5 transition"
              >
                <span className="flex items-center gap-1.5 text-stone-900 dark:text-stone-100 font-medium">
                  <span>{t('skipForNowMain')}</span>
                  <SkipForward className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
                </span>
                <span className="text-[11px] text-stone-500 dark:text-stone-400">
                  {t('skipForNowSub')}
                </span>
              </button>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-stone-500 dark:text-stone-400">
            {t('loginFooterNote')}
          </p>
        </div>
      </div>

      {/* Simple bottom note on standalone */}
      {!isModal && (
        <footer className="py-4 text-center text-[11px] text-stone-400 dark:text-stone-600 px-4">
          © {new Date().getFullYear()} Rivaat Technologies • Empowering Local Apparel & Textile Boutiques
        </footer>
      )}
    </div>
  );
};
