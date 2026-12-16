'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Languages } from 'lucide-react';
import { Select } from 'radix-ui';
import { Icon } from '@/components/Icon';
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

const languageNames = { nb: 'Norsk', en: 'English' } satisfies Record<
  Language,
  string
>;

export function LanguagePicker() {
  const { language, change } = useContext(LanguageContext);
  const label = translations[language]('Språk');
  return (
    <Select.Root
      value={language}
      onValueChange={(next) => {
        if (next === 'nb' || next === 'en') change(next);
      }}
    >
      <Select.Trigger
        className="portal-language"
        aria-label={`${label}: ${languageNames[language]}`}
      >
        <Languages size={18} aria-hidden="true" />
        <span>{languageNames[language]}</span>
        <Icon name="chevron" size={14} />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="portal-language-menu"
          position="popper"
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label={label}
        >
          <Select.Viewport>
            {Object.entries(languageNames).map(([code, name]) => (
              <Select.Item
                key={code}
                value={code}
                lang={code}
                className="portal-language-option"
              >
                <Select.ItemText>{name}</Select.ItemText>
                <Select.ItemIndicator>
                  <Icon name="check" size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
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
