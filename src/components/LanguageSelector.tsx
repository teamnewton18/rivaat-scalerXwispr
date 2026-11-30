import React from 'react';
import { Globe, ChevronDown } from 'lucide-react';
import { APP_LANGUAGES, AppLanguageCode } from '../i18n/appTranslations';
import { useLanguage } from '../i18n/LanguageContext';

interface LanguageSelectorProps {
  compact?: boolean;
  onLanguageChange?: (lang: AppLanguageCode) => void;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  compact = false,
  onLanguageChange,
}) => {
  const { appLang, setAppLang, t } = useLanguage();
  const currentMeta = APP_LANGUAGES.find((l) => l.code === appLang) || APP_LANGUAGES[0];

  return (
    <div
      className={`relative inline-flex items-center gap-1 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-white/90 dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:border-stone-400 dark:hover:border-stone-600 transition cursor-pointer ${
        compact ? 'px-2 py-1.5 text-xs' : 'px-2.5 py-2 text-xs shadow-xs'
      }`}
      title={t('languageLabel')}
    >
      <Globe className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 flex-shrink-0 pointer-events-none" />
      <span className="sm:hidden font-semibold text-xs text-stone-800 dark:text-stone-100 pointer-events-none whitespace-nowrap">
        {currentMeta.shortLabel}
      </span>
      <span className="hidden sm:inline font-medium text-xs text-stone-800 dark:text-stone-100 pointer-events-none whitespace-nowrap">
        {currentMeta.shortLabel} · {currentMeta.nativeName}
      </span>
      <ChevronDown className="w-3 h-3 text-stone-400 dark:text-stone-500 flex-shrink-0 pointer-events-none" />
      <select
        aria-label="App Language"
        value={appLang}
        onChange={(e) => {
          const next = e.target.value as AppLanguageCode;
          setAppLang(next);
          onLanguageChange?.(next);
        }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      >
        {APP_LANGUAGES.map((lang) => (
          <option
            key={lang.code}
            value={lang.code}
            className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100"
          >
            {lang.shortLabel} · {lang.nativeName}
          </option>
        ))}
      </select>
    </div>
  );
};
