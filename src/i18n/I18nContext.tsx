import React, { createContext, useContext, useEffect, useState } from 'react';
import type { SupportedLanguage } from '../types/clinic';
import { TRANSLATIONS, type TranslationDictionary } from './translations';

interface I18nContextValue {
  language: SupportedLanguage;
  dir: 'rtl' | 'ltr';
  setLanguage: (lang: SupportedLanguage) => void;
  t: TranslationDictionary;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'ar',
  dir: 'rtl',
  setLanguage: () => {},
  t: TRANSLATIONS.ar,
});

const LANG_STORAGE_KEY = 'pearl_smile_lang';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') return saved;
    } catch {
      // ignore storage errors
    }
    return 'ar';
  });

  const dir: 'rtl' | 'ltr' = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore storage errors
    }
  }, [language, dir]);

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
  };

  return (
    <I18nContext.Provider
      value={{
        language,
        dir,
        setLanguage,
        t: TRANSLATIONS[language],
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
