import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AppLanguageCode,
  AppTranslationKey,
  DEFAULT_APP_LANGUAGE,
  getAppLanguageMeta,
  isValidAppLanguage,
  translateApp,
} from './appTranslations';

const APP_LANG_STORAGE_KEY = 'rivaat_app_lang';

interface LanguageContextValue {
  appLang: AppLanguageCode;
  setAppLang: (lang: AppLanguageCode) => void;
  t: (key: AppTranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  appLang: DEFAULT_APP_LANGUAGE,
  setAppLang: () => {},
  t: (key) => translateApp(DEFAULT_APP_LANGUAGE, key),
});

function loadInitialAppLang(): AppLanguageCode {
  try {
    const saved = localStorage.getItem(APP_LANG_STORAGE_KEY);
    if (isValidAppLanguage(saved)) return saved;
  } catch {
    // ignore storage restriction
  }
  return DEFAULT_APP_LANGUAGE;
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [appLang, setAppLangState] = useState<AppLanguageCode>(() => loadInitialAppLang());

  const setAppLang = (next: AppLanguageCode) => {
    if (!isValidAppLanguage(next)) return;
    setAppLangState(next);
    try {
      localStorage.setItem(APP_LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage quota errors
    }
  };

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const meta = getAppLanguageMeta(appLang);
    document.documentElement.lang = meta.htmlLang;
  }, [appLang]);

  const t = (key: AppTranslationKey) => translateApp(appLang, key);

  return (
    <LanguageContext.Provider value={{ appLang, setAppLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
