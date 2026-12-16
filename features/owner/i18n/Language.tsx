'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Languages } from 'lucide-react';
import { translator, type Language } from './translate';

const translations = { nb: translator('nb'), en: translator('en') };
export const LanguageContext = createContext<{
  language: Language;
  change: (value: Language) => void;
}>({ language: 'nb', change: () => {} });

export function LanguageProvider({
  children,
  initialLanguage,
}: {
  children: ReactNode;
  initialLanguage: Language;
}) {
  const [preference, setPreference] = useState(initialLanguage);
  const pathname = usePathname();
  // The map and confirmation dialog are also used on customer pages.
  const portal =
    /^\/(portal|account|login|register|forgot-password)(\/|$)/.test(pathname);
  function change(language: Language) {
    setPreference(language);
    try {
      document.cookie = `hb_portal_language=${language}; Path=/; Max-Age=31536000; SameSite=Lax`;
    } catch {
      // The current page still works when the browser blocks cookies.
    }
  }
  return (
    <LanguageContext.Provider
      value={{ language: portal ? preference : 'nb', change }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function usePortalLanguage() {
  const { language } = useContext(LanguageContext);
  return {
    language,
    locale: language === 'en' ? 'en-GB' : 'nb-NO',
    translate: translations[language],
  };
}

export function LanguagePicker() {
  const { language, change } = useContext(LanguageContext);
  const next = language === 'nb' ? 'en' : 'nb';
  return (
    <button
      type="button"
      className="portal-language"
      onClick={() => change(next)}
      lang={next}
    >
      <Languages size={17} aria-hidden="true" />
      {next === 'en' ? 'English' : 'Norsk'}
    </button>
  );
}

export function SkipLink() {
  const { translate } = usePortalLanguage();
  return (
    <a className="skip-link" href="#main">
      {translate('Hopp til innhold')}
    </a>
  );
}
